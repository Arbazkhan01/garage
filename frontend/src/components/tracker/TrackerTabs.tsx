import React, { useRef } from 'react';
import { Activity, FileCheck, FileText, Layers } from 'lucide-react';
import { type ServiceTrackerModel } from './useServiceTracker';

type TabId = 'timeline' | 'inspection' | 'quotation' | 'invoice';

/** Tab list for the tracker (WAI-ARIA tabs: arrow keys move between tabs). */
export const TrackerTabs = ({ m }: { m: ServiceTrackerModel }) => {
  const { activeTab, setActiveTab, quotation, invoice, invoicePaid } = m;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const tabs: { id: TabId; label: string; icon: typeof Layers; badge?: React.ReactNode }[] = [
    { id: 'timeline', label: 'Progress', icon: Layers },
    { id: 'inspection', label: 'Inspection', icon: Activity },
    {
      id: 'quotation',
      label: 'Quote',
      icon: FileCheck,
      badge: quotation?.status === 'pending' && <span className="px-1.5 rounded bg-amber-500/15 text-amber-400 text-[11px]">to approve</span>,
    },
    {
      id: 'invoice',
      label: 'Invoice',
      icon: FileText,
      badge: invoice && !invoicePaid && <span className="px-1.5 rounded bg-amber-500/15 text-amber-400 text-[11px]">due</span>,
    },
  ];

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + tabs.length) % tabs.length;
    setActiveTab(tabs[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label="Booking details" className="flex gap-1 p-1 rounded-xl bg-[#121214] border border-white/[0.06] overflow-x-auto">
      {tabs.map((tab, i) => {
        const Icon = tab.icon;
        const selected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`tracker-tab-${tab.id}`}
            role="tab"
            aria-selected={selected}
            aria-controls="tracker-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`flex-1 min-w-max flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
              selected ? 'bg-white/[0.08] text-white font-medium' : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <Icon aria-hidden="true" className={`w-4 h-4 ${selected ? 'text-[#ff5500]' : 'text-neutral-500'}`} />
            {tab.label}
            {tab.badge}
          </button>
        );
      })}
    </div>
  );
};
