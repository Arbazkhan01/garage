import { useEffect, useState } from 'react';
import { Phone, PhoneCall } from 'lucide-react';
import { ReminderRow } from '../../types';
import { reportError } from '../../services/apiClient';
import { ReminderService } from '../../services/reminderService';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Customers who got the final reminder twice and still owe money: call them yourself. */
export const AdminCallList = ({ refreshKey }: { refreshKey: unknown }) => {
  const [rows, setRows] = useState<ReminderRow[]>([]);

  useEffect(() => {
    ReminderService.callList().then(setRows).catch(reportError);
  }, [refreshKey]);

  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="call-list-title" className="rounded-xl border border-red-500/30 bg-red-500/[0.05] p-4 space-y-3">
      <h2 id="call-list-title" className="text-sm font-bold text-red-300 flex items-center gap-2">
        <PhoneCall aria-hidden="true" className="w-4 h-4" />Call personally ({rows.length})
      </h2>
      <ul className="divide-y divide-white/5">
        {rows.map((r) => (
          <li key={r.customerKey} className="py-2 flex items-center justify-between gap-2 text-xs">
            <span>
              <strong className="text-white">{r.customerName}</strong>{' '}
              <span className="font-mono text-white">{inr(r.totalDue)}</span>{' '}
              <span className="text-red-300">{r.daysLate} days late</span>
              <span className="block text-neutral-500 font-mono">{r.customerPhone}</span>
            </span>
            <a href={`tel:+91${r.customerPhone.replace(/\D/g, '').slice(-10)}`}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white font-bold flex items-center gap-1">
              <Phone aria-hidden="true" className="w-3.5 h-3.5" />Call
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
};
