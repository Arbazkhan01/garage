import { useEffect, useState } from 'react';
import { TechnicianPerformance } from '../../types';
import { reportError } from '../../services/apiClient';
import { TechnicianService } from '../../services/technicianService';
import { AdminTechnicianShift } from './AdminTechnicianShift';
import { type AdminDashboardModel } from './useAdminDashboard';

const STATUS_STYLE: Record<string, string> = {
  available: 'bg-emerald-500/20 text-emerald-400',
  busy: 'bg-amber-500/20 text-amber-400',
  off_duty: 'bg-white/10 text-neutral-400',
};

const Figure = ({ label, value }: { label: string; value: string }) => (
  <div>
    <span className="block text-[11px] font-tech text-neutral-500">{label}</span>
    <strong className="text-white tabular-nums">{value}</strong>
  </div>
);

export const AdminTechniciansTab = ({ m }: { m: AdminDashboardModel }) => {
  const { technicians } = m;
  const [stats, setStats] = useState<Record<string, TechnicianPerformance>>({});

  // Numbers come from job cards and quality checks; reload when the roster changes (e.g. after a check-in).
  useEffect(() => {
    let live = true;
    TechnicianService.performanceAll()
      .then((rows) => live && setStats(Object.fromEntries(rows.map((r) => [r.technicianId!, r]))))
      .catch(reportError);
    return () => { live = false; };
  }, [technicians]);

  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <h2 className="sr-only">Technicians</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {technicians.map((t) => {
          const p = stats[t.id];
          return (
            <div key={t.id} className="p-4 sm:p-5 rounded-lg bg-black/30 border border-white/[0.06] space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-4">
                  {t.avatar ? (
                    <img src={t.avatar} alt="" className="w-14 h-14 rounded-xl object-cover border-2 border-white/10 shadow" />
                  ) : (
                    <span aria-hidden="true" className="w-14 h-14 rounded-xl bg-white/[0.06] border-2 border-white/10 flex items-center justify-center text-lg font-semibold text-white">
                      {t.name.charAt(0)}
                    </span>
                  )}
                  <div>
                    <h3 className="font-semibold text-base text-white">{t.name}</h3>
                    <span className="text-xs font-tech text-[#ff5500] block">{t.role}</span>
                    <span className="text-xs text-amber-400 font-tech">★ {t.rating} Rating</span>
                  </div>
                </div>

                {t.specialization && (
                  <p className="text-xs text-neutral-300 bg-white/5 p-2.5 rounded-lg border border-white/5">{t.specialization}</p>
                )}

                <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-white/5">
                  <Figure label="Open jobs" value={String(t.activeJobs)} />
                  <Figure label="This week" value={p ? String(p.thisWeek) : '-'} />
                  <Figure label="This month" value={p ? String(p.thisMonth) : '-'} />
                  <Figure label="All time" value={p ? String(p.allTime) : String(t.completedJobs)} />
                  <Figure label="Avg per job" value={p?.avgHours != null ? `${p.avgHours} hrs` : '-'} />
                  <Figure label="QC pass" value={p?.qcPassRate != null ? `${p.qcPassRate}%` : '-'} />
                </div>
                {p && p.reworks > 0 && <p className="text-[11px] text-amber-300">{p.reworks} job{p.reworks === 1 ? '' : 's'} sent back after a failed quality check</p>}

                <div className="pt-2 border-t border-white/5">
                  <AdminTechnicianShift key={`${t.id}-${t.shiftStart}-${t.shiftEnd}`} tech={t} canEdit={m.allowed.workshop} />
                </div>
              </div>

              <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs">
                <span className="text-neutral-400 font-mono">{t.phone}</span>
                <span className={`px-2 py-0.5 rounded text-[11px] font-tech ${STATUS_STYLE[t.status] ?? STATUS_STYLE.available}`}>
                  {t.status.replace('_', ' ').toUpperCase()}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
