import { useEffect, useState } from 'react';
import { Car, Clock, MapPin, Navigation, Phone, Wrench } from 'lucide-react';
import { DriverTask } from '../../types';
import { currentStop, mapsUrl, STATUS_TEXT, STEP_ACTION } from '../../services/driverService';
import { type DriverModel } from './useDriverDashboard';
import { DriverCollectPayment } from './DriverCollectPayment';
import { DriverCreditRequest } from './DriverCreditRequest';

const CONFIRM_MS = 4000;

const shortDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

/** One trip, built for a phone: call and maps in one tap, one big button for the next step (tap twice to confirm). */
export const DriverTaskCard = ({ task, m }: { task: DriverTask; m: DriverModel }) => {
  const [armed, setArmed] = useState(false);
  const [note, setNote] = useState('');
  const stop = currentStop(task);
  const next = task.nextStatus;
  const busy = m.busyId === task.id;
  const delivered = task.status === 'DELIVERED';
  // The car can be left only when the bill is covered (paid, or money in the driver's hand) or the owner approved credit.
  const owed = task.totalOwed ?? task.uncovered;
  const covered = owed !== null && (owed <= 0 || task.dueApproval?.status === 'approved');
  const blocked = next === 'DELIVERED' && !covered;

  // The step can't be undone, so the first tap only arms the button for a few seconds.
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), CONFIRM_MS);
    return () => window.clearTimeout(t);
  }, [armed]);

  const press = () => {
    if (!next) return;
    if (!armed) return setArmed(true);
    setArmed(false);
    m.advance(task, next, next === 'DELIVERED' ? note : undefined);
  };

  return (
    <li className={`rounded-xl border bg-[#121214] p-4 space-y-4 ${delivered ? 'border-white/[0.04] opacity-70' : 'border-white/[0.08]'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-white truncate">{task.customerName}</h3>
          <p className="text-sm text-neutral-400 flex items-center gap-1.5"><Car aria-hidden="true" className="w-4 h-4 shrink-0" /><span className="truncate">{task.vehicleInfo}</span></p>
        </div>
        <span className="shrink-0 text-right">
          <span className="text-sm text-white font-tech flex items-center gap-1.5"><Clock aria-hidden="true" className="w-4 h-4 text-[#ff5500]" />{task.time}</span>
          {task.date !== m.today && <span className="block text-[11px] text-neutral-500">{shortDate(task.date)}</span>}
        </span>
      </div>

      <p className={`text-xs font-semibold ${delivered ? 'text-emerald-400' : task.waitingFor ? 'text-amber-300' : 'text-[#ff7a33]'}`}>{STATUS_TEXT[task.status]}</p>

      {!delivered && (
        <div className="rounded-lg bg-black/40 border border-white/[0.06] p-3 space-y-1">
          <span className="text-[11px] uppercase tracking-wider text-neutral-500">{stop.label}</span>
          <p className="text-sm text-white flex gap-2"><MapPin aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-[#ff5500]" />{stop.address}</p>
        </div>
      )}
      {task.notes && <p className="text-xs text-neutral-400">Note: {task.notes}</p>}

      {!delivered && (
        <div className="grid grid-cols-2 gap-2">
          <a href={`tel:${task.customerPhone.replace(/\s+/g, '')}`} className="py-3 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white text-sm font-semibold flex items-center justify-center gap-2">
            <Phone aria-hidden="true" className="w-4 h-4" /> Call
          </a>
          <a href={mapsUrl(stop.address)} target="_blank" rel="noopener noreferrer" className="py-3 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white text-sm font-semibold flex items-center justify-center gap-2">
            <Navigation aria-hidden="true" className="w-4 h-4" /> Maps
          </a>
        </div>
      )}

      <DriverCollectPayment task={task} m={m} />
      <DriverCreditRequest task={task} m={m} />

      {next === 'DELIVERED' && (
        <div>
          <label htmlFor={`note-${task.id}`} className="block text-xs text-neutral-400">Note for the workshop (optional)</label>
          <input id={`note-${task.id}`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Keys handed to security"
            className="w-full mt-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#ff5500]/60" />
        </div>
      )}

      {next ? (
        <button type="button" onClick={press} disabled={busy || blocked} aria-live="polite"
          className={`w-full py-4 rounded-xl text-base font-bold transition-colors disabled:opacity-60 ${armed ? 'bg-emerald-500 text-black' : 'bg-[#ff5500] hover:bg-[#ff6a1a] text-white'}`}>
          {busy ? 'Saving...' : blocked ? (task.uncovered === null ? 'No bill yet: call the workshop' : 'Collect payment or get credit approval first') : armed ? 'Tap again to confirm' : STEP_ACTION[next]}
        </button>
      ) : task.waitingFor === 'workshop' ? (
        <p className="text-xs text-neutral-400 flex items-center gap-2"><Wrench aria-hidden="true" className="w-4 h-4" />The workshop will mark the car ready; it will show up here for the drop.</p>
      ) : null}
    </li>
  );
};
