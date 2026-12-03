import { InspectionCategory } from '../../types';
import { BRAND_INFO } from '../../data/automotiveData';
import { type ServiceTrackerModel } from './useServiceTracker';

export const TrackerInspectionTab = ({ m }: { m: ServiceTrackerModel }) => {
  const { inspection, activeTab } = m;
  if (!(activeTab === 'inspection' && inspection)) return null;
  return (
    <div className="space-y-6">
      {/* Health Score Overview */}
      <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <span className="text-xs font-tech text-[#ff5500]">
            {BRAND_INFO.shortName} Precision Health Audit
          </span>
          <h3 className="text-2xl font-bold text-white">60-Point Diagnostic Inspection Report</h3>
          <p className="text-xs text-neutral-400 max-w-xl">
            OBD-II live ECU telemetry analysis, brake pad micrometer readings, suspension tolerance tests, and fluid spectrometry.
          </p>
        </div>

        <div className="flex items-center gap-4 bg-black/40 p-4 rounded-2xl border border-white/10">
          <div className="relative flex items-center justify-center">
            <svg className="w-20 h-20 transform -rotate-90">
              <circle cx="40" cy="40" r="34" stroke="currentColor" strokeWidth="6" className="text-white/10" fill="transparent" />
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="currentColor"
                strokeWidth="6"
                className="text-emerald-400"
                strokeDasharray={213}
                strokeDashoffset={213 - (213 * inspection.overallHealthScore) / 100}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <span className="absolute font-mono font-semibold text-xl text-white">
              {inspection.overallHealthScore}%
            </span>
          </div>
          <div>
            <span className="text-xs font-tech text-neutral-400 block">Overall Score</span>
            <strong className="text-sm text-emerald-400 font-bold">Factory Certified</strong>
            <span className="text-[11px] text-neutral-500 block">Inspection Date: {inspection.date}</span>
          </div>
        </div>
      </div>

      {/* Diagnostic Categories Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(Object.values(inspection.categories) as InspectionCategory[]).map((cat, idx) => {
          const hasCritical = cat.items.some((it) => it.status === 'CRITICAL' || it.status === 'URGENT');
          const hasAttention = cat.items.some((it) => it.status === 'ATTENTION');
          const categoryBadge = hasCritical ? 'Action Required' : hasAttention ? 'Attention' : 'Optimal';
          const badgeClass = hasCritical
            ? 'bg-red-500/10 text-red-400 border-red-500/20'
            : hasAttention
            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';

          return (
            <div key={idx} className="bg-[#141416] border border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <h4 className="font-bold text-sm text-white">{cat.title}</h4>
                <span
                  className={`text-[11px] font-tech font-bold px-2 py-0.5 rounded border ${badgeClass}`}
                >
                  {categoryBadge}
                </span>
              </div>
              <div className="space-y-2 text-xs">
                {cat.items.map((item, itemIdx) => (
                  <div key={itemIdx} className="flex justify-between items-center text-neutral-300">
                    <span>{item.name}</span>
                    <span className="font-mono text-neutral-400">{item.measurement || item.status}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
