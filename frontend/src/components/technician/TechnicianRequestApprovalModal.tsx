import { AlertTriangle, Send } from 'lucide-react';
import { type TechnicianDashboardModel } from './useTechnicianDashboard';

export const TechnicianRequestApprovalModal = ({ m }: { m: TechnicianDashboardModel }) => {
  const { setShowAddWorkModal, addWorkDialogRef, addWorkDesc, setAddWorkDesc, addWorkPartsCost, setAddWorkPartsCost, addWorkLabourCost, setAddWorkLabourCost, handleRequestAdditionalWork, selectedJob, showAddWorkModal } = m;
  if (!(showAddWorkModal && selectedJob)) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={addWorkDialogRef} role="dialog" aria-modal="true" aria-labelledby="addWork-dialog-title" tabIndex={-1} className="bg-[#141416] border border-amber-500/40 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <h3 id="addWork-dialog-title" className="font-bold text-lg text-white">Request Customer Approval</h3>
          </div>
          <button aria-label="Close" onClick={() => setShowAddWorkModal(false)} className="text-neutral-400 hover:text-white">
            ✕
          </button>
        </div>

        <form onSubmit={handleRequestAdditionalWork} className="space-y-4 text-xs">
          <div>
            <label htmlFor="technician-discovered-defect-work" className="block font-tech text-neutral-400 mb-1">Discovered Defect / Work</label>
            <textarea id="technician-discovered-defect-work"
              rows={2}
              required
              value={addWorkDesc}
              onChange={(e) => setAddWorkDesc(e.target.value)}
              placeholder="e.g. Front Right Lower Control Arm Bushing ruptured during test"
              className="w-full rounded-xl bg-black/40 border border-white/10 p-2.5 text-white focus:outline-none focus:border-white/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="technician-spare-parts-cost" className="block font-tech text-neutral-400 mb-1">Spare Parts Cost (₹)</label>
              <input id="technician-spare-parts-cost"
                type="number"
                value={addWorkPartsCost}
                onChange={(e) => setAddWorkPartsCost(Number(e.target.value))}
                className="w-full rounded-xl bg-black/40 border border-white/10 p-2 text-white font-mono"
              />
            </div>
            <div>
              <label htmlFor="technician-labour-charge" className="block font-tech text-neutral-400 mb-1">Labour Charge (₹)</label>
              <input id="technician-labour-charge"
                type="number"
                value={addWorkLabourCost}
                onChange={(e) => setAddWorkLabourCost(Number(e.target.value))}
                className="w-full rounded-xl bg-black/40 border border-white/10 p-2 text-white font-mono"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1">
            <div className="flex justify-between text-neutral-400">
              <span>Subtotal:</span>
              <span className="font-mono">₹{(Number(addWorkPartsCost) + Number(addWorkLabourCost)).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>GST (18%):</span>
              <span className="font-mono">₹{Math.round((Number(addWorkPartsCost) + Number(addWorkLabourCost)) * 0.18).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-white font-bold pt-1 border-t border-white/10">
              <span>Customer Estimate:</span>
              <span className="font-mono text-amber-400">
                ₹{Math.round((Number(addWorkPartsCost) + Number(addWorkLabourCost)) * 1.18).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddWorkModal(false)}
              className="px-4 py-2 rounded-xl bg-white/5 text-neutral-300 font-tech"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-tech font-bold flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Transmit Quote to Customer</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
