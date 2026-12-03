import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { JobStatus } from '../../types';
import { type TechnicianDashboardModel } from './useTechnicianDashboard';
import { JobCard } from '../../types';

/** Job summary bar and workflow stage buttons. */
export const TechnicianJobHeader = ({ m, job: selectedJob }: { m: TechnicianDashboardModel; job: JobCard }) => {
  const { setShowAddWorkModal, handleStatusChange, handleCompleteJob } = m;
  return (
    <>
      <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[#ff5500] text-xs font-bold">{selectedJob.jobCardNumber}</span>
            <span className="text-neutral-500">•</span>
            <span className="text-xs text-neutral-400">Bay: {selectedJob.serviceBay}</span>
            <span className="text-neutral-500">•</span>
            <span className="text-xs text-neutral-400">Check-in: {selectedJob.checkInDate}</span>
          </div>
          <h2 className="text-2xl font-bold text-white">
            {selectedJob.vehicleBrand} {selectedJob.vehicleModel} ({selectedJob.vehicleVariant})
          </h2>
          <p className="text-xs text-neutral-400">
            Owner: <strong className="text-white">{selectedJob.customerName}</strong> • Phone: {selectedJob.customerPhone} • Reg: <strong className="font-mono text-white">{selectedJob.vehicleRegNumber}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setShowAddWorkModal(true)}
            className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-tech font-bold flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Request Extra Work Approval</span>
          </button>

          <button
            onClick={handleCompleteJob}
            disabled={selectedJob.jobStatus === 'COMPLETED'}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-tech font-bold flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Finalize & Complete Job</span>
          </button>
        </div>
      </div>

      {/* Workflow Stage Transitions */}
      <div className="bg-[#141416] border border-white/10 rounded-xl p-5 space-y-3">
        <span className="text-xs font-tech text-neutral-400 block">
          Workshop Stage Progression
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {[
            { status: 'VEHICLE_RECEIVED', label: 'Received' },
            { status: 'ASSIGNED', label: 'Assigned' },
            { status: 'DIAGNOSIS', label: 'Diagnosis' },
            { status: 'APPROVAL_PENDING', label: 'Approval Req' },
            { status: 'WORK_IN_PROGRESS', label: 'In Progress' },
            { status: 'QUALITY_CHECK', label: 'Quality Test' },
            { status: 'READY_FOR_DELIVERY', label: 'Ready Delivery' },
            { status: 'COMPLETED', label: 'Completed' }
          ].map((step) => {
            const isCurrent = selectedJob.jobStatus === step.status;
            return (
              <button
                key={step.status}
                onClick={() => handleStatusChange(step.status as JobStatus)}
                className={`p-2.5 rounded-xl border text-center font-tech text-[11px] transition-all flex flex-col items-center gap-1.5 ${
                  isCurrent
                    ? 'bg-[#ff5500] text-white border-[#ff5500] font-bold'
                    : 'bg-black/30 border-white/5 text-neutral-400 hover:text-white hover:border-white/20'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current opacity-80" />
                <span className="leading-tight">{step.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
