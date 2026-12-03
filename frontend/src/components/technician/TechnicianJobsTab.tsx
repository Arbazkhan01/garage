import { ChevronRight } from 'lucide-react';
import { clickableProps } from '../a11y';
import { type TechnicianDashboardModel } from './useTechnicianDashboard';

export const TechnicianJobsTab = ({ m }: { m: TechnicianDashboardModel }) => {
  const { jobCards, selectedJob, handleSelectJob } = m;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Technician Job Queue</h2>
        <span className="text-xs text-neutral-400">Select any job card to begin diagnostic or execution</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {jobCards.map((job) => {
          const isSelected = selectedJob?.id === job.id;
          return (
            <div
              key={job.id}
              onClick={() => handleSelectJob(job)}
              {...clickableProps(() => handleSelectJob(job), isSelected)}
              className={`p-5 rounded-2xl border transition-all cursor-pointer space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                isSelected
                  ? 'bg-[#ff5500]/5 border-[#ff5500]/50'
                  : 'bg-[#141416] border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-[#ff5500]">{job.jobCardNumber}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-tech font-bold ${
                    job.jobStatus === 'COMPLETED'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : job.jobStatus === 'APPROVAL_PENDING'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-[#ff5500]/20 text-[#ff6a1a]'
                  }`}
                >
                  {job.jobStatus.replace(/_/g, ' ')}
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-white">
                  {job.vehicleBrand} {job.vehicleModel}
                </h3>
                <div className="flex items-center gap-2 text-xs text-neutral-400 mt-0.5">
                  <span className="font-mono text-neutral-300">{job.vehicleRegNumber}</span>
                  <span>•</span>
                  <span>{job.serviceBay}</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-black/40 border border-white/5 text-xs text-neutral-300 space-y-1">
                <span className="text-[11px] font-tech text-neutral-400 block">Customer Complaint</span>
                <p className="line-clamp-2 italic text-neutral-400">{job.customerComplaint}</p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                <span className="text-neutral-400">Owner: {job.customerName}</span>
                <span className="font-tech text-[#ff5500] font-bold flex items-center gap-1">
                  Execute Job <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
