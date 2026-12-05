import { Clock, KeyRound, ShieldCheck, XCircle } from 'lucide-react';
import { Invoice } from '../../types';
import { HandoverMethod, useHandover } from './useHandover';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const METHODS: { id: HandoverMethod; label: string }[] = [
  { id: 'Cash at Counter', label: 'Cash' },
  { id: 'UPI', label: 'UPI' },
  { id: 'Card', label: 'Card' },
];
const input = 'w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#ff5500]/60';

/** Counter handover: what the customer paid now, and the owner's credit approval when money is still owed. */
export const TrackerHandoverModal = (props: {
  jobCardId?: string;
  invoice: Invoice | null;
  deliveryType: 'workshop_pickup' | 'doorstep_delivery';
  onClose: () => void;
  onDelivered: () => void;
}) => {
  const h = useHandover(props);
  const { invoice } = props;
  const pending = h.request?.status === 'pending';
  const rejected = h.request?.status === 'rejected';
  const approved = h.request?.status === 'approved';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div ref={h.dialogRef} role="dialog" aria-modal="true" aria-labelledby="handover-title" tabIndex={-1}
        className="bg-[#141416] border border-white/15 rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-start">
          <div>
            <h3 id="handover-title" className="text-lg font-bold text-white flex items-center gap-2"><KeyRound aria-hidden="true" className="w-5 h-5 text-[#ff5500]" />Hand over the car</h3>
            {invoice && <p className="text-xs text-neutral-400 font-mono">{invoice.invoiceNumber}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={h.onClose} className="text-neutral-500 hover:text-white p-1"><XCircle aria-hidden="true" className="w-6 h-6" /></button>
        </div>

        {!invoice ? (
          <p role="alert" className="text-sm text-amber-300">This car has no bill yet. Make the invoice first, then hand it over.</p>
        ) : (
          <>
            <dl className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">Bill</dt><dd className="text-white font-mono">{inr(invoice.total)}</dd></div>
              <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">Paid</dt><dd className="text-white font-mono">{inr((invoice.paidAmount ?? 0) + (h.recorded ?? 0))}</dd></div>
              <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">To collect</dt><dd className="text-[#ff7a33] font-mono">{inr(h.due - (h.recorded ?? 0))}</dd></div>
            </dl>

            {(invoice.insurerShare ?? 0) > 0 && (
              <p className="text-xs text-sky-300">Insurer pays ₹{invoice.insurerShare!.toLocaleString('en-IN')} directly; collect only the customer's share.</p>
            )}
            {h.pastDues.length > 0 && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/[0.06] p-3 space-y-1">
                <p className="text-sm text-red-300 font-semibold">Old dues to collect first</p>
                <ul className="text-xs text-neutral-300 space-y-0.5">
                  {h.pastDues.map((p) => (
                    <li key={p.invoiceId} className="flex justify-between gap-2">
                      <span className="font-mono">{p.invoiceNumber}{p.daysLate > 0 ? ` · ${p.daysLate} days late` : ''}</span>
                      <span className="font-mono text-white">{inr(p.remaining)}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-white flex justify-between border-t border-white/10 pt-1"><span>Total to collect (old + this bill)</span><span className="font-mono">{inr(h.due)}</span></p>
              </div>
            )}

            {h.recorded === null && h.due > 0 && (
              <fieldset className="space-y-2">
                <legend className="text-xs text-neutral-400">Received now</legend>
                <div className="flex gap-2">
                  <label htmlFor="handover-amount" className="sr-only">Amount received in rupees</label>
                  <input id="handover-amount" inputMode="numeric" value={h.received} onChange={(e) => h.setReceived(e.target.value.replace(/\D/g, ''))} className={`${input} font-mono`} />
                  {METHODS.map((m) => (
                    <button key={m.id} type="button" aria-pressed={h.method === m.id} onClick={() => h.setMethod(m.id)}
                      className={`px-3 rounded-lg text-xs font-semibold ${h.method === m.id ? 'bg-white text-black' : 'bg-white/[0.06] text-white hover:bg-white/10'}`}>{m.label}</button>
                  ))}
                </div>
              </fieldset>
            )}
            {h.recorded !== null && <p className="text-xs text-emerald-400">{inr(h.recorded)} received is saved on the bill.</p>}

            {h.left > 0 && !approved && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.06] p-3 space-y-2">
                <p className="text-sm text-amber-300 font-semibold">{inr(h.left)} will still be owed: needs the owner's credit approval.</p>
                {!pending && (
                  <>
                    <label htmlFor="handover-reason" className="block text-xs text-neutral-400">Why can't they pay it all now?</label>
                    <input id="handover-reason" value={h.reason} maxLength={300} onChange={(e) => h.setReason(e.target.value)} placeholder="e.g. Regular customer, pays on salary day" className={input} />
                    <label htmlFor="handover-promise" className="block text-xs text-neutral-400">Promised to pay by</label>
                    <input id="handover-promise" type="date" value={h.promiseDate} onChange={(e) => h.setPromiseDate(e.target.value)} className={input} />
                  </>
                )}
              </div>
            )}

            {pending && (
              <p role="status" className="text-sm text-amber-300 flex items-center gap-2"><Clock aria-hidden="true" className="w-4 h-4" />Waiting for the owner to approve… keep this open.</p>
            )}
            {rejected && (
              <p role="alert" className="text-sm text-red-400">
                Owner said no{h.request?.decisionNote ? `: ${h.request.decisionNote}` : ''}. Collect the rest, or{' '}
                <button type="button" onClick={h.askAgain} className="underline">ask again</button>.
              </p>
            )}
            {approved && <p role="status" className="text-sm text-emerald-400 flex items-center gap-2"><ShieldCheck aria-hidden="true" className="w-4 h-4" />Owner approved credit. You can hand over the car.</p>}
            {h.error && <p role="alert" className="text-sm text-red-400">{h.error}</p>}

            <button type="button" disabled={h.busy || pending || rejected} onClick={approved ? h.deliverApproved : h.submit}
              className="w-full py-3 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-bold disabled:opacity-50">
              {h.busy ? 'Saving…' : !h.needsCredit ? 'Hand over the car' : h.owner ? 'Approve credit & hand over' : 'Save payment & ask owner'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
