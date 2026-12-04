import { useEffect, useRef, useState } from 'react';
import { Undo2, X } from 'lucide-react';
import { Invoice } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { DueService } from '../../services/dueService';
import { balanceDue } from '../../services/paymentService';
import { useDialogA11y } from '../a11y';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Owner only: let part (or all) of a bill's balance go as a settlement, and undo earlier waivers. */
export const AdminWaiveModal = ({ invoiceId, onClose }: { invoiceId: string; onClose: () => void }) => {
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  /** Same id on a double click or retry: the server records the waiver once. */
  const requestId = useRef(`WAIVE-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    DueService.invoice(invoiceId).then(setInvoice).catch(reportError);
  }, [invoiceId]);

  const due = invoice ? balanceDue(invoice) : 0;
  const value = Number(amount);
  const valid = Number.isInteger(value) && value > 0 && value <= due && reason.trim().length > 0;

  const run = async (fn: () => Promise<Invoice>, done: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      setInvoice(await fn());
      showToast(done);
      setAmount('');
      setReason('');
      requestId.current = `WAIVE-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    } catch (err) {
      reportError(err);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="waive-title" tabIndex={-1}
        className="bg-[#141416] border border-white/10 rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="waive-title" className="font-bold text-lg text-white">Waive · {invoice?.invoiceNumber ?? '…'}</h3>
          <button aria-label="Close" onClick={onClose} className="text-neutral-400 hover:text-white"><X aria-hidden="true" className="w-5 h-5" /></button>
        </div>
        {invoice && (
          <>
            <dl className="grid grid-cols-4 gap-2 text-center">
              <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">Bill</dt><dd className="text-white font-mono">{inr(invoice.total)}</dd></div>
              <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">Paid</dt><dd className="text-white font-mono">{inr(invoice.paidAmount ?? 0)}</dd></div>
              <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">Waived</dt><dd className="text-sky-300 font-mono">{inr(invoice.waivedAmount ?? 0)}</dd></div>
              <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">Due</dt><dd className="text-[#ff7a33] font-mono">{inr(due)}</dd></div>
            </dl>
            <p className="text-neutral-400">{invoice.customerName}. Waived money is not counted as cash received.</p>

            {due > 0 && (
              <div className="space-y-2">
                <label htmlFor="waive-amount" className="block text-neutral-400">Amount to waive (₹)</label>
                <input id="waive-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white font-mono" />
                <label htmlFor="waive-reason" className="block text-neutral-400">Reason</label>
                <input id="waive-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Customer paid ₹1,500, rest settled" className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white" />
                {amount !== '' && <p className={value > due ? 'text-red-400' : 'text-neutral-300'}>{value > due ? `At most ${inr(due)}.` : `New due: ${inr(Math.max(0, due - value))}`}</p>}
                <button type="button" disabled={!valid || busy}
                  onClick={() => run(() => DueService.waive(invoice.id, value, reason.trim(), requestId.current), `${inr(value)} waived on ${invoice.invoiceNumber}`)}
                  className="w-full py-2.5 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-bold disabled:opacity-50">
                  {busy ? 'Saving…' : 'Waive'}
                </button>
              </div>
            )}

            {(invoice.waivers ?? []).length > 0 && (
              <ul className="space-y-2 border-t border-white/10 pt-3" aria-label="Earlier waivers">
                {invoice.waivers!.map((w) => (
                  <li key={w.id} className="flex items-start justify-between gap-2">
                    <span className={w.undoneAt ? 'text-neutral-500 line-through' : 'text-neutral-300'}>
                      {inr(w.amount)} · {w.reason} <span className="text-neutral-500">({w.createdByName}, {w.createdAt.slice(0, 10)})</span>
                    </span>
                    {!w.undoneAt && (
                      <button type="button" disabled={busy} onClick={() => run(() => DueService.undoWaiver(invoice.id, w.id), 'Waiver undone')}
                        className="shrink-0 px-2 py-1 rounded bg-white/[0.06] hover:bg-white/10 text-white flex items-center gap-1">
                        <Undo2 aria-hidden="true" className="w-3.5 h-3.5" />Undo
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
};
