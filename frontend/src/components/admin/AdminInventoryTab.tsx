import { Plus, Package, AlertTriangle } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminInventoryTab = ({ m }: { m: AdminDashboardModel }) => {
  const { allowed, inventoryParts, setShowAddPartModal, handleAdjustPartStock } = m;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="sr-only">Parts & stock</h2>
        {allowed.inventory && <button
          onClick={() => setShowAddPartModal(true)}
          className="px-3.5 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add part</span>
        </button>}
      </div>

      {/* Low Stock Warning Banner */}
      {inventoryParts.some((p) => p.stockQuantity <= p.minStock) && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-white">Low stock</h3>
              <p className="text-xs text-neutral-300">
                {inventoryParts.filter((p) => p.stockQuantity <= p.minStock).length} parts have fallen below workshop reorder thresholds.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded bg-amber-500/20 text-[#ff5500] font-semibold text-[11px]">
            PO Generation Required
          </span>
        </div>
      )}

      {/* Inventory Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-500 whitespace-nowrap">
              <th scope="col" className="py-2.5 px-3 font-medium">SKU & Code</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Part Name & Brand</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Category</th>
              <th scope="col" className="py-2.5 px-3 font-medium">In Stock</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Unit Cost</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Selling Price</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Bin Location</th>
              <th scope="col" className="py-2.5 px-3 font-medium text-center">Quick Stock Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {inventoryParts.map((part) => {
              const isLow = part.stockQuantity <= part.minStock;
              return (
                <tr key={part.id} className="hover:bg-white/5 transition-colors">
                  <td className="py-3.5 px-3">
                    <span className="font-mono font-bold text-white block">{part.partNumber}</span>
                    <span className="text-[11px] text-neutral-500">Min: {part.minStock}</span>
                  </td>
                  <td className="py-3.5 px-3">
                    <strong className="text-white block">{part.name}</strong>
                    <span className="text-neutral-400 text-[11px]">{part.brand}</span>
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[11px] font-tech text-neutral-300">
                      {part.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`font-mono font-bold px-2 py-0.5 rounded ${
                        isLow ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-emerald-500/20 text-emerald-400'
                      }`}
                    >
                      {part.stockQuantity} units
                    </span>
                  </td>
                  <td className="py-3.5 px-3 font-mono text-neutral-300">
                    ₹{part.purchasePrice.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 font-mono font-bold text-white">
                    ₹{part.sellingPrice.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 font-mono text-neutral-400">{part.warehouseLocation}</td>
                  <td className="py-3.5 px-3 text-center">
                    {allowed.inventory ? <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => handleAdjustPartStock(part.id, -1)}
                        className="w-7 h-7 rounded bg-white/5 hover:bg-white/10 text-white font-mono font-bold border border-white/10"
                        title="Decrement stock (-1)"
                      >
                        -
                      </button>
                      <button
                        onClick={() => handleAdjustPartStock(part.id, 1)}
                        className="w-7 h-7 rounded bg-white/5 hover:bg-white/10 text-white font-mono font-bold border border-white/10"
                        title="Increment stock (+1)"
                      >
                        +
                      </button>
                      <button
                        onClick={() => handleAdjustPartStock(part.id, 10)}
                        className="px-2 h-7 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 font-tech text-[11px] border border-amber-500/20 ml-1"
                        title="Restock bundle (+10)"
                      >
                        +10
                      </button>
                    </div> : <span className="text-neutral-600">View only</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
