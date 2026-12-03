import { Shield, Check, X } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminHistoryRecordModal = ({ m }: { m: AdminDashboardModel }) => {
  const { selectedHistoryRecord, setSelectedHistoryRecord, historyDialogRef } = m;
  if (!selectedHistoryRecord) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={historyDialogRef} role="dialog" aria-modal="true" aria-labelledby="history-dialog-title" tabIndex={-1} className="bg-[#141416] border border-white/15 rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start border-b border-white/10 pb-4">
          <div>
            <span className="text-xs text-[#ff5500] font-semibold block">
              Certified Archival Service Record
            </span>
            <h3 id="history-dialog-title" className="text-2xl font-mono font-semibold text-white">
              {selectedHistoryRecord.id}
            </h3>
            <p className="text-xs text-neutral-400 mt-1">
              Delivered on <strong className="text-white">{selectedHistoryRecord.date}</strong>
            </p>
          </div>
          <button aria-label="Close"
            onClick={() => setSelectedHistoryRecord(null)}
            className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Vehicle & Customer Details */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-black/40 border border-white/10 text-xs">
          <div>
            <span className="text-neutral-500 font-tech text-[11px] block">Vehicle</span>
            <strong className="text-white block">{selectedHistoryRecord.vehicleDetails}</strong>
            <span className="text-amber-400 font-mono text-[11px] font-bold">{selectedHistoryRecord.vehicleRegNumber}</span>
          </div>
          <div>
            <span className="text-neutral-500 font-tech text-[11px] block">Customer</span>
            <strong className="text-white block">{selectedHistoryRecord.customerName}</strong>
            <span className="text-neutral-400 font-mono text-[11px]">{selectedHistoryRecord.customerPhone}</span>
          </div>
          <div>
            <span className="text-neutral-500 font-tech text-[11px] block">Technician & Odometer</span>
            <strong className="text-white block">{selectedHistoryRecord.technicianName}</strong>
            <span className="text-neutral-300 font-mono text-[11px]">{selectedHistoryRecord.odometer.toLocaleString('en-IN')} KM</span>
          </div>
        </div>

        {/* Scope & Parts */}
        <div className="space-y-2">
          <span className="text-xs font-tech text-neutral-400 block">
            Executed Service Scope
          </span>
          <div className="p-3.5 rounded-xl bg-black/30 border border-white/10 text-xs text-neutral-200">
            {selectedHistoryRecord.serviceType}
          </div>
        </div>

        {selectedHistoryRecord.partsReplaced && selectedHistoryRecord.partsReplaced.length > 0 && (
          <div className="space-y-2">
            <span className="text-xs font-tech text-neutral-400 block">
              OEM Parts Replaced & Documented
            </span>
            <div className="flex flex-wrap gap-2">
              {selectedHistoryRecord.partsReplaced.map((part, pIdx) => (
                <span
                  key={pIdx}
                  className="px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-neutral-200 font-mono flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{part}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Warranty & Cost Summary */}
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-300">
            <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>Warranty: <strong>{selectedHistoryRecord.warrantyPeriod || '12 Months / 20,000 km'}</strong></span>
          </div>
          <div className="text-right">
            <span className="text-neutral-400 text-[11px] block font-tech">Total Invoice Amount</span>
            <strong className="text-lg font-mono font-bold text-white">
              ₹{selectedHistoryRecord.totalCost.toLocaleString('en-IN')}
            </strong>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 flex justify-end gap-3">
          <button
            onClick={() => setSelectedHistoryRecord(null)}
            className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-tech text-xs"
          >
            Close Audit Sheet
          </button>
        </div>
      </div>
    </div>
  );
};
