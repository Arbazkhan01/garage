import { Search, Filter, Eye, BarChart3, Download } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminReportsTab = ({ m }: { m: AdminDashboardModel }) => {
  const { serviceHistory, setSelectedHistoryRecord, historySearch, setHistorySearch, historyBrandFilter, setHistoryBrandFilter, filteredServiceHistory, handleExportHistoryCSV } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#ff5500]" />
            Workshop Service History & Fleet Analytics
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            Centralized registry of delivered work orders, parts consumed, technician allocations, and customer recall milestones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportHistoryCSV}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-tech text-xs transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Historical Analytics Mini Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-black/40 border border-white/10">
          <span className="text-[11px] font-tech text-neutral-400 block">Total Work Orders</span>
          <span className="text-2xl font-bold font-mono text-white mt-1 block">{serviceHistory.length}</span>
          <span className="text-[11px] text-emerald-400">100% Quality Inspected</span>
        </div>

        <div className="p-4 rounded-xl bg-black/40 border border-white/10">
          <span className="text-[11px] font-tech text-neutral-400 block">Historical Turnover</span>
          <span className="text-2xl font-bold font-mono text-white mt-1 block">
            ₹{serviceHistory.reduce((acc, r) => acc + r.totalCost, 0).toLocaleString('en-IN')}
          </span>
          <span className="text-[11px] text-neutral-400">Excl. GST adjustments</span>
        </div>

        <div className="p-4 rounded-xl bg-black/40 border border-white/10">
          <span className="text-[11px] font-tech text-neutral-400 block">Average Ticket Size</span>
          <span className="text-2xl font-bold font-mono text-amber-400 mt-1 block">
            ₹{serviceHistory.length > 0 ? Math.round(serviceHistory.reduce((acc, r) => acc + r.totalCost, 0) / serviceHistory.length).toLocaleString('en-IN') : 0}
          </span>
          <span className="text-[11px] text-neutral-400">Per vehicle work order</span>
        </div>

        <div className="p-4 rounded-xl bg-black/40 border border-white/10">
          <span className="text-[11px] font-tech text-neutral-400 block">Active Warranties</span>
          <span className="text-2xl font-bold font-mono text-emerald-400 mt-1 block">
            {serviceHistory.filter((r) => !r.warrantyPeriod || r.warrantyPeriod.includes('12')).length}
          </span>
          <span className="text-[11px] text-emerald-400">12 Mo OEM Guarantee</span>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
            placeholder="Search Reg#, Owner, Vehicle, Service, or Tech..."
            className="w-full bg-black/40 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-white/40"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-neutral-400" />
          <select
            value={historyBrandFilter}
            onChange={(e) => setHistoryBrandFilter(e.target.value)}
            className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-tech focus:outline-none focus:border-white/40"
          >
            <option value="all">All Vehicle Brands</option>
            <option value="BMW">BMW</option>
            <option value="Audi">Audi</option>
            <option value="Mercedes">Mercedes-Benz</option>
            <option value="Skoda">Skoda</option>
            <option value="Volkswagen">Volkswagen</option>
            <option value="Hyundai">Hyundai</option>
            <option value="Tata">Tata</option>
          </select>
        </div>
      </div>

      {/* Service History Records Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-400 font-tech">
              <th className="py-3 px-3">Date</th>
              <th className="py-3 px-3">Vehicle Details</th>
              <th className="py-3 px-3">Customer Contact</th>
              <th className="py-3 px-3">Service Scope</th>
              <th className="py-3 px-3">Odometer</th>
              <th className="py-3 px-3">Technician</th>
              <th className="py-3 px-3 text-right">Turnover</th>
              <th className="py-3 px-3 text-center">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filteredServiceHistory.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-neutral-500 font-tech">
                  No matching historical service records found.
                </td>
              </tr>
            ) : (
              filteredServiceHistory.map((rec) => (
                <tr key={rec.id} className="hover:bg-white/5 transition-colors">
                  <td className="py-3.5 px-3 text-white font-tech font-bold">{rec.date}</td>
                  <td className="py-3.5 px-3">
                    <strong className="text-white block">{rec.vehicleDetails}</strong>
                    <span className="text-amber-400 font-mono text-[11px] font-bold">{rec.vehicleRegNumber}</span>
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="text-neutral-200 block">{rec.customerName}</span>
                    <span className="text-neutral-400 font-mono text-[11px]">{rec.customerPhone}</span>
                  </td>
                  <td className="py-3.5 px-3 text-neutral-300">
                    <span>{rec.serviceType}</span>
                    {rec.partsReplaced && rec.partsReplaced.length > 0 && (
                      <span className="text-[11px] text-neutral-500 block font-mono">
                        {rec.partsReplaced.length} OEM parts replaced
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-3 font-mono text-neutral-300">
                    {rec.odometer.toLocaleString('en-IN')} KM
                  </td>
                  <td className="py-3.5 px-3 text-neutral-300">{rec.technicianName}</td>
                  <td className="py-3.5 px-3 text-right font-mono font-bold text-white">
                    ₹{rec.totalCost.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <button
                      onClick={() => setSelectedHistoryRecord(rec)}
                      className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 hover:text-white text-[#ff5500] font-tech text-xs transition-all inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Audit</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
