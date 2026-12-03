import { Check } from 'lucide-react';
import { type TechnicianDashboardModel } from './useTechnicianDashboard';

export const TechnicianInspectionTab = ({ m }: { m: TechnicianDashboardModel }) => {
  const { selectedJob, dviCategories, setDviCategories, dviSaved, handleSaveDvi, healthScore } = m;
  return (
    <div className="space-y-6">
      <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-tech font-bold text-[#ff5500]">
              Standard 13-Point DVI Protocol
            </span>
            <span className="text-neutral-500">•</span>
            <span className="text-xs text-neutral-300">
              Target: {selectedJob?.vehicleBrand} {selectedJob?.vehicleModel} ({selectedJob?.vehicleRegNumber})
            </span>
          </div>
          <h2 className="text-2xl font-bold text-white mt-1">
            Vehicle Health Score: <span className="font-mono text-[#ff5500]">{healthScore}%</span>
          </h2>
          <p className="text-xs text-neutral-400">
            Calibrated diagnostics checklist delivered straight to customer portal.
          </p>
        </div>

        <button
          onClick={handleSaveDvi}
          className="px-6 py-3 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors text-xs flex items-center gap-2"
        >
          <Check className="w-4 h-4" />
          <span>{dviSaved ? 'Report Dispatched to Customer!' : 'Dispatch Customer Health Report'}</span>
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
