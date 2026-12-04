import { useEffect, useRef, useState } from 'react';
import { DueApproval, Invoice } from '../../types';
import { ApiError, errorMessage } from '../../services/apiClient';
import { AuthService } from '../../services/authService';
import { can } from '../../services/permissions';
import { JobCardService } from '../../services/jobCardService';
import { DueService, dayFromToday } from '../../services/dueService';
import { useDialogA11y } from '../a11y';

export type HandoverMethod = 'Cash at Counter' | 'UPI' | 'Card';
const POLL_MS = 10_000;

/**
 * Handing a car back at the counter: record what the customer paid now; if money is still owed, the owner approves
 * udhaar (in one step if the owner is the one handing over, otherwise by request while the counter waits).
 */
export function useHandover(opts: {
  jobCardId?: string;
  invoice: Invoice | null;
  deliveryType: 'workshop_pickup' | 'doorstep_delivery';
  onClose: () => void;
  onDelivered: () => void;
}) {
  const { jobCardId, invoice, deliveryType, onClose, onDelivered } = opts;
  const owner = can(AuthService.getCurrentUser(), 'credit.approve');
  const due = invoice ? invoice.remainingAmount ?? invoice.total - (invoice.paidAmount ?? 0) : 0;

  // Empty, not the full bill: staff type what they actually received (a prefilled full amount was one click from a wrong record).
  const [received, setReceived] = useState('');
  const [method, setMethod] = useState<HandoverMethod>('Cash at Counter');
  const [reason, setReason] = useState('');
  const [promiseDate, setPromiseDate] = useState(dayFromToday(7));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [request, setRequest] = useState<DueApproval | null>(null);
  /** Amount already saved on the bill by an earlier attempt (null = nothing saved yet). */
  const [recorded, setRecorded] = useState<number | null>(null);
  const dialogRef = useDialogA11y<HTMLDivElement>(true, onClose);
  const busyRef = useRef(false);
  /** One id per dialog: a retried handover (lost reply, second click) can't record the same money twice. */
  const txnRef = useRef(`HANDOVER-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

  // Reopened dialog: pick up a request made earlier (money for it was already saved on the bill).
  useEffect(() => {
    if (!invoice || due <= 0) return;
    DueService.latestForInvoice(invoice.id)
      .then((latest) => {
        if (latest && (latest.status === 'pending' || latest.status === 'approved')) {
          setRequest(latest);
          setRecorded(0);
        }
      })
      .catch(() => undefined);
  }, [invoice?.id]);

  const amount = Math.max(0, Math.min(Number(received) || 0, due));
  const left = due - (recorded ?? amount);
  const needsUdhaar = left > 0 && request?.status !== 'approved';

  // Waiting for the owner: check the decision every few seconds.
  useEffect(() => {
    if (request?.status !== 'pending') return;
    const timer = window.setInterval(() => {
      DueService.get(request.id).then(setRequest).catch(() => undefined);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [request?.id, request?.status]);

  const run = async (fn: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const payment = () => (recorded === null && amount > 0 ? { method, amount, transactionId: txnRef.current } : undefined);
  const deliver = async (extra: { approveDue?: { reason: string; promiseDate: string } } = {}) => {
    if (!jobCardId) throw new Error('This booking has no job card to deliver.');
    await JobCardService.deliverVehicle(jobCardId, deliveryType, { payment: payment(), ...extra });
    onDelivered();
  };

  const validUdhaar = () => {
    if (!reason.trim()) return 'Write why the customer is not paying everything now.';
    if (!promiseDate || promiseDate < dayFromToday(0)) return 'Pick the date the customer promised to pay (today or later).';
    return null;
  };

  /** Main button: deliver when nothing is owed; otherwise owner approves inline or staff ask the owner. */
  const submit = () =>
    run(async () => {
      if (!needsUdhaar) return deliver();
      const problem = validUdhaar();
      if (problem) throw new Error(problem);
      if (owner) return deliver({ approveDue: { reason: reason.trim(), promiseDate } });
      if (invoice && !request) {
        // Record the money received first (the server keeps it even though the car can't go yet), then ask.
        try {
          await deliver();
          return; // driver money already covered it
        } catch (err) {
          if (!(err instanceof ApiError && err.code === 'DUE_NEEDS_APPROVAL')) throw err;
          setRecorded(amount);
        }
        setRequest(await DueService.requestForInvoice(invoice.id, reason.trim(), promiseDate));
      }
    });

  /** After the owner approved: hand the car over (money was recorded already). */
  const deliverApproved = () => run(() => deliver());
  /** After a rejection: change the reason/date and ask again. */
  const askAgain = () => setRequest(null);

  return {
    owner, due, received, setReceived, method, setMethod, reason, setReason, promiseDate, setPromiseDate,
    amount, left, needsUdhaar, busy, error, request, recorded, dialogRef, submit, deliverApproved, askAgain, onClose,
  };
}

export type HandoverModel = ReturnType<typeof useHandover>;
