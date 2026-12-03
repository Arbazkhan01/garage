import { Package } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminAddPartModal = ({ m }: { m: AdminDashboardModel }) => {
  const { setShowAddPartModal, addPartDialogRef, newPartSku, setNewPartSku, newPartName, setNewPartName, newPartCategory, setNewPartCategory, newPartStock, setNewPartStock, newPartMin, setNewPartMin, newPartCost, setNewPartCost, newPartPrice, setNewPartPrice, newPartLocation, setNewPartLocation, newPartBrand, setNewPartBrand, handleCreatePart, showAddPartModal } = m;
  if (!showAddPartModal) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={addPartDialogRef} role="dialog" aria-modal="true" aria-labelledby="addPart-dialog-title" tabIndex={-1} className="bg-[#141416] border border-white/15 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-[#ff5500]" />
            <h3 id="addPart-dialog-title" className="font-bold text-lg text-white">Add OEM Spares to Workshop Inventory</h3>
          </div>
          <button aria-label="Close" onClick={() => setShowAddPartModal(false)} className="text-neutral-400 hover:text-white">
            ✕
          </button>
        </div>

        <form onSubmit={handleCreatePart} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-part-sku-code" className="block font-tech text-neutral-400 mb-1">Part SKU / Code</label>
              <input id="admin-part-sku-code"
                type="text"
                required
                placeholder="e.g. BRK-PAD-004"
                value={newPartSku}
                onChange={(e) => setNewPartSku(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              />
            </div>
            <div>
              <label htmlFor="admin-category" className="block font-tech text-neutral-400 mb-1">Category</label>
              <select id="admin-category"
                value={newPartCategory}
                onChange={(e) => setNewPartCategory(e.target.value as any)}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-white font-tech"
              >
                <option value="fluids">Fluids & Lubricants</option>
                <option value="filters">Filters</option>
                <option value="brakes">Braking System</option>
                <option value="suspension">Suspension & Steering</option>
                <option value="electrical">Electrical & Batteries</option>
                <option value="engine">Engine Mechanical</option>
                <option value="tyres">Tyres & Wheels</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="admin-part-full-description" className="block font-tech text-neutral-400 mb-1">Part Full Description</label>
            <input id="admin-part-full-description"
              type="text"
              required
              placeholder="e.g. Motul 8100 X-cess Gen2 5W-40 Fully Synthetic Engine Oil"
              value={newPartName}
              onChange={(e) => setNewPartName(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-brand-oem-manufacturer" className="block font-tech text-neutral-400 mb-1">Brand / OEM Manufacturer</label>
              <input id="admin-brand-oem-manufacturer"
                type="text"
                value={newPartBrand}
                onChange={(e) => setNewPartBrand(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              />
            </div>
            <div>
              <label htmlFor="admin-bin-shelf-location" className="block font-tech text-neutral-400 mb-1">Bin / Shelf Location</label>
              <input id="admin-bin-shelf-location"
                type="text"
                value={newPartLocation}
                onChange={(e) => setNewPartLocation(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="admin-initial-qty" className="block font-tech text-neutral-400 mb-1">Initial Qty</label>
              <input id="admin-initial-qty"
                type="number"
                min="1"
                value={newPartStock}
                onChange={(e) => setNewPartStock(Number(e.target.value))}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              />
            </div>
            <div>
              <label htmlFor="admin-min-threshold" className="block font-tech text-neutral-400 mb-1">Min Threshold</label>
              <input id="admin-min-threshold"
                type="number"
                min="1"
                value={newPartMin}
                onChange={(e) => setNewPartMin(Number(e.target.value))}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              />
            </div>
            <div>
              <label htmlFor="admin-unit-cost" className="block font-tech text-neutral-400 mb-1">Unit Cost (₹)</label>
              <input id="admin-unit-cost"
                type="number"
                value={newPartCost}
                onChange={(e) => setNewPartCost(Number(e.target.value))}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              />
            </div>
            <div>
              <label htmlFor="admin-sell-price" className="block font-tech text-neutral-400 mb-1">Sell Price (₹)</label>
              <input id="admin-sell-price"
                type="number"
                value={newPartPrice}
                onChange={(e) => setNewPartPrice(Number(e.target.value))}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddPartModal(false)}
              className="px-4 py-2 rounded-xl bg-white/5 text-neutral-300 font-tech"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors"
            >
              Add to Inventory
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
