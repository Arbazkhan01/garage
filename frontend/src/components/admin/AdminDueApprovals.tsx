import { useEffect, useState } from 'react';
import { Check, HandCoins, X } from 'lucide-react';
import { DueApproval } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { DueService } from '../../services/dueService';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Owner only (credit.approve): cars waiting to leave with money owed. Polls every 15 s. */
export const AdminDueApprovals = () => {
  const [items, setItems] = useState<DueApproval[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => DueService.list('pending').then(setItems).catch(() => {});
  useEffect(() => {
    load();
    const t = window.setInterval(load, 15000);
    return () => window.clearInterval(t);
  }, []);

  if (items.length === 0) return null;

  const decide = async (a: DueApproval, ok: boolean) => {
    const note = (notes[a.id] ?? '').trim();
    if (!ok && !note) {
      showToast('Write why, so the counter or driver can tell the customer.');
      return;
    }
    setBusy(a.id);
    try {
      if (ok) await DueService.approve(a.id, note);
      else await DueService.reject(a.id, note);
      showToast(ok ? `Credit approved for ${a.customerName ?? a.bookingId}` : 'Credit refused');
      await load();
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="due-approvals-title" className="bg-amber-500/[0.06] border border-amber-500/30 rounded-xl p-4 sm:p-5 space-y-3">
      <h2 id="due-approvals-title" className="text-base font-bold text-amber-300 flex items-center gap-2">
        <HandCoins aria-hidden="true" className="w-5 h-5" />Credit requests ({items.length})
      </h2>
      {items.map((a) => (
        <article key={a.id} className="bg-black/40 rounded-lg p-3 space-y-2 text-xs">
          <div className="flex flex-wrap justify-between gap-2">
            <div>
              <strong className="text-white text-sm">{a.customerName ?? 'Customer'}</strong>
              {a.customerPhone && <span className="text-neutral-400 font-mono ml-2">{a.customerPhone}</span>}
              <p className="text-neutral-400 font-mono">{a.invoiceNumber ?? a.bookingId}{a.invoiceTotal ? ` · bill ${inr(a.invoiceTotal)}` : ''}</p>
            </div>
            <div className="text-right">
              <p className="text-amber-300 font-mono text-base font-bold">{inr(a.amount)} owed</p>
              <p className="text-neutral-400">pays by {a.promiseDate}</p>
            </div>
          </div>
          {a.customerOpenDues && (
            <p role="note" className="text-red-300 font-semibold">
              Already owes {inr(a.customerOpenDues.total)} on earlier bills{a.customerOpenDues.daysLate > 0 ? `, ${a.customerOpenDues.daysLate} days late` : ''}. This request includes it.
            </p>
          )}
          <p className="text-neutral-300">“{a.reason}”</p>
          <p className="text-neutral-500">Asked by {a.requestedByName} ({a.source === 'driver' ? 'driver at the door' : 'counter'})</p>
          <label htmlFor={`due-note-${a.id}`} className="sr-only">Note for the person who asked</label>
          <input id={`due-note-${a.id}`} value={notes[a.id] ?? ''} maxLength={300} onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })}
            placeholder="Note (needed if you say no)" className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white" />
          <div className="flex gap-2">
            <button type="button" disabled={busy === a.id} onClick={() => decide(a, true)}
              className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1 disabled:opacity-50">
              <Check aria-hidden="true" className="w-4 h-4" />Approve
            </button>
            <button type="button" disabled={busy === a.id} onClick={() => decide(a, false)}
              className="flex-1 py-2 rounded-lg bg-white/[0.06] hover:bg-red-600/30 text-white font-bold flex items-center justify-center gap-1 disabled:opacity-50">
              <X aria-hidden="true" className="w-4 h-4" />Say no
            </button>
          </div>
        </article>
      ))}
    </section>
  );
};
