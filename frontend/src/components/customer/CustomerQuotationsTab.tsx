import { CheckCircle2, Check, X } from 'lucide-react';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerQuotationsTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { jobCards, handleRespondAdditionalWork } = m;
  return (
    <div className="space-y-6">
      <div className="bg-[#141416] border border-white/10 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="text-xs font-tech font-bold text-[#ff5500]">
              Job Approvals & Additional Work
            </span>
            <h3 className="text-xl font-bold text-white mt-1">Authorize Additional Parts & Repairs</h3>
            <p className="text-xs text-neutral-400">
              During inspection, our technician may identify worn components. Review transparent pricing and approve or decline with 1-click.
            </p>
          </div>
        </div>

        {/* List all additional work from job cards */}
        {(() => {
          const allAdditionalWork = jobCards.flatMap((job) =>
            (job.additionalWork || []).map((work) => ({
              ...work,
              jobCardId: job.id,
              jobCardNumber: job.jobCardNumber,
              vehicle: `${job.vehicleBrand} ${job.vehicleModel}`
            }))
          );

          if (allAdditionalWork.length === 0) {
            return (
              <div className="py-16 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto opacity-70" />
                <h4 className="text-lg font-bold text-white">No Pending Authorizations</h4>
                <p className="text-xs text-neutral-400 max-w-md mx-auto">
                  All work on your vehicle is currently authorized and proceeding according to the primary estimate.
                </p>
              </div>
            );
          }

          return (
            <div className="divide-y divide-white/10 mt-4">
              {allAdditionalWork.map((item) => (
                <div key={item.id} className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 max-w-xl">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-[#ff5500]">{item.jobCardNumber}</span>
                      <span className="text-xs text-neutral-400">• {item.vehicle}</span>
                      <span
                        className={`text-[11px] font-tech font-bold px-2 py-0.5 rounded border ${
                          item.status === 'approved'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : item.status === 'rejected'
                            ? 'bg-red-500/10 text-red-400 border-red-500/20'
                            : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        }`}
                      >
                        {item.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <h4 className="font-bold text-white text-base">{item.description}</h4>
                    <p className="text-xs text-neutral-400">Diagnostic finding: {item.reason}</p>
                    <div className="flex items-center gap-4 text-xs font-mono text-neutral-300 pt-1">
                      <span>Parts: ₹{item.partsCost.toLocaleString('en-IN')}</span>
                      <span>Labour: ₹{item.labourCost.toLocaleString('en-IN')}</span>
                      <span>GST (18%): ₹{Math.round((item.partsCost + item.labourCost) * 0.18).toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right mr-3">
                      <span className="text-[11px] font-tech text-neutral-400 block">Total Est.</span>
                      <span className="text-lg font-bold font-mono text-white">
                        ₹{(item.partsCost + item.labourCost + Math.round((item.partsCost + item.labourCost) * 0.18)).toLocaleString('en-IN')}
                      </span>
                    </div>

                    {item.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleRespondAdditionalWork(item.jobCardId, item.id, 'approved')}
                          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-black font-tech font-bold text-xs flex items-center gap-1.5 shadow"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          onClick={() => handleRespondAdditionalWork(item.jobCardId, item.id, 'rejected')}
                          className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white font-tech text-xs flex items-center gap-1.5 border border-white/10"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Decline</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>
    </div>
  );
};
