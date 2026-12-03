import { Plus } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { type TechnicianDashboardModel } from './useTechnicianDashboard';
import { JobCard } from '../../types';

/** Parts requisition for the job. */
export const TechnicianJobParts = ({ m, job: selectedJob }: { m: TechnicianDashboardModel; job: JobCard }) => {
  const { inventory, selectedPartId, setSelectedPartId, partQty, setPartQty, handleAddPartToJob } = m;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <h3 className="font-bold text-white text-base">Allocated Spare Parts</h3>
          <p className="text-xs text-neutral-400">Directly synchronized with {BRAND_INFO.shortName} warehouse inventory</p>
        </div>
        <span className="text-xs font-mono text-[#ff5500]">
          {selectedJob.partsRequired?.length || 0} Parts Attached
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Existing parts */}
        <div className="space-y-2">
          {(selectedJob.partsRequired || []).length === 0 ? (
            <div className="p-4 rounded-xl bg-black/30 border border-dashed border-white/10 text-center text-xs text-neutral-500">
              No spare parts billed to this job card yet. Select from inventory below.
            </div>
          ) : (
            (selectedJob.partsRequired || []).map((p, i) => (
              <div key={i} className="p-3.5 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between text-xs">
                <div>
                  <strong className="text-white block">{p.name}</strong>
                  <span className="text-neutral-400 text-[11px] font-mono">
                    SKU: {p.partNumber} • Qty: {p.quantity} × ₹{p.unitPrice.toLocaleString('en-IN')}
                  </span>
                </div>
                <strong className="text-white font-mono">₹{p.total.toLocaleString('en-IN')}</strong>
              </div>
            ))
          )}
        </div>

        {/* Add part form */}
        <div className="p-4 rounded-xl bg-black/30 border border-white/5 space-y-3">
          <span className="text-[11px] font-tech text-neutral-300 block">Attach Warehouse Part</span>
          <select
            value={selectedPartId}
            onChange={(e) => setSelectedPartId(e.target.value)}
            className="w-full rounded-xl bg-black/50 border border-white/10 p-2.5 text-xs text-white"
          >
            <option value="">-- Select Inventory Part --</option>
            {inventory.map((inv) => (
              <option key={inv.id} value={inv.id}>
                {inv.name} ({inv.partNumber}) - ₹{inv.sellingPrice} [Stock: {inv.stockQuantity}]
              </option>
            ))}
          </select>

          <div className="flex items-center gap-3">
            <div className="w-1/3">
              <label htmlFor="technician-quantity" className="text-[11px] text-neutral-400 block mb-1">Quantity</label>
              <input id="technician-quantity"
                type="number"
                min={1}
                value={partQty}
                onChange={(e) => setPartQty(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-xl bg-black/50 border border-white/10 p-2 text-xs text-white font-mono"
              />
            </div>
            <div className="w-2/3 pt-4">
              <button
                type="button"
                onClick={handleAddPartToJob}
                className="w-full py-2.5 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors text-xs flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Issue Part to Bay</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
