import { type TechnicianDashboardModel } from './useTechnicianDashboard';

export const TechnicianPartsTab = ({ m }: { m: TechnicianDashboardModel }) => {
  const { inventory } = m;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Workshop Parts Requisition Catalog</h2>
        <span className="text-xs text-neutral-400">Direct warehouse reserve & issue</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {inventory.map((item) => (
          <div key={item.id} className="p-4 rounded-xl bg-[#141416] border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono text-[#ff5500]">{item.partNumber}</span>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                  item.stockQuantity <= item.minStock
                    ? 'bg-red-500/20 text-red-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                Stock: {item.stockQuantity}
              </span>
            </div>
            <h4 className="text-white font-bold text-sm">{item.name}</h4>
            <p className="text-[11px] text-neutral-400">Category: {item.category}</p>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
              <span className="font-mono text-white">₹{item.sellingPrice.toLocaleString('en-IN')}</span>
              <span className="text-neutral-500 text-[11px]">Bin: {item.warehouseLocation}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
