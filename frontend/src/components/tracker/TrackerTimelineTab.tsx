import { CheckCircle2, Wrench, Layers } from 'lucide-react';
import { LIFECYCLE_STAGES } from '../../services/serviceStateMachine';
import { type ServiceTrackerModel } from './useServiceTracker';

export const TrackerTimelineTab = ({ m }: { m: ServiceTrackerModel }) => {
  const { currentStageIndex } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#ff5500]" />
            Interactive Service Progression
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            Real-time workflow synchronized across Customer, Service Advisor, and Master Technician terminals.
          </p>
        </div>
        <div className="text-right">
          <span className="text-[11px] font-tech text-neutral-400 block">Overall Progress</span>
          <span className="text-lg font-mono font-bold text-emerald-400">
            {Math.round(((currentStageIndex + 1) / (LIFECYCLE_STAGES.length - 1)) * 100)}% Completed
          </span>
        </div>
      </div>

      {/* 11 Step Vertical / Responsive Timeline */}
      <div className="space-y-6 relative before:absolute before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-white/10">
        {LIFECYCLE_STAGES.filter((s) => s.status !== 'CANCELLED').map((stage, idx) => {
          const isPast = idx < currentStageIndex;
          const isCurrent = idx === currentStageIndex;

          return (
            <div key={stage.status} className="flex items-start gap-4 relative">
              {/* Step Node */}
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 transition-all ${
                  isPast
                    ? 'bg-emerald-500 text-black'
                    : isCurrent
                    ? 'bg-[#ff5500] text-white ring-4 ring-[#ff5500]/30 animate-pulse'
                    : 'bg-[#1e1e1e] text-neutral-500 border border-white/10'
                }`}
              >
                {isPast ? (
                  <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                ) : isCurrent ? (
                  <Wrench className="w-4 h-4" />
                ) : (
                  <span className="text-xs font-tech font-bold">{idx + 1}</span>
                )}
              </div>

              {/* Step Details Card */}
              <div
                className={`flex-1 p-4 rounded-xl border transition-all ${
                  isCurrent
                    ? 'bg-[#ff5500]/10 border-[#ff5500]/50'
                    : isPast
                    ? 'bg-white/5 border-white/5 opacity-85'
                    : 'bg-black/20 border-white/5 opacity-50'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-tech font-bold text-neutral-400">
                      Step {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h4 className="font-bold text-base text-white">{stage.label}</h4>
                  </div>

                  {isCurrent && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ff5500] text-white text-[11px] font-tech font-bold self-start sm:self-auto">
                      Active Phase
                    </span>
                  )}
                  {isPast && (
                    <span className="text-xs text-emerald-400 font-tech font-bold">
                      ✓ Completed
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-300 mt-1">{stage.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
