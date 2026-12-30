import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { BillingService } from './billing.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GymRolesGuard } from '../auth/gym-roles.guard';
import { GymRoles } from '../auth/gym-roles.decorator';
import {
  GymRole,
  PaymentGateway,
  PaymentMethod,
} from '../generated/prisma/client';

@UseGuards(JwtAuthGuard, GymRolesGuard)
@Controller('api/branches/:branchId/billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Post('plans')
  createPlan(
    @Param('branchId') branchId: string,
    @Body() body: { name: string; price: number; durationDays: number },
  ) {
    return this.billingService.createPlan(branchId, body);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Get('plans')
  getPlans(@Param('branchId') branchId: string) {
    return this.billingService.getBranchPlans(branchId);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Post('enroll')
  enrollMember(
    @Param('branchId') branchId: string,
    @Body()
    body: {
      memberId: string;
      planId: string;
      startDate: string;
      discountAmount?: number;
      taxPercent?: number;
    },
  ) {
    return this.billingService.enrollMember(branchId, body);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Get('invoices')
  getInvoices(@Param('branchId') branchId: string) {
    return this.billingService.getBranchInvoices(branchId);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Post('invoices/:feeId/payments')
  recordPayment(
    @Param('branchId') branchId: string,
    @Param('feeId') feeId: string,
    @Req() req: any,
    @Body()
    body: {
      amount: number;
      gateway: PaymentGateway;
      method: PaymentMethod;
      providerPaymentId?: string;
      idempotencyKey?: string;
      notes?: string;
    },
  ) {
    return this.billingService.recordPayment(branchId, feeId, req.user.id, body);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Post('invoices/:feeId/razorpay-order')
  createRazorpayOrder(
    @Param('branchId') branchId: string,
    @Param('feeId') feeId: string,
  ) {
    return this.billingService.createRazorpayOrder(branchId, feeId);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Post('invoices/:feeId/razorpay-verify')
  verifyRazorpayPayment(
    @Param('branchId') branchId: string,
    @Param('feeId') feeId: string,
    @Req() req: any,
    @Body()
    body: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    },
  ) {
    return this.billingService.verifyRazorpayCheckoutPayment(
      branchId,
      feeId,
      req.user.id,
      body,
    );
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Post('payments/:paymentId/refunds')
  issueRefund(
    @Param('branchId') branchId: string,
    @Param('paymentId') paymentId: string,
    @Req() req: any,
    @Body() body: { amount: number; reason: string; providerRefundId?: string },
  ) {
    return this.billingService.issueRefund(branchId, paymentId, req.user.id, body);
  }
}