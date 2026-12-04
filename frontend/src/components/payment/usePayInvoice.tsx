import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Invoice, PaymentConfig, PaymentRecord } from '../../types';
import { errorMessage, reportError } from '../../services/apiClient';
import { balanceDue, PaymentService } from '../../services/paymentService';

const UTR_RE = /^\d{12}$/;

/** State for paying one invoice: UPI (claim + staff verification) or Razorpay when the garage has it switched on. */
export function usePayInvoice(invoice: Invoice, onPaid?: () => void) {
  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [utr, setUtr] = useState('');
  const [utrError, setUtrError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [onlineBusy, setOnlineBusy] = useState(false);
  const busy = useRef(false); // blocks a double click before the button re-renders as disabled

  const load = useCallback(async () => {
    try {
      const [cfg, list] = await Promise.all([PaymentService.config(), PaymentService.forInvoice(invoice.id)]);
      setConfig(cfg);
      setPayments(list);
    } catch (err) {
      reportError(err);
    } finally {
      setLoading(false);
    }
  }, [invoice.id]);

  useEffect(() => {
    load();
  }, [load]);

  const due = balanceDue(invoice);
  const upiClaims = payments.filter((p) => p.gateway === 'upi');
  const pendingClaim = upiClaims.find((p) => p.status === 'pending');
  const lastClaim = upiClaims[upiClaims.length - 1];
  const rejectedClaim = !pendingClaim && lastClaim?.status === 'rejected' ? lastClaim : undefined;
  const pendingDriver = payments.find((p) => p.gateway === 'driver' && p.status === 'pending');

  const submitUtr = async (e: FormEvent) => {
    e.preventDefault();
    const digits = utr.replace(/[\s-]/g, '');
    if (!UTR_RE.test(digits)) {
      setUtrError('Enter the 12-digit UPI reference number (UTR) from your UPI app.');
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    setUtrError(null);
    try {
      await PaymentService.claimUpi(invoice.id, digits);
      setUtr('');
      await load();
    } catch (err) {
      setUtrError(errorMessage(err));
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  };

  const payOnline = async () => {
    if (busy.current) return;
    busy.current = true;
    setOnlineBusy(true);
    try {
      if ((await PaymentService.payWithRazorpay(invoice.id)) === 'paid') onPaid?.();
    } catch (err) {
      reportError(err);
    } finally {
      busy.current = false;
      setOnlineBusy(false);
      load();
    }
  };

  return { invoice, due, config, loading, pendingClaim, pendingDriver, rejectedClaim, utr, setUtr, utrError, submitting, submitUtr, onlineBusy, payOnline };
}

export type PayInvoiceModel = ReturnType<typeof usePayInvoice>;
