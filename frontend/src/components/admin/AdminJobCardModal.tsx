import { X } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';
import { JobCardShareButtons } from '../payment/JobCardShareButtons';

export const AdminJobCardModal = ({ m }: { m: AdminDashboardModel }) => {
  const { selectedJobCard, setSelectedJobCard, jobCardDialogRef, allowed } = m;
  if (!selectedJobCard) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={jobCardDialogRef} role="dialog" aria-modal="true" aria-labelledby="jobCard-dialog-title" tabIndex={-1} className="bg-[#141416] border border-white/15 rounded-xl max-w-3xl w-full p-6 sm:p-8 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start border-b border-white/10 pb-4">
          <div>
            <span className="text-xs text-[#ff5500] font-semibold block">
              Official Workshop Job Order
            </span>
            <h3 id="jobCard-dialog-title" className="text-2xl font-mono font-semibold text-white">
              Job Card #{selectedJobCard.jobCardNumber}
            </h3>
            <p className="text-xs text-neutral-400 mt-1">
              Linked to Service Booking ID: <strong className="text-white font-mono">{selectedJobCard.bookingId}</strong>
            </p>
          </div>
          <button aria-label="Close"
            onClick={() => setSelectedJobCard(null)}
            className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Vehicle & Customer Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-black/40 border border-white/10 text-xs">
          <div>
            <span className="text-neutral-500 block font-tech text-[11px]">Customer</span>
            <strong className="text-white">{selectedJobCard.customerName}</strong>
            <span className="text-neutral-400 block font-mono text-[11px]">{selectedJobCard.customerPhone}</span>
          </div>
          <div>
            <span className="text-neutral-500 block font-tech text-[11px]">Vehicle</span>
            <strong className="text-white">{selectedJobCard.vehicleBrand} {selectedJobCard.vehicleModel}</strong>
            <span className="text-amber-400 block font-mono text-[11px]">{selectedJobCard.vehicleRegNumber}</span>
          </div>
          <div>
            <span className="text-neutral-500 block font-tech text-[11px]">Assigned Tech</span>
            <strong className="text-white">{selectedJobCard.assignedTechnicianName}</strong>
            <span className="text-neutral-400 block text-[11px]">ID: {selectedJobCard.assignedTechnicianId}</span>
          </div>
          <div>
            <span className="text-neutral-500 block font-tech text-[11px]">Service Bay</span>
            <strong className="text-white font-mono">{selectedJobCard.serviceBay}</strong>
            <span className="text-emerald-400 block font-tech text-[11px] font-bold">
              Status: {selectedJobCard.jobStatus.replace(/_/g, ' ')}
            </span>
          </div>
        </div>

        {/* Primary Work Description */}
        <div className="p-4 rounded-xl bg-black/20 border border-white/10 space-y-1">
          <span className="text-[11px] font-tech text-neutral-400">Primary Scope & Customer Complaint</span>
          <p className="text-xs text-white font-medium">{selectedJobCard.customerComplaint}</p>
          {selectedJobCard.technicianDiagnosis && (
            <p className="text-xs text-neutral-400 italic mt-2">Diagnosis: "{selectedJobCard.technicianDiagnosis}"</p>
          )}
        </div>

        {/* Requisitioned Spares */}
        <div className="space-y-3">
          <h4 className="text-xs text-[#ff5500] font-semibold">
            Requisitioned OEM Spares ({(selectedJobCard.partsRequired || []).length})
          </h4>
          <div className="overflow-x-auto border border-white/10 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-black/40 text-neutral-400 font-tech text-[11px]">
                <tr>
                  <th className="py-2.5 px-3">Part Name</th>
                  <th className="py-2.5 px-3">Qty</th>
                  <th className="py-2.5 px-3">Rate</th>
                  <th className="py-2.5 px-3">Part #</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 bg-black/20">
                {(selectedJobCard.partsRequired || []).map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3 text-white font-medium">{p.name}</td>
                    <td className="py-2.5 px-3 font-mono text-neutral-300">{p.quantity}</td>
                    <td className="py-2.5 px-3 font-mono text-neutral-400">₹{p.unitPrice.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-3 font-mono text-neutral-400">{p.partNumber || '-'}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-white">
                      ₹{(p.total || p.unitPrice * p.quantity).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Additional Work (if any) */}
        {selectedJobCard.additionalWork && selectedJobCard.additionalWork.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-tech text-purple-400 font-bold">
              Additional Work Approvals ({selectedJobCard.additionalWork.length})
            </h4>
            <div className="space-y-2">
              {selectedJobCard.additionalWork.map((w) => (
                <div
                  key={w.id}
                  className="p-3 rounded-xl bg-black/30 border border-white/10 flex justify-between items-center text-xs"
                >
                  <div>
                    <strong className="text-white block">{w.description}</strong>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-[11px] font-tech font-bold px-2 py-0.5 rounded ${
                        w.status === 'approved'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : w.status === 'rejected'
                          ? 'bg-red-500/20 text-red-400'
                          : 'bg-amber-500/20 text-amber-400'
                      }`}
                    >
                      {w.status.replace(/_/g, ' ')}
                    </span>
                    <div className="font-mono font-bold text-white mt-1">
                      ₹{(w.partsCost + w.labourCost).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <JobCardShareButtons jobCardId={selectedJobCard.id} jobCardNumber={selectedJobCard.jobCardNumber}
            customerName={selectedJobCard.customerName} customerPhone={selectedJobCard.customerPhone} staff canRenew={allowed.jobCards} />
          <button
            onClick={() => setSelectedJobCard(null)}
            className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-tech text-xs"
          >
            Close Job Card
          </button>
        </div>
      </div>
    </div>
  );
};
