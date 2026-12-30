import { api } from './api';

type RazorpayOrderResponse = {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  invoiceNumber: string;
  memberFeeId: string;
  gymName: string;
  memberName: string;
  memberEmail: string;
};

type RazorpaySuccessResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser'));
  }
  if (window.Razorpay) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load Razorpay Checkout script')),
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('Failed to load Razorpay Checkout script'));
    document.body.appendChild(script);
  });
}

export async function payInvoiceWithRazorpay(
  branchId: string,
  feeId: string,
): Promise<{ verified: boolean; duplicate?: boolean }> {
  const order = await api.billing.createRazorpayOrder<RazorpayOrderResponse>(
    branchId,
    feeId,
  );
  await loadRazorpayScript();

  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout failed to initialize');
  }

  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: order.gymName,
      description: `Invoice ${order.invoiceNumber}`,
      order_id: order.orderId,
      prefill: {
        name: order.memberName,
        email: order.memberEmail,
      },
      handler: async (res: RazorpaySuccessResponse) => {
        try {
          const verified = await api.billing.verifyRazorpayPayment<{
            verified: boolean;
            duplicate?: boolean;
          }>(branchId, feeId, {
            razorpayOrderId: res.razorpay_order_id,
            razorpayPaymentId: res.razorpay_payment_id,
            razorpaySignature: res.razorpay_signature,
          });
          resolve(verified);
        } catch (err) {
          reject(err);
        }
      },
      modal: {
        ondismiss: () => reject(new Error('Payment cancelled by user')),
      },
    });
    rzp.open();
  });
}
