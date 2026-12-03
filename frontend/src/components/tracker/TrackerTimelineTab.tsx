import { Check } from 'lucide-react';
import { LIFECYCLE_STAGES } from '../../services/serviceStateMachine';
import { type ServiceTrackerModel } from './useServiceTracker';

const STAGES = LIFECYCLE_STAGES.filter((s) => s.status !== 'CANCELLED');

/** Every service stage, with finished, current and upcoming steps. */
export const TrackerTimelineTab = ({ m }: { m: ServiceTrackerModel }) => {
  const { normalizedStatus } = m;
  const current = Math.max(0, STAGES.findIndex((s) => s.status === normalizedStatus));
  const allDone = normalizedStatus === 'COMPLETED';

  return (
    <section aria-labelledby="timeline-title" className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6">
      <h2 id="timeline-title" className="sr-only">
        Service progress
      </h2>
      <ol className="relative">
        {STAGES.map((stage, idx) => {
          const isPast = idx < current || allDone;
          const isCurrent = idx === current && !allDone;
          const last = idx === STAGES.length - 1;
          return (
            <li key={stage.status} className="relative flex gap-4 pb-5 last:pb-0" aria-current={isCurrent ? 'step' : undefined}>
              {!last && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[13px] top-7 bottom-0 w-px ${isPast ? 'bg-emerald-500/50' : 'bg-white/10'}`}
                />
              )}
              <span
                aria-hidden="true"
                className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[11px] font-semibold tabular-nums ${
                  isPast
                    ? 'bg-emerald-500 text-black'
                    : isCurrent
                    ? 'bg-[#ff5500] text-white ring-4 ring-[#ff5500]/20'
                    : 'bg-[#1a1a1c] text-neutral-500 border border-white/10'
                }`}
              >
                {isPast ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
              </span>
              <div className={`flex-1 min-w-0 pt-0.5 ${!isPast && !isCurrent ? 'opacity-60' : ''}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className={`text-sm ${isCurrent ? 'text-white font-semibold' : 'text-neutral-200 font-medium'}`}>{stage.label}</h3>
                  {isCurrent && <span className="px-2 py-0.5 rounded-md bg-[#ff5500]/15 text-[#ff6a1a] text-[11px] font-medium">Now</span>}
                  {isPast && <span className="sr-only">(done)</span>}
                </div>
                <p className="text-xs text-neutral-400 mt-0.5">{stage.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
