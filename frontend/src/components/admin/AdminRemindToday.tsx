import { useEffect, useRef, useState } from 'react';
import { Check, MessageCircle, BellRing } from 'lucide-react';
import { ReminderRow } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { ReminderService, STAGE_LABEL, whatsappLink } from '../../services/reminderService';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Today's WhatsApp reminders: open WhatsApp with the message written, send it, then tick "Sent". */
export const AdminRemindToday = ({ refreshKey }: { refreshKey: unknown }) => {
  const [rows, setRows] = useState<ReminderRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const busyRef = useRef(false);

  const load = () => ReminderService.today().then(setRows).catch((err) => { reportError(err); setRows([]); });
  useEffect(() => { load(); }, [refreshKey]);

  const sent = async (r: ReminderRow) => {
    if (busyRef.current || !r.stage) return;
    busyRef.current = true;
    setBusy(r.customerKey);
    try {
      await ReminderService.markSent(r.customerKey, r.stage);
      setRows((prev) => (prev ?? []).filter((x) => x.customerKey !== r.customerKey));
      showToast(`Reminder to ${r.customerName} marked as sent`);
    } catch (err) {
      reportError(err);
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  if (!rows || rows.length === 0) return null;
  return (
    <section aria-labelledby="remind-today-title" className="rounded-xl border border-[#ff5500]/30 bg-[#ff5500]/[0.05] p-4 space-y-3">
      <h2 id="remind-today-title" className="text-sm font-bold text-white flex items-center gap-2">
        <BellRing aria-hidden="true" className="w-4 h-4 text-[#ff5500]" />Remind today ({rows.length})
      </h2>
      <ul className="divide-y divide-white/5">
        {rows.map((r) => (
          <li key={r.customerKey} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              <strong className="text-white">{r.customerName}</strong>{' '}
              <span className="font-mono text-white">{inr(r.totalDue)}</span>{' '}
              <span className={r.stage === 'final' || r.stage === 'overdue' ? 'text-red-300' : 'text-amber-300'}>
                {r.stage === 'overdue' ? `${r.daysLate} days late` : r.stage ? STAGE_LABEL[r.stage] : ''}
              </span>
              {r.lastReminder && <span className="block text-neutral-500">Last reminded {r.lastReminder.at.slice(0, 10)} by {r.lastReminder.by} ({r.lastReminder.channel})</span>}
            </span>
            <span className="flex gap-2">
              <a href={whatsappLink(r.customerPhone, r.message ?? '')} target="_blank" rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1">
                <MessageCircle aria-hidden="true" className="w-3.5 h-3.5" />WhatsApp
              </a>
              <button type="button" disabled={busy === r.customerKey} onClick={() => sent(r)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white font-bold flex items-center gap-1 disabled:opacity-50">
                <Check aria-hidden="true" className="w-3.5 h-3.5" />Sent
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
