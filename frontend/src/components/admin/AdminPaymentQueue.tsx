import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import { Invoice, PaymentRecord } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { PaymentService } from '../../services/paymentService';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const when = (iso: string) => new Date(iso.endsWith('Z') ? iso : `${iso}Z`).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * Payments waiting for the office: UPI payments customers say they made (check the bank statement for the UTR),
 * and cash/UPI drivers collected at the drop (confirm when the driver hands the money in).
 * Verify = the invoice is paid. Rejecting a UPI claim tells the customer why; rejecting a driver collection doesn't.
 */
export const AdminPaymentQueue = ({ canManage, invoices }: { canManage: boolean; invoices: Invoice[] }) => {
  const [rows, setRows] = useState<PaymentRecord[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(() => {
    PaymentService.queue('pending')
      .then((list) => setRows(list.filter((p) => p.gateway === 'upi' || p.gateway === 'driver')))
      .catch(reportError);
  }, []);

  // Reload when invoices change (a new claim notifies staff and DataStore refreshes).
  useEffect(load, [load, invoices]);

  const act = async (p: PaymentRecord, action: 'verify' | 'reject') => {
    setBusyId(p.id);
    try {
      if (action === 'verify') await PaymentService.verify(p.id);
      else await PaymentService.reject(p.id, reason.trim());
      showToast(action === 'verify' ? `Payment confirmed: ${p.invoiceNumber}` : `Payment rejected: ${p.invoiceNumber}`);
      setRejecting(null);
      setReason('');
      load();
    } catch (err) {
      reportError(err);
    } finally {
      setBusyId(null);
    }
  };

  if (!rows || rows.length === 0) return null;

  return (
    <section aria-labelledby="pay-queue" className="rounded-xl border border-amber-500/30 bg-amber-500/[0.05] p-4 sm:p-5 space-y-3">
      <h3 id="pay-queue" className="text-sm font-semibold text-amber-300 flex items-center gap-2">
        <Clock aria-hidden="true" className="w-4 h-4" /> Payments to confirm <span className="text-neutral-400 font-normal">· {rows.length}</span>
      </h3>
      <p className="text-xs text-neutral-400">
        UPI: find the reference (UTR) and amount in the bank statement. Driver collections: confirm when the driver hands in the cash or the UPI shows in the account.
        The invoice is marked paid only when you confirm.
      </p>
      <ul className="space-y-2">
        {rows.map((p) => (
          <li key={p.id} className="rounded-lg bg-black/30 border border-white/[0.06] p-3 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-white font-semibold">{p.customerName} <span className="font-mono text-[#ff7a33]">{p.invoiceNumber}</span></p>
                <p className="text-neutral-400">
                  <strong className="text-white font-mono">{inr(p.amount)}</strong>
                  {p.gateway === 'driver'
                    ? <> · {p.method} collected by driver <span className="text-white">{p.collectedBy}</span>{p.utr && <> · UTR <span className="font-mono text-white">{p.utr}</span></>}</>
                    : <> · UTR <span className="font-mono text-white">{p.utr}</span></>}
                  {' '}· {when(p.createdAt)}
                  {p.customerPhone && <> · {p.customerPhone}</>}
                </p>
              </div>
              {canManage && rejecting !== p.id && (
                <span className="flex gap-2">
                  <button type="button" disabled={busyId === p.id} onClick={() => act(p, 'verify')} aria-label={`Confirm payment for ${p.invoiceNumber}`}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1.5 disabled:opacity-50">
                    <Check aria-hidden="true" className="w-3.5 h-3.5" /> Money received
                  </button>
                  <button type="button" disabled={busyId === p.id} onClick={() => setRejecting(p.id)} aria-label={`Reject payment for ${p.invoiceNumber}`}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white flex items-center gap-1.5 disabled:opacity-50">
                    <X aria-hidden="true" className="w-3.5 h-3.5" /> Not found
                  </button>
                </span>
              )}
            </div>
            {rejecting === p.id && (
              <div className="flex flex-wrap items-end gap-2">
                <div className="grow">
                  <label htmlFor={`reject-${p.id}`} className="block text-neutral-400 mb-1">
                    {p.gateway === 'driver' ? 'Reason (kept in the audit log; the customer is not told)' : 'Reason (the customer sees this)'}
                  </label>
                  <input id={`reject-${p.id}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
                    placeholder="e.g. No payment with this UTR in the bank statement"
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60" />
                </div>
                <button type="button" disabled={!reason.trim() || busyId === p.id} onClick={() => act(p, 'reject')}
                  className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold disabled:opacity-50">Reject payment</button>
                <button type="button" onClick={() => { setRejecting(null); setReason(''); }} className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white">Cancel</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
