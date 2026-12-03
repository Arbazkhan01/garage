import { type TechnicianSummaryModel } from './useTechnicianSummary';

const Stat = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="p-4 rounded-xl bg-[#121214] border border-white/[0.06]">
    <span className="text-xs text-neutral-500">{label}</span>
    <p className="text-2xl font-semibold text-white font-tech tabular-nums">{value}</p>
    {hint && <p className="text-[11px] text-neutral-500">{hint}</p>}
  </div>
);

const dateText = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '-';

/** The technician's own numbers: jobs finished, speed, quality and their latest finished jobs. */
export const TechnicianPerformanceTab = ({ s }: { s: TechnicianSummaryModel }) => {
  if (!s.summary) {
    return <p role="status" className="text-sm text-neutral-500">{s.error ? 'Could not load your performance.' : 'Loading your performance...'}</p>;
  }
  const p = s.summary.performance;
  const recent = s.summary.recent;

  return (
    <div className="space-y-6">
      <section aria-label="Jobs finished" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="This week" value={String(p.thisWeek)} hint="Jobs finished since Monday" />
        <Stat label="This month" value={String(p.thisMonth)} />
        <Stat label="All time" value={String(p.allTime)} />
        <Stat label="Rating" value={p.rating ? `★ ${p.rating}` : '-'} hint="From customer reviews" />
        <Stat label="Average time per job" value={p.avgHours === null ? '-' : `${p.avgHours} hrs`} hint="Check-in to work finished" />
        <Stat label="Quality pass rate" value={p.qcPassRate === null ? '-' : `${p.qcPassRate}%`} hint={`${p.qcChecks} quality checks`} />
        <Stat label="Sent back for rework" value={String(p.reworks)} hint="Failed quality checks" />
      </section>

      <section aria-labelledby="recent-jobs" className="space-y-3">
        <h2 id="recent-jobs" className="text-sm font-semibold text-neutral-300">Recently finished</h2>
        {recent.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-neutral-400">No finished jobs yet. They show up here once a job passes its quality check.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
            <table className="w-full text-sm">
              <thead className="bg-white/[0.03] text-xs text-neutral-500 text-left">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">Car</th>
                  <th scope="col" className="px-4 py-2 font-medium">Finished</th>
                  <th scope="col" className="px-4 py-2 font-medium">Time taken</th>
                  <th scope="col" className="px-4 py-2 font-medium">Quality check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {recent.map((j) => (
                  <tr key={j.jobCardId}>
                    <td className="px-4 py-3">
                      <span className="block text-white">{j.vehicle}</span>
                      <span className="block text-xs text-neutral-500">{j.jobCardNumber}{j.service ? ` · ${j.service}` : ''}</span>
                    </td>
                    <td className="px-4 py-3 text-neutral-300 whitespace-nowrap">{dateText(j.finishedAt)}</td>
                    <td className="px-4 py-3 text-neutral-300 tabular-nums">{j.hours === null ? '-' : `${j.hours} hrs`}</td>
                    <td className="px-4 py-3">
                      {j.qc === null ? <span className="text-neutral-500">Not checked</span> : (
                        <span className={j.qc === 'PASS' ? 'text-emerald-400' : 'text-red-400'}>
                          {j.qc === 'PASS' ? 'Passed' : 'Failed'}{j.reworks > 0 && j.qc === 'PASS' ? ` after ${j.reworks} rework${j.reworks === 1 ? '' : 's'}` : ''}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
