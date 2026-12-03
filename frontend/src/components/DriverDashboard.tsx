import React from 'react';
import { CheckCircle2, RefreshCw, Truck } from 'lucide-react';
import { AuthService } from '../services/authService';
import { PortalShell } from './portal/PortalShell';
import type { PortalNavGroup } from './portal/PortalShell';
import { useDriverDashboard } from './driver/useDriverDashboard';
import { DriverTaskCard } from './driver/DriverTaskCard';

const dayLabel = (key: string) => {
  if (key === 'drop') return 'Ready for drop';
  if (key === 'workshop') return 'At the workshop';
  if (key === 'overdue') return 'Overdue pickups';
  if (key === 'today') return 'Today';
  const d = new Date(`${key}T00:00:00`);
  return Number.isNaN(d.getTime()) ? key : d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
};

/** Driver portal: the pickups and drops assigned to this driver, nothing else. */
export const DriverDashboard: React.FC = () => {
  const m = useDriverDashboard();
  const me = AuthService.getCurrentUser();

  const groups: PortalNavGroup[] = [
    {
      label: 'My work',
      items: [
        { id: 'trips', label: 'My trips', icon: Truck, count: m.open.length, alert: m.openByDay.some(([k]) => k === 'overdue'), description: 'Pickups and drops assigned to you.' },
        { id: 'done', label: 'Completed', icon: CheckCircle2, count: m.done.length, description: 'Trips delivered in the last two weeks.' },
      ],
    },
  ];

  const empty = (text: string) => (
    <div className="rounded-xl border border-white/[0.06] bg-[#121214] p-8 text-center text-sm text-neutral-400">{text}</div>
  );

  return (
    <PortalShell
      area="Driver"
      groups={groups}
      activeId={m.activeTab}
      onSelect={(id) => m.setActiveTab(id as 'trips' | 'done')}
      user={{ name: me?.name ?? 'Driver', email: me?.email }}
      onSignOut={() => {
        AuthService.logout();
        m.navigate('/login');
      }}
      actions={
        <button onClick={() => m.reload()} aria-label="Refresh trips" className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white">
          <RefreshCw aria-hidden="true" className="w-4 h-4" />
        </button>
      }
    >
      <div className="max-w-xl mx-auto space-y-6">
        {m.loading && <p role="status" className="text-sm text-neutral-500">Loading your trips...</p>}

        {!m.loading && m.activeTab === 'trips' && (
          m.open.length === 0
            ? empty('No trips right now. New ones show up here automatically.')
            : m.openByDay.map(([day, list]) => (
                <section key={day} aria-labelledby={`day-${day}`} className="space-y-3">
                  <h2 id={`day-${day}`} className={`text-sm font-semibold ${day === 'overdue' ? 'text-red-400' : 'text-neutral-300'}`}>
                    {dayLabel(day)} <span className="text-neutral-500 font-normal">· {list.length}</span>
                  </h2>
                  <ul className="space-y-3">{list.map((t) => <DriverTaskCard key={t.id} task={t} m={m} />)}</ul>
                </section>
              ))
        )}

        {!m.loading && m.activeTab === 'done' && (
          m.done.length === 0
            ? empty('Nothing delivered in the last two weeks.')
            : <ul className="space-y-3">{m.done.map((t) => <DriverTaskCard key={t.id} task={t} m={m} />)}</ul>
        )}
      </div>
    </PortalShell>
  );
};
