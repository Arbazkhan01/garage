import { Plus, Package, AlertTriangle } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminInventoryTab = ({ m }: { m: AdminDashboardModel }) => {
  const { inventoryParts, setShowAddPartModal, handleAdjustPartStock } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-[#ff5500]" />
            <h3 className="text-xl font-bold text-white">Parts & Inventory Management</h3>
          </div>
          <p className="text-xs text-neutral-400 mt-0.5">
            Real-time stock tracking, OEM spares catalog, reorder threshold alerts, and bin locations.
          </p>
        </div>
        <button
          onClick={() => setShowAddPartModal(true)}
          className="px-4 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add OEM Part</span>
        </button>
      </div>

      {/* Low Stock Warning Banner */}
      {inventoryParts.some((p) => p.stockQuantity <= p.minStock) && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h4 className="text-sm font-bold text-white">Critical Low Stock Warning</h4>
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
            <tr className="border-b border-white/10 text-neutral-400 font-tech">
              <th className="py-3 px-3">SKU & Code</th>
              <th className="py-3 px-3">Part Name & Brand</th>
              <th className="py-3 px-3">Category</th>
              <th className="py-3 px-3">In Stock</th>
              <th className="py-3 px-3">Unit Cost</th>
              <th className="py-3 px-3">Selling Price</th>
              <th className="py-3 px-3">Bin Location</th>
              <th className="py-3 px-3 text-center">Quick Stock Adjust</th>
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
                    <div className="flex items-center justify-center gap-1">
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
                    </div>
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
