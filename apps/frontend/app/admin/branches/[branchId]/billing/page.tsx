'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { payInvoiceWithRazorpay } from '@/lib/razorpay';

type MembershipPlan = {
  id: string;
  name: string;
  price: string;
  durationDays: number;
  isActive: boolean;
};

type BranchUser = {
  id: string;
  profileId: string;
  name: string;
  email: string;
  type: 'TRAINER' | 'MEMBER';
};

type RefundRecord = {
  id: string;
  amount: string;
  reason: string;
  status: string;
  createdAt: string;
};

type PaymentRecord = {
  id: string;
  amount: string;
  gateway: string;
  method: string;
  status: string;
  paymentDate: string;
  notes: string | null;
  refunds: RefundRecord[];
};

type Invoice = {
  id: string;
  invoiceNumber: string;
  subtotal: string;
  discountAmount: string;
  taxAmount: string;
  amountDue: string;
  amountPaid: string;
  status: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  dueDate: string;
  createdAt: string;
  member: {
    id: string;
    gymMembership: {
      user: { name: string; email: string };
    };
  };
  payments: PaymentRecord[];
};

const STATUS_STYLES: Record<Invoice['status'], string> = {
  PAID: 'bg-green-100 text-green-800',
  PARTIALLY_PAID: 'bg-amber-100 text-amber-800',
  PENDING: 'bg-gray-100 text-gray-800',
  OVERDUE: 'bg-red-100 text-red-800',
  CANCELLED: 'bg-gray-200 text-gray-500',
};

export default function BranchBillingPage() {
  const { branchId } = useParams<{ branchId: string }>();
  const queryClient = useQueryClient();

  // Plan form state
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState('');
  const [durationDays, setDurationDays] = useState('30');

  // Enrollment form state
  const [memberId, setMemberId] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxPercent, setTaxPercent] = useState('18');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Active inline payment/refund target
  const [payingFeeId, setPayingFeeId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER'>('UPI');
  const [payNotes, setPayNotes] = useState('');

  const [refundingPaymentId, setRefundingPaymentId] = useState<string | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  // Queries
  const { data: plans = [] } = useQuery<MembershipPlan[]>({
    queryKey: ['billing-plans', branchId],
    queryFn: () => apiFetch(`/branches/${branchId}/billing/plans`),
    enabled: !!branchId,
  });

  const { data: users = [] } = useQuery<BranchUser[]>({
    queryKey: ['users', branchId],
    queryFn: () => apiFetch(`/branches/${branchId}/users?type=MEMBER`),
    enabled: !!branchId,
  });

  const { data: invoices = [], isLoading: loadingInvoices } = useQuery<Invoice[]>({
    queryKey: ['billing-invoices', branchId],
    queryFn: () => apiFetch(`/branches/${branchId}/billing/invoices`),
    enabled: !!branchId,
  });

  // Mutations
  const createPlanMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/branches/${branchId}/billing/plans`, {
        method: 'POST',
        body: JSON.stringify({
          name: planName.trim(),
          price: Number(planPrice),
          durationDays: Number(durationDays),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing-plans', branchId] });
      setPlanName('');
      setPlanPrice('');
      setDurationDays('30');
      setFeedback({ type: 'ok', text: 'Membership plan created.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  const enrollMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/branches/${branchId}/billing/enroll`, {
        method: 'POST',
        body: JSON.stringify({
          memberId,
          planId: selectedPlanId,
          startDate,
          discountAmount: Number(discountAmount) || 0,
          taxPercent: Number(taxPercent) || 0,
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['billing-invoices', branchId] });
      setMemberId('');
      setDiscountAmount('0');
      setFeedback({
        type: 'ok',
        text: `Member enrolled. Generated invoice ${res.fee.invoiceNumber}.`,
      });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  const recordPaymentMutation = useMutation({
    mutationFn: (feeId: string) =>
      apiFetch(`/branches/${branchId}/billing/invoices/${feeId}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(payAmount),
          gateway: 'MANUAL',
          method: payMethod,
          notes: payNotes.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing-invoices', branchId] });
      setPayingFeeId(null);
      setPayAmount('');
      setPayNotes('');
      setFeedback({ type: 'ok', text: 'Payment recorded and invoice updated.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  const refundMutation = useMutation({
    mutationFn: (paymentId: string) =>
      apiFetch(`/branches/${branchId}/billing/payments/${paymentId}/refunds`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(refundAmount),
          reason: refundReason.trim(),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing-invoices', branchId] });
      setRefundingPaymentId(null);
      setRefundAmount('');
      setRefundReason('');
      setFeedback({ type: 'ok', text: 'Refund processed and ledger reconciled.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  const razorpayMutation = useMutation({
    mutationFn: (feeId: string) => payInvoiceWithRazorpay(branchId, feeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing-invoices', branchId] });
      setFeedback({ type: 'ok', text: 'Razorpay payment verified and invoice updated.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  // Live GST preview for enrollment form
  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
  const previewSubtotal = selectedPlan ? Number(selectedPlan.price) : 0;
  const previewDiscount = Number(discountAmount) || 0;
  const previewTaxable = Math.max(0, previewSubtotal - previewDiscount);
  const previewTax = Number(((previewTaxable * (Number(taxPercent) || 0)) / 100).toFixed(2));
  const previewTotal = Number((previewTaxable + previewTax).toFixed(2));

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Branch Billing & GST Invoices</h1>
        <Link href={`/admin/branches/${branchId}`} className="text-sm text-blue-600 hover:underline">
          ← Back to Branch
        </Link>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg text-sm border ${
            feedback.type === 'ok'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 1. MEMBERSHIP PLANS */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">1. Membership Plans</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFeedback(null);
            createPlanMutation.mutate();
          }}
          className="flex flex-wrap gap-3"
        >
          <input
            type="text"
            placeholder="Plan Name (e.g., Monthly Standard)"
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            className="border p-2 rounded flex-1 text-sm"
            required
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Price (₹)"
            value={planPrice}
            onChange={(e) => setPlanPrice(e.target.value)}
            className="border p-2 rounded w-32 text-sm"
            required
          />
          <input
            type="number"
            min="1"
            placeholder="Days"
            value={durationDays}
            onChange={(e) => setDurationDays(e.target.value)}
            className="border p-2 rounded w-24 text-sm"
            required
          />
          <button
            type="submit"
            disabled={createPlanMutation.isPending}
            className="bg-black text-white px-4 py-2 rounded text-sm disabled:opacity-50"
          >
            {createPlanMutation.isPending ? 'Saving...' : 'Add Plan'}
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {plans.map((p) => (
            <div key={p.id} className="p-3.5 border rounded-lg bg-gray-50">
              <p className="font-semibold text-sm">{p.name}</p>
              <p className="text-lg font-bold mt-1">₹{Number(p.price).toLocaleString('en-IN')}</p>
              <p className="text-xs text-gray-500">{p.durationDays} days</p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. ENROLL MEMBER & GENERATE INVOICE */}
      <section className="p-5 border rounded-xl space-y-4">
        <h2 className="text-lg font-semibold">2. Enroll Member & Generate GST Invoice</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFeedback(null);
            enrollMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <select
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="border p-2 rounded text-sm md:col-span-2"
              required
            >
              <option value="">Select Member</option>
              {users.map((m) => (
                <option key={m.profileId} value={m.profileId}>
                  {m.name} ({m.email})
                </option>
              ))}
            </select>

            <select
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="border p-2 rounded text-sm md:col-span-2"
              required
            >
              <option value="">Select Plan</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — ₹{Number(p.price).toLocaleString('en-IN')} ({p.durationDays}d)
                </option>
              ))}
            </select>

            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border p-2 rounded text-sm"
              required
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Discount (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                className="border p-1.5 rounded w-24 text-sm text-black"
              />
            </label>

            <label className="text-xs text-gray-600 flex items-center gap-2">
              GST (%)
              <input
                type="number"
                min="0"
                max="28"
                step="0.5"
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
                className="border p-1.5 rounded w-20 text-sm text-black"
              />
            </label>

            {selectedPlan && (
              <p className="text-sm text-gray-700 ml-auto">
                Tax: <strong>₹{previewTax}</strong> · Final Due:{' '}
                <strong className="text-blue-700">₹{previewTotal.toLocaleString('en-IN')}</strong>
              </p>
            )}

            <button
              type="submit"
              disabled={enrollMutation.isPending}
              className="bg-blue-600 text-white px-5 py-2 rounded text-sm font-medium disabled:opacity-50"
            >
              {enrollMutation.isPending ? 'Generating...' : 'Enroll & Create Invoice'}
            </button>
          </div>
        </form>
      </section>

      {/* 3. INVOICES & PAYMENT LEDGER */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">3. Invoices & Payment Ledger</h2>

        {loadingInvoices ? (
          <p className="text-sm text-gray-500">Loading invoices...</p>
        ) : invoices.length === 0 ? (
          <p className="text-sm text-gray-500">No invoices generated yet.</p>
        ) : (
          <div className="space-y-4">
            {invoices.map((inv) => {
              const due = Number(inv.amountDue);
              const paid = Number(inv.amountPaid);
              const remaining = Math.max(0, Number((due - paid).toFixed(2)));

              return (
                <div key={inv.id} className="border rounded-xl p-4 space-y-3 bg-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-sm">{inv.invoiceNumber}</span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${STATUS_STYLES[inv.status]}`}
                        >
                          {inv.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 mt-0.5">
                        {inv.member.gymMembership.user.name} ·{' '}
                        <span className="text-gray-500">{inv.member.gymMembership.user.email}</span>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-semibold">
                        Paid ₹{paid.toLocaleString('en-IN')} / ₹{due.toLocaleString('en-IN')}
                      </p>
                      <p className="text-xs text-gray-500">
                        Subtotal ₹{inv.subtotal} · Discount ₹{inv.discountAmount} · GST ₹{inv.taxAmount}
                      </p>
                    </div>
                  </div>

                  {/* Record Payment Trigger */}
                  {remaining > 0 && inv.status !== 'CANCELLED' && (
                    <div>
                      {payingFeeId === inv.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            setFeedback(null);
                            recordPaymentMutation.mutate(inv.id);
                          }}
                          className="flex flex-wrap gap-2 pt-2 border-t"
                        >
                          <input
                            type="number"
                            min="0.01"
                            max={remaining}
                            step="0.01"
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            placeholder={`Max ₹${remaining}`}
                            className="border p-1.5 rounded text-sm w-32"
                            required
                          />
                          <select
                            value={payMethod}
                            onChange={(e) => setPayMethod(e.target.value as any)}
                            className="border p-1.5 rounded text-sm"
                          >
                            <option value="UPI">UPI</option>
                            <option value="CASH">Cash</option>
                            <option value="CARD">Card</option>
                            <option value="BANK_TRANSFER">Bank Transfer</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Notes / Ref #"
                            value={payNotes}
                            onChange={(e) => setPayNotes(e.target.value)}
                            className="border p-1.5 rounded text-sm flex-1"
                          />
                          <button
                            type="submit"
                            disabled={recordPaymentMutation.isPending}
                            className="bg-green-600 text-white px-3 py-1.5 rounded text-xs font-medium"
                          >
                            Save Payment
                          </button>
                          <button
                            type="button"
                            onClick={() => setPayingFeeId(null)}
                            className="text-xs text-gray-500 px-2"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center gap-4">
                          <button
                            onClick={() => {
                              setPayingFeeId(inv.id);
                              setPayAmount(String(remaining));
                            }}
                            className="text-xs font-medium text-blue-600 hover:underline"
                          >
                            + Record Payment (₹{remaining.toLocaleString('en-IN')} remaining)
                          </button>
                          <button
                            type="button"
                            disabled={razorpayMutation.isPending}
                            onClick={() => {
                              setFeedback(null);
                              razorpayMutation.mutate(inv.id);
                            }}
                            className="text-xs font-medium bg-indigo-600 text-white px-3 py-1.5 rounded hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {razorpayMutation.isPending ? 'Opening Checkout...' : 'Pay Online (Razorpay)'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Recorded Payments & Refund Controls */}
                  {inv.payments.length > 0 && (
                    <div className="pt-2 border-t space-y-2">
                      {inv.payments.map((pay) => {
                        const refundedTotal = pay.refunds.reduce(
                          (sum, r) => sum + Number(r.amount),
                          0,
                        );
                        const refundable = Math.max(
                          0,
                          Number((Number(pay.amount) - refundedTotal).toFixed(2)),
                        );

                        return (
                          <div key={pay.id} className="text-xs bg-gray-50 p-2.5 rounded-lg space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span>
                                <strong>₹{Number(pay.amount).toLocaleString('en-IN')}</strong> via{' '}
                                {pay.method} ({new Date(pay.paymentDate).toLocaleDateString('en-IN')})
                                {pay.notes ? ` · ${pay.notes}` : ''}
                              </span>
                              {refundable > 0 && (
                                <button
                                  onClick={() => {
                                    setRefundingPaymentId(pay.id);
                                    setRefundAmount(String(refundable));
                                  }}
                                  className="text-red-600 hover:underline font-medium"
                                >
                                  Refund
                                </button>
                              )}
                            </div>

                            {pay.refunds.map((ref) => (
                              <p key={ref.id} className="text-red-700 pl-3">
                                ↳ Refunded ₹{Number(ref.amount).toLocaleString('en-IN')} — {ref.reason}
                              </p>
                            ))}

                            {refundingPaymentId === pay.id && (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  setFeedback(null);
                                  refundMutation.mutate(pay.id);
                                }}
                                className="flex flex-wrap gap-2 pt-1"
                              >
                                <input
                                  type="number"
                                  min="0.01"
                                  max={refundable}
                                  step="0.01"
                                  value={refundAmount}
                                  onChange={(e) => setRefundAmount(e.target.value)}
                                  className="border p-1 rounded w-24 bg-white"
                                  required
                                />
                                <input
                                  type="text"
                                  placeholder="Refund reason"
                                  value={refundReason}
                                  onChange={(e) => setRefundReason(e.target.value)}
                                  className="border p-1 rounded flex-1 bg-white"
                                  required
                                />
                                <button
                                  type="submit"
                                  disabled={refundMutation.isPending}
                                  className="bg-red-600 text-white px-2.5 py-1 rounded font-medium"
                                >
                                  Confirm Refund
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRefundingPaymentId(null)}
                                  className="text-gray-500 px-1"
                                >
                                  Cancel
                                </button>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}