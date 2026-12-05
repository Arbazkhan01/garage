import { useEffect, useState } from 'react';
import { MessageCircle, Phone, Wallet } from 'lucide-react';
import { DueCustomer, Invoice } from '../../types';
import { DueService } from '../../services/dueService';
import { reportError } from '../../services/apiClient';
import { AdminRecordPaymentModal } from './AdminRecordPaymentModal';
import { AdminWaiveModal } from './AdminWaiveModal';
import { AdminRemindToday } from './AdminRemindToday';
import { AdminCallList } from './AdminCallList';
import { AdminInsuranceReceivables } from './AdminInsuranceReceivables';
import { type AdminDashboardModel } from './useAdminDashboard';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const digits = (p: string) => p.replace(/\D/g, '').slice(-10);

/** Dues list: who still owes money on approved credit, oldest promise first. */
export const AdminDuesTab = ({ m }: { m: AdminDashboardModel }) => {
  const { allowed, invoices } = m;
  const [rows, setRows] = useState<DueCustomer[] | null>(null);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [waiving, setWaiving] = useState<string | null>(null);

  const load = () => DueService.customers().then(setRows).catch((err) => { reportError(err); setRows([]); });
  useEffect(() => { load(); }, [invoices]);

  const total = (rows ?? []).reduce((s, r) => s + r.totalDue, 0);
  const overdue = (rows ?? []).filter((r) => r.overdue);
  const overdueTotal = overdue.reduce((s, r) => s + r.totalDue, 0);
  const waivedTotal = invoices.reduce((s, i) => s + (i.waivedAmount ?? 0), 0);

  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-5">
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        <div className="rounded-lg bg-black/40 p-3"><dt className="text-xs text-neutral-500">Total owed</dt><dd className="text-white font-mono text-lg font-bold">{inr(total)}</dd></div>
        <div className="rounded-lg bg-black/40 p-3"><dt className="text-xs text-neutral-500">Customers</dt><dd className="text-white font-mono text-lg font-bold">{rows?.length ?? 0}</dd></div>
        <div className="rounded-lg bg-red-500/10 p-3"><dt className="text-xs text-red-300">Past promise date</dt><dd className="text-red-300 font-mono text-lg font-bold">{inr(overdueTotal)}</dd></div>
        <div className="rounded-lg bg-black/40 p-3"><dt className="text-xs text-neutral-500">Waived (all bills)</dt><dd className="text-sky-300 font-mono text-lg font-bold">{inr(waivedTotal)}</dd></div>
      </dl>

      {allowed.invoices && <AdminRemindToday refreshKey={rows} />}
      {allowed.invoices && <AdminCallList refreshKey={rows} />}
      <AdminInsuranceReceivables canRecord={allowed.invoices} isOwner={allowed.credit} refreshKey={rows} />

      {rows === null && <p role="status" className="text-sm text-neutral-400">Loading…</p>}
      {rows?.length === 0 && (
        <div className="text-center py-10 space-y-2">
          <Wallet aria-hidden="true" className="w-8 h-8 text-neutral-600 mx-auto" />
          <p className="text-neutral-400 text-sm">Nobody owes money right now.</p>
        </div>
      )}

      <ul className="space-y-3">
        {rows?.map((c) => (
          <li key={c.customerKey} className={`rounded-xl border p-4 space-y-3 ${c.overdue ? 'border-red-500/40 bg-red-500/[0.05]' : 'border-white/10 bg-black/30'}`}>
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <strong className="text-white">{c.customerName}</strong>
                <p className="text-xs text-neutral-400 font-mono">{c.customerPhone}</p>
              </div>
              <div className="text-right">
                <p className={`font-mono font-bold text-lg ${c.overdue ? 'text-red-300' : 'text-white'}`}>{inr(c.totalDue)}</p>
                <p className={`text-xs ${c.overdue ? 'text-red-300' : 'text-neutral-400'}`}>{c.overdue ? 'Overdue since' : 'Promised by'} {c.oldestPromiseDate}</p>
              </div>
            </div>
            {c.customerPhone && (
              <div className="flex gap-2">
                <a href={`tel:+91${digits(c.customerPhone)}`} className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white text-xs flex items-center gap-1"><Phone aria-hidden="true" className="w-3.5 h-3.5" />Call</a>
                <a href={`https://wa.me/91${digits(c.customerPhone)}?text=${encodeURIComponent(`Hello ${c.customerName}, ${inr(c.totalDue)} is still due at our garage. Please pay when you can.`)}`}
                  target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white text-xs flex items-center gap-1"><MessageCircle aria-hidden="true" className="w-3.5 h-3.5" />WhatsApp</a>
              </div>
            )}
            <table className="w-full text-xs">
              <caption className="sr-only">Bills with money owed for {c.customerName}</caption>
              <thead><tr className="text-neutral-500 text-left"><th className="py-1 pr-3 font-normal">Bill</th><th className="pr-3 font-normal">Car</th><th className="pr-4 font-normal text-right">Owed</th><th className="pr-3 font-normal">Why</th><th /></tr></thead>
              <tbody className="divide-y divide-white/5">
                {c.invoices.map((i) => {
                  const inv = invoices.find((x) => x.id === i.invoiceId);
                  return (
                    <tr key={i.invoiceId}>
                      <td className="py-2 pr-3 font-mono text-white">{i.invoiceNumber}</td>
                      <td className="pr-3 text-neutral-300">{i.vehicle}</td>
                      <td className="pr-4 text-right font-mono text-white">{inr(i.remaining)}</td>
                      <td className="pr-3 text-neutral-400 max-w-[14rem] truncate" title={`${i.reason} (approved by ${i.approvedBy ?? 'owner'})`}>
                        {i.reason}
                        {i.lastReminder && <span className="block text-[10px] text-neutral-500">Last reminded {i.lastReminder.at.slice(0, 10)} by {i.lastReminder.by} ({i.lastReminder.channel})</span>}
                      </td>
                      <td className="text-right whitespace-nowrap space-x-1">
                        {allowed.credit && (
                          <button type="button" onClick={() => setWaiving(i.invoiceId)} className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white font-bold">Waive</button>
                        )}
                        {allowed.invoices && inv && (
                          <button type="button" onClick={() => setPaying(inv)} className="px-2.5 py-1 rounded-lg bg-[#ff5500]/15 hover:bg-[#ff5500]/25 text-[#ff5500] font-bold">Record payment</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </li>
        ))}
      </ul>
      {paying && <AdminRecordPaymentModal invoice={paying} onClose={() => { setPaying(null); load(); }} />}
      {waiving && <AdminWaiveModal invoiceId={waiving} onClose={() => { setWaiving(null); load(); }} />}
    </div>
  );
};
