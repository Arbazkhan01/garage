import { AlertTriangle } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

/** Compact workshop numbers shown above the bookings list. */
export const AdminKpiStrip = ({ m }: { m: AdminDashboardModel }) => {
  const { bookings, jobCards, bays, inventoryParts, invoices, technicians, setActiveTab } = m;
  const lowStock = inventoryParts.filter((p) => p.stockQuantity <= p.minStock).length;
  const kpis = [
    { label: 'Bookings', val: bookings.length, sub: 'all time' },
    { label: 'Open job cards', val: jobCards.filter((j) => j.jobStatus !== 'COMPLETED' && j.jobStatus !== 'CANCELLED').length, sub: 'in the workshop' },
    { label: 'Bays in use', val: `${bays.filter((b) => b.active !== false && b.status === 'occupied').length}/${bays.filter((b) => b.active !== false).length}`, sub: 'lifts occupied' },
    { label: 'Revenue billed', val: `₹${invoices.reduce((acc, i) => acc + i.total, 0).toLocaleString('en-IN')}`, sub: 'incl. GST' },
    { label: 'Technicians', val: technicians.length, sub: 'on the roster' },
  ];

  return (
    <div className="space-y-3">
      {lowStock > 0 && (
        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] text-left text-sm text-amber-200 hover:bg-amber-500/10 transition-colors"
        >
          <AlertTriangle aria-hidden="true" className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="flex-1">
            {lowStock} {lowStock === 1 ? 'part is' : 'parts are'} at or below minimum stock.
          </span>
          <span className="text-amber-400 font-medium">Review stock</span>
        </button>
      )}
      <dl className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 rounded-xl border border-white/[0.06] bg-[#121214] divide-white/[0.06] overflow-hidden">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="px-5 py-4 border-white/[0.06] [&:not(:last-child)]:border-r border-b xl:border-b-0">
            <dt className="text-xs text-neutral-500">{kpi.label}</dt>
            <dd className="mt-1 text-2xl font-tech font-semibold text-white tabular-nums">{kpi.val}</dd>
            <dd className="text-[11px] text-neutral-500">{kpi.sub}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
