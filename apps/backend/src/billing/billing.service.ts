import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AuditActorType,
  FeeStatus,
  MemberMembershipStatus,
  PaymentGateway,
  PaymentMethod,
  PaymentTransactionStatus,
  Prisma,
  RefundStatus,
} from '../generated/prisma/client';
import { createHmac, timingSafeEqual } from 'crypto';

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        amount: number;
        method?: string;
        notes?: { memberFeeId?: string };
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount: number;
        notes?: { reason?: string };
      };
    };
  };
};

@Injectable()
export class BillingService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // Helper: Indian Financial Year (April 1 -> March 31), e.g., "2026-27"
  private getFinancialYear(date = new Date()): string {
    const year = date.getFullYear();
    const month = date.getMonth(); // 0-indexed (3 = April)
    const startYear = month >= 3 ? year : year - 1;
    const endYearShort = String(startYear + 1).slice(-2);
    return `${startYear}-${endYearShort}`;
  }

  // 1. Create a branch MembershipPlan
  async createPlan(
    branchId: string,
    data: { name: string; price: number; durationDays: number },
  ) {
    return this.prisma.membershipPlan.create({
      data: {
        branchId,
        name: data.name.trim(),
        price: data.price,
        durationDays: data.durationDays,
      },
    });
  }

  async getBranchPlans(branchId: string) {
    return this.prisma.membershipPlan.findMany({
      where: { branchId, isActive: true },
      orderBy: { price: 'asc' },
    });
  }

  // 2. Enroll a member in a plan + generate GST Invoice (MemberFee)
  async enrollMember(
    branchId: string,
    data: {
      memberId: string;
      planId: string;
      startDate: string; // YYYY-MM-DD
      discountAmount?: number;
      taxPercent?: number; // e.g., 18 for 18% GST
    },
  ) {
    const [branch, plan] = await Promise.all([
      this.prisma.branch.findFirst({
        where: { id: branchId, deletedAt: null },
        select: { id: true, gymId: true },
      }),
      this.prisma.membershipPlan.findFirst({
        where: { id: data.planId, branchId, isActive: true },
      }),
    ]);

    if (!branch) throw new NotFoundException('Branch not found');
    if (!plan) throw new NotFoundException('Membership plan not found');

    const start = new Date(data.startDate);
    const end = new Date(start);
    end.setDate(end.getDate() + plan.durationDays - 1); // Inclusive endDate

    const subtotal = Number(plan.price);
    const discountAmount = data.discountAmount ?? 0;
    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const taxAmount = Number(((taxableAmount * (data.taxPercent ?? 0)) / 100).toFixed(2));
    const amountDue = Number((subtotal - discountAmount + taxAmount).toFixed(2));

    const fy = this.getFinancialYear(start);

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Atomic gapless invoice counter per gym + financial year
        const counter = await tx.invoiceCounter.upsert({
          where: {
            gymId_financialYear: {
              gymId: branch.gymId,
              financialYear: fy,
            },
          },
          update: { lastNumber: { increment: 1 } },
          create: {
            gymId: branch.gymId,
            financialYear: fy,
            lastNumber: 1,
          },
        });

        const invoiceNumber = `INV-${fy}-${String(counter.lastNumber).padStart(4, '0')}`;

        const membership = await tx.memberMembership.create({
          data: {
            memberId: data.memberId,
            planId: plan.id,
            branchId: branch.id,
            status: MemberMembershipStatus.ACTIVE,
            startDate: start,
            endDate: end,
          },
        });

        const fee = await tx.memberFee.create({
          data: {
            gymId: branch.gymId,
            invoiceNumber,
            memberMembershipId: membership.id,
            memberId: data.memberId,
            branchId: branch.id,
            subtotal,
            discountAmount,
            taxAmount,
            amountDue,
            amountPaid: 0,
            status: amountDue === 0 ? FeeStatus.PAID : FeeStatus.PENDING,
            dueDate: start,
            paidAt: amountDue === 0 ? new Date() : null,
          },
        });

        return { membership, fee };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Invoice or membership conflict');
      }
      // Catch PostgreSQL exclusion constraint (23P01) for overlapping memberships
      if ((error as any)?.meta?.code === '23P01') {
        throw new ConflictException(
          'Member already has an active or frozen membership overlapping these dates',
        );
      }
      throw error;
    }
  }

  // 3. Record a Payment (Cash / UPI / Card) and update MemberFee transactionally
  async recordPayment(
    memberFeeId: string,
    recordedById: string,
    data: {
      amount: number;
      gateway: PaymentGateway;
      method: PaymentMethod;
      providerPaymentId?: string;
      idempotencyKey?: string;
      notes?: string;
    },
  ) {
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const fee = await tx.memberFee.findUnique({
        where: { id: memberFeeId },
      });

      if (!fee) throw new NotFoundException('Invoice (MemberFee) not found');
      if (fee.status === FeeStatus.CANCELLED) {
        throw new BadRequestException('Cannot pay a cancelled invoice');
      }

      const payment = await tx.payment.create({
        data: {
          memberFeeId: fee.id,
          amount: data.amount,
          gateway: data.gateway,
          method: data.method,
          providerPaymentId: data.providerPaymentId ?? null,
          idempotencyKey: data.idempotencyKey ?? null,
          status: PaymentTransactionStatus.SUCCEEDED,
          recordedById,
          succeededAt: now,
          paymentDate: now,
          notes: data.notes ?? null,
        },
      });

      const nextPaid = Number((Number(fee.amountPaid) + data.amount).toFixed(2));
      const due = Number(fee.amountDue);
      const nextStatus =
        nextPaid >= due ? FeeStatus.PAID : FeeStatus.PARTIALLY_PAID;

      const updatedFee = await tx.memberFee.update({
        where: { id: fee.id },
        data: {
          amountPaid: nextPaid,
          status: nextStatus,
          paidAt: nextStatus === FeeStatus.PAID ? now : null,
        },
      });

      return { payment, fee: updatedFee };
    });

    await this.audit.log({
      gymId: result.fee.gymId,
      actorType: AuditActorType.USER,
      actorId: recordedById,
      action: 'PAYMENT_RECORDED',
      entityType: 'Payment',
      entityId: result.payment.id,
      metadata: {
        invoiceNumber: result.fee.invoiceNumber,
        amount: data.amount,
        method: data.method,
      },
    });

    return result;
  }

  // 4. Issue a Refund and reconcile MemberFee.amountPaid
  async issueRefund(
    paymentId: string,
    processedById: string,
    data: { amount: number; reason: string; providerRefundId?: string },
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        include: { memberFee: true },
      });

      if (!payment) throw new NotFoundException('Payment not found');

      const refund = await tx.refund.create({
        data: {
          paymentId: payment.id,
          amount: data.amount,
          reason: data.reason.trim(),
          providerRefundId: data.providerRefundId ?? null,
          status: RefundStatus.SUCCEEDED,
          processedById,
        },
      });

      const fee = payment.memberFee;
      const nextPaid = Math.max(
        0,
        Number((Number(fee.amountPaid) - data.amount).toFixed(2)),
      );
      const nextStatus =
        nextPaid === 0
          ? FeeStatus.PENDING
          : nextPaid < Number(fee.amountDue)
            ? FeeStatus.PARTIALLY_PAID
            : FeeStatus.PAID;

      const updatedFee = await tx.memberFee.update({
        where: { id: fee.id },
        data: {
          amountPaid: nextPaid,
          status: nextStatus,
          paidAt: nextStatus === FeeStatus.PAID ? fee.paidAt : null,
        },
      });

      return { refund, fee: updatedFee };
    });

    await this.audit.log({
      gymId: result.fee.gymId,
      actorType: AuditActorType.USER,
      actorId: processedById,
      action: 'REFUND_ISSUED',
      entityType: 'Refund',
      entityId: result.refund.id,
      metadata: {
        invoiceNumber: result.fee.invoiceNumber,
        amount: data.amount,
        reason: data.reason,
      },
    });

    return result;
  }

  // 5. Branch financial ledger (invoices + payments)
  async getBranchInvoices(branchId: string) {
    return this.prisma.memberFee.findMany({
      where: { branchId },
      include: {
        member: {
          include: {
            gymMembership: {
              include: {
                user: { select: { name: true, email: true } },
              },
            },
          },
        },
        payments: {
          orderBy: { paymentDate: 'desc' },
          include: { refunds: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // 6. Verify Razorpay HMAC-SHA256 signature
  verifyRazorpaySignature(rawBody: Buffer, signature: string): boolean {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !signature) return false;

    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');

    if (sigBuf.length !== expBuf.length) return false;
    return timingSafeEqual(sigBuf, expBuf);
  }

  private mapRazorpayMethod(method?: string): PaymentMethod {
    switch (method?.toLowerCase()) {
      case 'upi':
        return PaymentMethod.UPI;
      case 'card':
        return PaymentMethod.CARD;
      case 'netbanking':
        return PaymentMethod.NET_BANKING;
      default:
        return PaymentMethod.BANK_TRANSFER;
    }
  }

  // 7. Process Razorpay Webhook Events (Idempotent)
  async handleRazorpayWebhook(
    eventId: string,
    payload: RazorpayWebhookPayload,
  ) {
    const event = payload.event;

    if (event === 'payment.captured') {
      const entity = payload.payload?.payment?.entity;
      const providerPaymentId = entity?.id;
      const memberFeeId = entity?.notes?.memberFeeId;

      if (!providerPaymentId || !memberFeeId) {
        return {
          ignored: true,
          reason: 'Missing payment ID or notes.memberFeeId',
        };
      }

      const amountInr = Number((entity.amount / 100).toFixed(2));
      const now = new Date();

      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const fee = await tx.memberFee.findUnique({
            where: { id: memberFeeId },
          });

          if (!fee || fee.status === FeeStatus.CANCELLED) {
            return null;
          }

          const payment = await tx.payment.create({
            data: {
              memberFeeId: fee.id,
              amount: amountInr,
              gateway: PaymentGateway.RAZORPAY,
              method: this.mapRazorpayMethod(entity.method),
              providerPaymentId,
              idempotencyKey: eventId || `rzp_${providerPaymentId}`,
              status: PaymentTransactionStatus.SUCCEEDED,
              succeededAt: now,
              paymentDate: now,
              notes: `Razorpay ${entity.method ?? 'online'} payment`,
            },
          });

          const nextPaid = Number(
            (Number(fee.amountPaid) + amountInr).toFixed(2),
          );
          const nextStatus =
            nextPaid >= Number(fee.amountDue)
              ? FeeStatus.PAID
              : FeeStatus.PARTIALLY_PAID;

          const updatedFee = await tx.memberFee.update({
            where: { id: fee.id },
            data: {
              amountPaid: nextPaid,
              status: nextStatus,
              paidAt: nextStatus === FeeStatus.PAID ? now : null,
            },
          });

          return { payment, fee: updatedFee };
        });

        if (!result) {
          return { ignored: true, reason: 'Invoice not found or cancelled' };
        }

        await this.audit.log({
          gymId: result.fee.gymId,
          actorType: AuditActorType.WEBHOOK,
          actorId: null,
          action: 'RAZORPAY_PAYMENT_CAPTURED',
          entityType: 'Payment',
          entityId: result.payment.id,
          metadata: {
            eventId,
            providerPaymentId,
            invoiceNumber: result.fee.invoiceNumber,
            amount: amountInr,
          },
        });

        return { processed: true, paymentId: result.payment.id };
      } catch (error) {
        // Duplicate webhook retry -> return 200 OK so Razorpay stops retrying
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          return { duplicate: true, providerPaymentId };
        }
        throw error;
      }
    }

    if (event === 'refund.processed') {
      const entity = payload.payload?.refund?.entity;
      const providerRefundId = entity?.id;
      const providerPaymentId = entity?.payment_id;
      if (!providerRefundId || !providerPaymentId) {
        return { ignored: true, reason: 'Missing refund or payment ID' };
      }

      const amountInr = Number((entity.amount / 100).toFixed(2));

      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const payment = await tx.payment.findUnique({
            where: {
              gateway_providerPaymentId: {
                gateway: PaymentGateway.RAZORPAY,
                providerPaymentId,
              },
            },
            include: { memberFee: true },
          });

          if (!payment) return null;

          const refund = await tx.refund.create({
            data: {
              paymentId: payment.id,
              amount: amountInr,
              reason: entity.notes?.reason || 'Razorpay refund',
              providerRefundId,
              status: RefundStatus.SUCCEEDED,
            },
          });

          const fee = payment.memberFee;
          const nextPaid = Math.max(
            0,
            Number((Number(fee.amountPaid) - amountInr).toFixed(2)),
          );
          const nextStatus =
            nextPaid === 0
              ? FeeStatus.PENDING
              : nextPaid < Number(fee.amountDue)
                ? FeeStatus.PARTIALLY_PAID
                : FeeStatus.PAID;

          const updatedFee = await tx.memberFee.update({
            where: { id: fee.id },
            data: {
              amountPaid: nextPaid,
              status: nextStatus,
              paidAt: nextStatus === FeeStatus.PAID ? fee.paidAt : null,
            },
          });

          return { refund, fee: updatedFee };
        });

        if (!result) {
          return {
            ignored: true,
            reason: 'Original Razorpay payment not found',
          };
        }

        await this.audit.log({
          gymId: result.fee.gymId,
          actorType: AuditActorType.WEBHOOK,
          actorId: null,
          action: 'RAZORPAY_REFUND_PROCESSED',
          entityType: 'Refund',
          entityId: result.refund.id,
          metadata: {
            eventId,
            providerRefundId,
            invoiceNumber: result.fee.invoiceNumber,
            amount: amountInr,
          },
        });

        return { processed: true, refundId: result.refund.id };
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          return { duplicate: true, providerRefundId };
        }
        throw error;
      }
    }

    return { ignored: true, event };
  }
}
