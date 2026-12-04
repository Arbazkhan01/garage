import { useEffect, useState, type FormEvent } from 'react';
import { Clock, Phone, ShieldCheck } from 'lucide-react';
import { DriverTask } from '../../types';
import { dayFromToday } from '../../services/dueService';
import { type DriverModel } from './useDriverDashboard';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
/** After this long without a decision the driver sees the owner's number to call. */
const CALL_AFTER_MS = 10 * 60_000;

/**
 * At the door with money still owed: the car may only be left with the owner's credit approval.
 * The driver asks here and waits; after 10 minutes the owner's number appears.
 */
export const DriverCreditRequest = ({ task, m }: { task: DriverTask; m: DriverModel }) => {
  const [reason, setReason] = useState('');
  const [promiseDate, setPromiseDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const approval = task.dueApproval;
  const status = approval?.status;
  const busy = m.busyId === task.id;

  useEffect(() => setPromiseDate(dayFromToday(7)), []);
  useEffect(() => {
    if (status !== 'pending') return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, [status]);

  const owed = task.totalOwed ?? task.uncovered;
  if (task.status !== 'READY_FOR_DROP' || owed === null || owed <= 0) return null;

  if (status === 'approved') {
    return (
      <p role="status" className="text-xs text-emerald-400 rounded-lg bg-emerald-500/10 border border-emerald-500/25 p-3 flex gap-2">
        <ShieldCheck aria-hidden="true" className="w-4 h-4 shrink-0" />
        Owner approved credit: {inr(owed)} to be paid by {approval!.promiseDate}. You can hand over the car.
      </p>
    );
  }

  if (status === 'pending') {
    const waited = now - new Date(approval!.requestedAt).getTime();
    return (
      <div role="status" className="text-xs rounded-lg bg-amber-500/10 border border-amber-500/25 p-3 space-y-2">
        <p className="text-amber-300 flex items-center gap-2"><Clock aria-hidden="true" className="w-4 h-4 shrink-0" />Waiting for the owner's approval… don't leave the car yet.</p>
        {now > 0 && waited >= CALL_AFTER_MS && task.ownerPhone && (
          <a href={`tel:${task.ownerPhone.replace(/\s+/g, '')}`}
            className="w-full py-2.5 rounded-lg bg-white text-black font-bold flex items-center justify-center gap-2">
            <Phone aria-hidden="true" className="w-4 h-4" /> Call the owner · {task.ownerPhone}
          </a>
        )}
      </div>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return setError('Write why the customer cannot pay it all now.');
    if (!promiseDate) return setError('Pick the date they promised to pay by.');
    setError(null);
    m.requestCredit(task, reason.trim(), promiseDate);
  };

  const id = (s: string) => `${s}-${task.id}`;
  return (
    <form onSubmit={submit} noValidate className="rounded-lg bg-black/40 border border-amber-500/30 p-3 space-y-2">
      {status === 'rejected' && (
        <p role="alert" className="text-xs text-red-400">
          Owner said no{approval?.decisionNote ? `: ${approval.decisionNote}` : ''}. Bring the car back or collect the full amount.
        </p>
      )}
      <p className="text-xs text-amber-300 font-semibold">{inr(owed)} still owed{task.pastDues?.length ? ' (including old bills)' : ''}. The car can only be left with the owner's credit approval.</p>
      <label htmlFor={id('reason')} className="block text-xs text-neutral-400">Why can't they pay it all now?</label>
      <input id={id('reason')} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Will pay on salary day"
        className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#ff5500]/60" />
      <label htmlFor={id('promise')} className="block text-xs text-neutral-400">Promised to pay by</label>
      <input id={id('promise')} type="date" value={promiseDate} onChange={(e) => setPromiseDate(e.target.value)}
        className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#ff5500]/60" />
      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold disabled:opacity-60">
        {busy ? 'Sending...' : status === 'rejected' ? 'Ask the owner again' : 'Ask owner for credit'}
      </button>
    </form>
  );
};
