import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { InsuranceReceivable } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { InsuranceService } from '../../services/insuranceService';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const newKey = () => `INS-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Dues tab: what cashless insurers still owe the garage. Never part of any customer's dues. */
export const AdminInsuranceReceivables = ({ canRecord, isOwner, refreshKey }: { canRecord: boolean; isOwner: boolean; refreshKey: unknown }) => {
  const [rows, setRows] = useState<InsuranceReceivable[]>([]);
  const [open, setOpen] = useState<{ row: InsuranceReceivable; kind: 'pay' | 'short' } | null>(null);
  const [amount, setAmount] = useState('');
  const [text, setText] = useState('');
  const [action, setAction] = useState<'customer_pays' | 'waive'>('customer_pays');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const requestId = useRef(newKey());

  const load = () => InsuranceService.receivables().then(setRows).catch(reportError);
  useEffect(() => { load(); }, [refreshKey]);

  const start = (row: InsuranceReceivable, kind: 'pay' | 'short') => {
    setOpen({ row, kind });
    setAmount(kind === 'pay' ? String(row.receivable) : '');
    setText('');
    requestId.current = newKey();
  };

  const submit = async () => {
    if (!open || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      if (open.kind === 'pay') await InsuranceService.pay(open.row.id, Number(amount), text.trim() || undefined, requestId.current);
      else await InsuranceService.closeShort(open.row.id, action, text.trim());
      showToast(open.kind === 'pay' ? 'Insurer payment recorded' : 'Claim closed');
      setOpen(null);
      await load();
    } catch (err) {
      reportError(err);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (rows.length === 0) return null;
  const total = rows.reduce((s, r) => s + r.receivable, 0);
  const valid = open?.kind === 'pay' ? Number(amount) > 0 && Number(amount) <= open.row.receivable : text.trim().length > 0;
  return (
    <section aria-labelledby="ins-recv-title" className="rounded-xl border border-sky-500/25 bg-sky-500/[0.04] p-4 space-y-3 text-xs">
      <h2 id="ins-recv-title" className="text-sm font-bold text-sky-200 flex items-center gap-2">
        <ShieldCheck aria-hidden="true" className="w-4 h-4" />Insurance receivables · {inr(total)}
      </h2>
      <ul className="divide-y divide-white/5">
        {rows.map((r) => (
          <li key={r.id} className="py-2 space-y-2">
            <div className="flex flex-wrap justify-between gap-2">
              <span>
                <strong className="text-white">{r.insurerName}</strong> · claim {r.claimNumber || '—'} · {r.customerName} · {r.vehicle}
                <span className="block text-neutral-500 font-mono">{r.invoiceNumber ?? 'No bill yet'} · share {inr(r.share)} · paid {inr(r.insurerPaid)} · {r.daysOpen} days</span>
              </span>
              <span className="flex items-center gap-2">
                <strong className="font-mono text-white">{inr(r.receivable)}</strong>
                {canRecord && r.invoiceNumber && <button type="button" onClick={() => start(r, 'pay')} className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white font-bold">Record insurer payment</button>}
                {isOwner && r.invoiceNumber && r.receivable > 0 && <button type="button" onClick={() => start(r, 'short')} className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white">Close short</button>}
              </span>
            </div>
            {open?.row.id === r.id && (
              <div className="rounded-lg bg-black/40 p-3 space-y-2">
                {open.kind === 'pay' ? (
                  <>
                    <label htmlFor={`ins-amt-${r.id}`} className="block text-neutral-400">Amount received from the insurer (₹)</label>
                    <input id={`ins-amt-${r.id}`} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white font-mono" />
                    <label htmlFor={`ins-ref-${r.id}`} className="block text-neutral-400">Bank reference (optional)</label>
                    <input id={`ins-ref-${r.id}`} value={text} maxLength={80} onChange={(e) => setText(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white" />
                  </>
                ) : (
                  <>
                    <p className="text-amber-300">The insurer will not pay the remaining {inr(r.receivable)}. Who covers it?</p>
                    <fieldset className="flex gap-4 text-white">
                      <legend className="sr-only">Who covers the shortfall</legend>
                      <label htmlFor={`ins-cp-${r.id}`} className="flex items-center gap-1.5"><input id={`ins-cp-${r.id}`} type="radio" checked={action === 'customer_pays'} onChange={() => setAction('customer_pays')} className="accent-[#ff5500]" />Customer pays</label>
                      <label htmlFor={`ins-wv-${r.id}`} className="flex items-center gap-1.5"><input id={`ins-wv-${r.id}`} type="radio" checked={action === 'waive'} onChange={() => setAction('waive')} className="accent-[#ff5500]" />Waive it</label>
                    </fieldset>
                    <label htmlFor={`ins-why-${r.id}`} className="block text-neutral-400">Reason</label>
                    <input id={`ins-why-${r.id}`} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="e.g. Depreciation deducted by the insurer" className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white" />
                  </>
                )}
                <div className="flex gap-2">
                  <button type="button" disabled={!valid || busy} onClick={submit} className="px-3 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-bold disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button>
                  <button type="button" onClick={() => setOpen(null)} className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white">Cancel</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
