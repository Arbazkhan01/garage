import { useRef, useState, type FormEvent } from 'react';
import { Check, Clock, IndianRupee, QrCode } from 'lucide-react';
import { DriverTask } from '../../types';
import { upiLink } from '../../services/paymentService';
import { BRAND } from '../../config/brand';
import { UpiQr } from '../payment/UpiQr';
import { type DriverModel } from './useDriverDashboard';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/**
 * Drop leg: what the customer owes, and a form to record what the driver took (cash or UPI). Pickup leg (no bill
 * yet): an advance, taken off the bill when it's made. The office confirms both in its payment queue.
 */
export const DriverCollectPayment = ({ task, m }: { task: DriverTask; m: DriverModel }) => {
  const [method, setMethod] = useState<'Cash' | 'UPI'>('Cash');
  const [amount, setAmount] = useState(task.amountDue === null ? '' : String(task.amountDue + (task.pastDues ?? []).reduce((s, p) => s + p.remaining, 0)));
  const [reference, setReference] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** One id per form: a retried submit is recorded once by the server. */
  const requestId = useRef(`COL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  const busy = m.busyId === task.id;
  /** This bill plus the customer's old bills (paid first by the server). */
  const pastTotal = (task.pastDues ?? []).reduce((s, p) => s + p.remaining, 0);
  const due = task.amountDue === null ? null : task.amountDue + pastTotal;
  const advanceMode = task.collectMode === 'advance';

  if (!advanceMode && task.status !== 'READY_FOR_DROP' && task.status !== 'DELIVERED') return null;

  if (!advanceMode && due === null) {
    if (task.status === 'DELIVERED') return null;
    return (
      <p className="text-xs text-amber-300 rounded-lg bg-amber-500/10 border border-amber-500/25 p-3">
        No bill yet for this car. Call the workshop before taking any money.
      </p>
    );
  }
  if (!advanceMode && task.collectionPending) {
    return (
      <p role="status" className="text-xs text-amber-300 rounded-lg bg-amber-500/10 border border-amber-500/25 p-3 flex items-center gap-2">
        <Clock aria-hidden="true" className="w-4 h-4 shrink-0" /> Payment recorded. Hand it over at the garage; the office will confirm it.
      </p>
    );
  }
  if (!advanceMode && due !== null && due <= 0) {
    return (
      <p className="text-xs text-emerald-400 flex items-center gap-2"><Check aria-hidden="true" className="w-4 h-4" /> Bill already paid. Nothing to collect.</p>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isInteger(value) || value <= 0) return setError('Enter the amount you received, in rupees.');
    if (!advanceMode && due !== null && value > due) return setError(`The customer owes ${inr(due)}. You can't record more than that.`);
    setError(null);
    m.collect(task, method, value, method === 'UPI' ? reference.trim() : undefined, advanceMode ? undefined : requestId.current);
  };

  const id = (s: string) => `${s}-${task.id}`;
  return (
    <form onSubmit={submit} noValidate className="rounded-lg bg-black/40 border border-[#ff5500]/30 p-3 space-y-3">
      {advanceMode ? (
        <div className="space-y-1">
          <p className="text-xs text-neutral-400">Advance from customer (only if they give it; the bill isn't made yet)</p>
          {task.advancePaid > 0 && <p className="text-xs text-emerald-400">{inr(task.advancePaid)} advance already recorded</p>}
        </div>
      ) : (
        <p className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-neutral-400">Collect from customer</span>
          <strong className="text-xl text-white font-mono">{inr(due ?? 0)}</strong>
        </p>
      )}
      {!advanceMode && task.insurerShare > 0 && (
        <p className="text-xs text-sky-300">Insurer pays ₹{task.insurerShare.toLocaleString('en-IN')} to the garage. Collect only the amount above.</p>
      )}
      {!advanceMode && pastTotal > 0 && (
        <ul className="text-xs text-red-300 space-y-0.5" aria-label="Old dues included">
          {task.pastDues.map((p) => (
            <li key={p.invoiceId} className="flex justify-between"><span>Old bill {p.invoiceNumber}{p.daysLate > 0 ? ` (${p.daysLate} days late)` : ''}</span><span className="font-mono">{inr(p.remaining)}</span></li>
          ))}
          <li className="flex justify-between text-neutral-400"><span>This bill</span><span className="font-mono">{inr(task.amountDue ?? 0)}</span></li>
        </ul>
      )}

      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">How did the customer pay?</legend>
        {(['Cash', 'UPI'] as const).map((opt) => (
          <button key={opt} type="button" aria-pressed={method === opt} onClick={() => setMethod(opt)}
            className={`py-2.5 rounded-lg text-sm font-semibold ${method === opt ? 'bg-white text-black' : 'bg-white/[0.06] text-white hover:bg-white/10'}`}>
            {opt}
          </button>
        ))}
      </fieldset>

      {method === 'UPI' && (
        <div className="space-y-2">
          <button type="button" onClick={() => setShowQr((v) => !v)} aria-expanded={showQr}
            className="w-full py-2 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white text-xs flex items-center justify-center gap-1.5">
            <QrCode aria-hidden="true" className="w-4 h-4" /> {showQr ? 'Hide' : 'Show'} garage UPI QR to the customer
          </button>
          {showQr && (() => {
            const qrAmount = advanceMode ? Number(amount) || 0 : due ?? 0;
            return <UpiQr value={upiLink(qrAmount, task.invoiceNumber ?? task.bookingId)} label={`UPI QR code to pay ${inr(qrAmount)} to ${BRAND.name}`} />;
          })()}
          <label htmlFor={id('ref')} className="block text-xs text-neutral-400">UPI reference from the customer's phone (optional)</label>
          <input id={id('ref')} value={reference} onChange={(e) => setReference(e.target.value)} inputMode="numeric" autoComplete="off" maxLength={20}
            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 font-mono text-white text-sm focus:outline-none focus:border-[#ff5500]/60" />
        </div>
      )}

      <div>
        <label htmlFor={id('amount')} className="block text-xs text-neutral-400">Amount received (₹)</label>
        <input id={id('amount')} value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} inputMode="numeric"
          aria-invalid={!!error} aria-describedby={error ? id('err') : undefined}
          className="w-full mt-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 font-mono text-white text-sm focus:outline-none focus:border-[#ff5500]/60" />
        {error && <p id={id('err')} role="alert" className="text-xs text-red-400 mt-1">{error}</p>}
      </div>

      <button type="submit" disabled={busy}
        className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 disabled:opacity-60">
        <IndianRupee aria-hidden="true" className="w-4 h-4" /> {busy ? 'Saving...' : advanceMode ? 'Advance collected' : 'Payment collected'}
      </button>
    </form>
  );
};
