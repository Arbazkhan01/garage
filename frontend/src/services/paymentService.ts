import { Invoice, PaymentConfig, PaymentRecord } from '../types';
import { BRAND } from '../config/brand';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    Razorpay?: any;
  }
}

const CHECKOUT_JS = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpayOrder {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  invoiceNumber: string;
  prefill: { name: string; email: string; contact: string };
}

/** What is still owed on an invoice. */
export const balanceDue = (inv: Invoice) => inv.remainingAmount ?? Math.max(0, inv.total - (inv.paidAmount ?? 0) - (inv.waivedAmount ?? 0));

/** Nothing more to collect: paid in full, or settled with a waiver. */
export const isClosed = (inv: Pick<Invoice, 'paymentStatus'>) => ['paid', 'PAID', 'settled', 'void'].includes(inv.paymentStatus);
export const isVoid = (inv: Pick<Invoice, 'paymentStatus'>) => inv.paymentStatus === 'void';

/** upi:// link that opens any UPI app with the garage's UPI id, the amount and the invoice number filled in. */
// Built by hand: URLSearchParams turns spaces into "+", which some UPI apps show literally. The UPI id keeps its "@".
export const upiLink = (amount: number, invoiceNumber: string) =>
  `upi://pay?pa=${BRAND.upiId}&pn=${encodeURIComponent(BRAND.name)}&am=${amount}&cu=INR&tn=${encodeURIComponent(`Invoice ${invoiceNumber}`)}`;

let checkoutScript: Promise<void> | null = null;
const loadCheckout = () => {
  if (window.Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = CHECKOUT_JS;
    s.onload = () => resolve();
    s.onerror = () => {
      checkoutScript = null;
      reject(new Error('Could not load the Razorpay checkout. Check your internet connection or pay by UPI.'));
    };
    document.body.appendChild(s);
  });
  return checkoutScript;
};

/** Real payments: UPI claims that staff verify, Razorpay checkout, and the staff "payments to verify" queue. */
export class PaymentService {
  static config(): Promise<PaymentConfig> {
    return Api.get<PaymentConfig>('/api/payments/config');
  }

  static forInvoice(invoiceId: string): Promise<PaymentRecord[]> {
    return Api.get<PaymentRecord[]>(`/api/invoices/${invoiceId}/payments`);
  }

  /** "I paid by UPI": the invoice stays unpaid until staff find the money and verify it. */
  static async claimUpi(invoiceId: string, utr: string, amount?: number): Promise<PaymentRecord> {
    const payment = await Api.post<PaymentRecord>(`/api/invoices/${invoiceId}/upi-claim`, { utr, amount });
    await DataStore.refresh();
    return payment;
  }

  /**
   * Opens Razorpay Checkout for the balance. Resolves 'paid' once the server has checked the signature,
   * or 'closed' if the customer closed the window.
   */
  static async payWithRazorpay(invoiceId: string): Promise<'paid' | 'closed'> {
    const order = await Api.post<RazorpayOrder>(`/api/invoices/${invoiceId}/razorpay/order`);
    await loadCheckout();
    const result = await new Promise<'paid' | 'closed'>((resolve, reject) => {
      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: BRAND.name,
        description: `Invoice ${order.invoiceNumber}`,
        prefill: order.prefill,
        theme: { color: '#ff5500' },
        handler: (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          Api.post('/api/payments/razorpay/verify', {
            orderId: resp.razorpay_order_id, paymentId: resp.razorpay_payment_id, signature: resp.razorpay_signature,
          }).then(() => resolve('paid'), reject);
        },
        modal: { ondismiss: () => resolve('closed') },
      });
      checkout.on('payment.failed', (r: any) => reject(new Error(r?.error?.description || 'The payment did not go through.')));
      checkout.open();
    });
    await DataStore.refresh();
    return result;
  }

  // ---- staff
  static queue(status?: PaymentRecord['status']): Promise<PaymentRecord[]> {
    return Api.get<PaymentRecord[]>('/api/payments', status ? { status } : undefined);
  }

  static async verify(paymentId: string): Promise<void> {
    await Api.post(`/api/payments/${paymentId}/verify`);
    await DataStore.refresh();
  }

  static async reject(paymentId: string, reason: string): Promise<void> {
    await Api.post(`/api/payments/${paymentId}/reject`, { reason });
    await DataStore.refresh();
  }
}
