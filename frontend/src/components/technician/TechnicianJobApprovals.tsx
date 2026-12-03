import { AlertTriangle } from 'lucide-react';
import { type TechnicianDashboardModel } from './useTechnicianDashboard';
import { JobCard } from '../../types';

/** Additional work that needs customer approval. */
export const TechnicianJobApprovals = ({ m, job: selectedJob }: { m: TechnicianDashboardModel; job: JobCard }) => {
  const { setShowAddWorkModal } = m;
  return (
    <div className="bg-[#141416] border border-amber-500/30 rounded-2xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          <h3 className="font-bold text-white text-base">Additional Work Discovered & Customer Approvals</h3>
        </div>
        <button
          onClick={() => setShowAddWorkModal(true)}
          className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-tech font-bold"
        >
          + Add Discovered Fault
        </button>
      </div>

      {(selectedJob.additionalWork || []).length === 0 ? (
        <p className="text-xs text-neutral-400">No unexpected faults reported on this vehicle.</p>
      ) : (
        <div className="space-y-3">
          {(selectedJob.additionalWork || []).map((work) => (
            <div key={work.id} className="p-4 rounded-xl bg-black/40 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div className="space-y-1">
                <strong className="text-white text-sm block">{work.description}</strong>
                <div className="text-neutral-400 text-[11px] flex gap-3">
                  <span>Parts: ₹{work.partsCost.toLocaleString('en-IN')}</span>
                  <span>Labour: ₹{work.labourCost.toLocaleString('en-IN')}</span>
                  <span>GST: ₹{work.gst.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <strong className="text-base font-mono text-white">
                  ₹{work.total.toLocaleString('en-IN')}
                </strong>
                <span
                  className={`px-2.5 py-1 rounded text-[11px] font-tech font-bold ${
                    work.status === 'approved'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : work.status === 'rejected'
                      ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                  }`}
                >
                  {work.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
