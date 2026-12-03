import { Clock, Gauge, ShieldCheck, Wrench } from 'lucide-react';
import { formatClock, formatDuration, shiftProgress } from '../../services/technicianService';
import { type TechnicianSummaryModel } from './useTechnicianSummary';

const card = 'p-5 rounded-xl bg-[#121214] border border-white/[0.06] space-y-1';

const statusText = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

const minutesSince = (iso: string | null, now: Date) => (iso ? Math.max(0, (now.getTime() - new Date(iso).getTime()) / 60000) : null);

/** The technician's bay right now, today's shift and their quality record, all from the backend. */
export const TechnicianBayTab = ({ s, onOpenJob }: { s: TechnicianSummaryModel; onOpenJob: (jobCardId: string) => void }) => {
  if (!s.summary || !s.now) {
    return <p role="status" className="text-sm text-neutral-500">{s.error ? 'Could not load your bay status.' : 'Loading your bay status...'}</p>;
  }
  const { current, shift, performance } = s.summary;
  const progress = shiftProgress(shift.start, shift.end, s.now);
  const main = current[0];

  return (
    <div className="space-y-6">
      <section aria-label="Bay status" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className={card}>
          <span className="text-xs text-neutral-500 flex items-center gap-1.5"><Gauge aria-hidden="true" className="w-3.5 h-3.5" />Current bay</span>
          {main ? (
            <>
              <p className="text-xl font-semibold text-white font-tech">{main.bay || 'No bay set'}{main.bayType ? ` · ${main.bayType}` : ''}</p>
              <p className="text-xs text-neutral-400">{main.vehicle} · {statusText(main.status)}</p>
            </>
          ) : (
            <>
              <p className="text-xl font-semibold text-white font-tech">Free</p>
              <p className="text-xs text-neutral-400">No car assigned to you right now.</p>
            </>
          )}
        </div>

        <div className={card}>
          <span className="text-xs text-neutral-500 flex items-center gap-1.5"><Clock aria-hidden="true" className="w-3.5 h-3.5" />Shift today</span>
          <p className="text-xl font-semibold text-white font-tech">
            {progress.state === 'before' && `Starts in ${formatDuration(progress.minutes)}`}
            {progress.state === 'during' && `${formatDuration(progress.minutes)} in`}
            {progress.state === 'after' && 'Shift over'}
          </p>
          <p className="text-xs text-neutral-400">Scheduled {formatClock(shift.start)} - {formatClock(shift.end)}</p>
          <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden mt-2" role="progressbar" aria-label="Shift progress"
            aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-[#ff5500]" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>

        <div className={card}>
          <span className="text-xs text-neutral-500 flex items-center gap-1.5"><ShieldCheck aria-hidden="true" className="w-3.5 h-3.5" />Quality pass rate</span>
          <p className="text-xl font-semibold text-[#ff5500] font-tech">{performance.qcPassRate === null ? '-' : `${performance.qcPassRate}%`}</p>
          <p className="text-xs text-neutral-400">
            {performance.qcChecks === 0 ? 'No quality checks yet' : `${performance.qcChecks} checks · ${performance.reworks} sent back for rework`}
          </p>
        </div>
      </section>

      <section aria-labelledby="bay-cars" className="space-y-3">
        <h2 id="bay-cars" className="text-sm font-semibold text-neutral-300">Cars with you <span className="text-neutral-500 font-normal">· {current.length}</span></h2>
        {current.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-neutral-400">Nothing in your bay. New jobs show up in your job queue.</p>
        ) : (
          <ul className="space-y-2">
            {current.map((j) => {
              const mins = minutesSince(j.checkedInAt, s.now!);
              return (
                <li key={j.jobCardId}>
                  <button type="button" onClick={() => onOpenJob(j.jobCardId)}
                    className="w-full text-left p-4 rounded-xl bg-[#121214] border border-white/[0.06] hover:border-[#ff5500]/40 flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-white truncate">{j.vehicle} <span className="text-neutral-500 font-normal">{j.regNumber}</span></span>
                      <span className="block text-xs text-neutral-400">{j.jobCardNumber} · {j.bay || 'No bay'} · {statusText(j.status)}</span>
                    </span>
                    <span className="shrink-0 text-xs text-neutral-400 flex items-center gap-1.5">
                      <Wrench aria-hidden="true" className="w-3.5 h-3.5" />{mins === null ? '-' : formatDuration(mins)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
