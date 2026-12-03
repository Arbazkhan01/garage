import React, { useState } from 'react';
import { Phone, MessageSquare, Mail } from 'lucide-react';
import type { ContactMessageStatus } from '../../types';
import { type AdminDashboardModel } from './useAdminDashboard';

const STATUS_LABEL: Record<ContactMessageStatus, string> = { new: 'New', contacted: 'Called back', closed: 'Closed' };
const STATUS_STYLE: Record<ContactMessageStatus, string> = {
  new: 'bg-[#ff5500]/15 text-[#ff7a33] border-[#ff5500]/30',
  contacted: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  closed: 'bg-white/5 text-neutral-400 border-white/10',
};
const FILTERS: ('all' | ContactMessageStatus)[] = ['all', 'new', 'contacted', 'closed'];

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Messages from the website contact form (/contact), newest first. */
export const AdminEnquiriesTab = ({ m }: { m: AdminDashboardModel }) => {
  const { contactMessages, handleSetEnquiryStatus } = m;
  const [filter, setFilter] = useState<'all' | ContactMessageStatus>('all');
  const shown = filter === 'all' ? contactMessages : contactMessages.filter((c) => c.status === filter);

  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-5">
      <h2 className="sr-only">Website enquiries</h2>

      <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => {
          const n = f === 'all' ? contactMessages.length : contactMessages.filter((c) => c.status === f).length;
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`px-3.5 py-1.5 rounded-full text-xs transition-colors ${
                filter === f ? 'bg-white text-black font-semibold' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {f === 'all' ? 'All' : STATUS_LABEL[f]} ({n})
            </button>
          );
        })}
      </div>

      {shown.length === 0 && (
        <p className="py-12 text-center text-sm text-neutral-500">
          {contactMessages.length === 0 ? 'No messages from the website yet.' : 'No messages with this status.'}
        </p>
      )}

      <ul className="space-y-3">
        {shown.map((c) => {
          const phoneDigits = c.phone.replace(/\D/g, '');
          const waNumber = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;
          return (
            <li key={c.id} className="p-4 sm:p-5 rounded-lg bg-black/30 border border-white/[0.06] space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="text-white text-sm">{c.name}</strong>
                <span className={`px-2 py-0.5 rounded-full border text-[11px] ${STATUS_STYLE[c.status]}`}>{STATUS_LABEL[c.status]}</span>
                {c.userId && <span className="text-[11px] text-neutral-500">registered customer</span>}
                <span className="text-[11px] text-neutral-500 ml-auto">{when(c.createdAt)}</span>
              </div>

              <p className="text-sm text-neutral-300 whitespace-pre-line break-words">{c.message}</p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-xs text-white font-mono">
                  <Phone aria-hidden="true" className="w-3.5 h-3.5 text-[#ff5500]" /> {c.phone}
                </a>
                <a href={`https://wa.me/${waNumber}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-xs text-white">
                  <MessageSquare aria-hidden="true" className="w-3.5 h-3.5 text-emerald-400" /> WhatsApp
                </a>
                {c.email && (
                  <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-xs text-white">
                    <Mail aria-hidden="true" className="w-3.5 h-3.5 text-neutral-400" /> {c.email}
                  </a>
                )}

                <label htmlFor={`enquiry-status-${c.id}`} className="sr-only">Status for {c.name}</label>
                <select
                  id={`enquiry-status-${c.id}`}
                  value={c.status}
                  onChange={(e) => handleSetEnquiryStatus(c.id, e.target.value as ContactMessageStatus)}
                  className="ml-auto bg-[#141416] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white"
                >
                  {(Object.keys(STATUS_LABEL) as ContactMessageStatus[]).map((s) => (
                    <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                  ))}
                </select>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
