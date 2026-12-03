import { Check } from 'lucide-react';
import { type TechnicianDashboardModel } from './useTechnicianDashboard';

export const TechnicianInspectionTab = ({ m }: { m: TechnicianDashboardModel }) => {
  const { selectedJob, dviCategories, setDviCategories, dviSaved, handleSaveDvi, healthScore } = m;
  return (
    <div className="space-y-6">
      <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-400">
              {selectedJob
                ? `${selectedJob.vehicleBrand} ${selectedJob.vehicleModel} · ${selectedJob.vehicleRegNumber}`
                : 'No job selected: pick one from your queue first'}
            </span>
          </div>
          <h2 className="font-tech text-xl font-semibold text-white mt-1">
            Health score <span className="tabular-nums text-[#ff5500]">{healthScore}%</span>
          </h2>
        </div>

        <button
          onClick={handleSaveDvi}
          className="px-3.5 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
        >
          <Check className="w-4 h-4" />
          <span>{dviSaved ? 'Report sent to customer' : 'Send report to customer'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dviCategories.map((cat, idx) => (
          <div key={idx} className="p-4 rounded-xl bg-[#141416] border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-white text-xs font-medium">{cat.name}</strong>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const copy = [...dviCategories];
                    copy[idx].status = 'pass';
                    setDviCategories(copy);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-tech ${
                    cat.status === 'pass'
                      ? 'bg-emerald-500 text-black font-bold'
                      : 'bg-white/5 text-neutral-400 hover:bg-white/10'
                  }`}
                >
                  Good
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const copy = [...dviCategories];
                    copy[idx].status = 'attention';
                    setDviCategories(copy);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-tech ${
                    cat.status === 'attention'
                      ? 'bg-amber-500 text-black font-bold'
                      : 'bg-white/5 text-neutral-400 hover:bg-white/10'
                  }`}
                >
                  Attention
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const copy = [...dviCategories];
                    copy[idx].status = 'urgent';
                    setDviCategories(copy);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-tech ${
                    cat.status === 'urgent'
                      ? 'bg-red-500 text-white font-bold'
                      : 'bg-white/5 text-neutral-400 hover:bg-white/10'
                  }`}
                >
                  Urgent
                </button>
              </div>
            </div>

            <input
              type="text"
              value={cat.note}
              onChange={(e) => {
                const copy = [...dviCategories];
                copy[idx].note = e.target.value;
                setDviCategories(copy);
              }}
              className="w-full rounded-lg bg-black/40 border border-white/10 p-2 text-[11px] text-neutral-300 focus:outline-none focus:border-white/40 font-mono"
            />
          </div>
        ))}
      </div>
    </div>
  );
};
