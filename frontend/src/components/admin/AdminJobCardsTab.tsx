import { FileText, Eye } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminJobCardsTab = ({ m }: { m: AdminDashboardModel }) => {
  const { setActiveTab, jobCards, setSelectedJobCard, handleUpdateJobCardStatus } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#ff5500]" />
            <h3 className="text-xl font-bold text-white">Workshop Job Cards & Work Orders</h3>
          </div>
          <p className="text-xs text-neutral-400 mt-0.5">
            Manage live technician execution, parts requisition, and customer additional work approvals.
          </p>
        </div>
        <span className="text-xs font-mono px-3 py-1 rounded bg-amber-400/10 text-amber-400 border border-amber-400/20 font-bold">
          Total Active: {jobCards.filter((j) => j.jobStatus !== 'COMPLETED' && j.jobStatus !== 'CANCELLED').length} Cards
        </span>
      </div>

      {jobCards.length === 0 ? (
        <div className="py-16 text-center space-y-3">
          <FileText className="w-12 h-12 text-neutral-500 mx-auto" />
          <h4 className="text-lg font-bold text-white">No Job Cards Generated Yet</h4>
          <p className="text-xs text-neutral-400 max-w-md mx-auto">
            Go to the "Bookings" tab and click "+ Job Card" on any booking to generate a full workshop work order.
          </p>
          <button
            onClick={() => setActiveTab('bookings')}
            className="px-4 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-xs transition-colors"
          >
            Go to Bookings
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-neutral-400 font-tech">
                <th className="py-3 px-3">Job Card #</th>
                <th className="py-3 px-3">Customer & Contact</th>
                <th className="py-3 px-3">Vehicle</th>
                <th className="py-3 px-3">Assigned Tech</th>
                <th className="py-3 px-3">Bay</th>
                <th className="py-3 px-3">Status Pipeline</th>
                <th className="py-3 px-3 text-right">Parts + Labour</th>
                <th className="py-3 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {jobCards.map((jc) => {
                const totalParts = (jc.partsRequired || []).reduce((sum, p) => sum + (p.total || p.unitPrice * p.quantity), 0);
                const totalLabour = (jc.labour || []).reduce((sum, l) => sum + (l.total || l.ratePerHour * l.hours), 0);
                const totalAddl = (jc.additionalWork || [])
                  .filter((w) => w.status === 'approved')
                  .reduce((sum, w) => sum + w.partsCost + w.labourCost + (w.gst || 0), 0);
                const totalCost = totalParts + totalLabour + totalAddl;

                return (
                  <tr key={jc.id} className="hover:bg-white/5 transition-colors">
                    <td className="py-3.5 px-3">
                      <span className="font-mono font-bold text-amber-400 block">{jc.jobCardNumber}</span>
                      <span className="text-[11px] text-neutral-500 font-tech">Ref: {jc.bookingId}</span>
                    </td>
                    <td className="py-3.5 px-3">
                      <strong className="text-white block">{jc.customerName}</strong>
                      <span className="text-neutral-400 text-[11px] font-mono">{jc.customerPhone}</span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="text-white block font-medium">
                        {jc.vehicleBrand} {jc.vehicleModel}
                      </span>
                      <span className="text-neutral-400 text-[11px] font-mono">{jc.vehicleRegNumber}</span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="text-white font-tech text-xs block">{jc.assignedTechnicianName}</span>
                      <span className="text-[11px] text-neutral-500">ID: {jc.assignedTechnicianId}</span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-black/60 border border-white/10 font-mono text-white text-[11px]">
                        {jc.serviceBay}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <select
                        value={jc.jobStatus}
                        onChange={(e) => handleUpdateJobCardStatus(jc.id, e.target.value)}
                        className="bg-black/60 border border-white/10 rounded px-2 py-1 text-white font-tech text-[11px] font-bold"
                      >
                        <option value="OPEN">Open</option>
                        <option value="VEHICLE_RECEIVED">Vehicle Received</option>
                        <option value="INSPECTION">Inspection</option>
                        <option value="DIAGNOSIS">Diagnosis</option>
                        <option value="APPROVAL_PENDING">Approval Pending</option>
                        <option value="WORK_IN_PROGRESS">Work In Progress</option>
                        <option value="QUALITY_CHECK">Quality Check</option>
                        <option value="READY_FOR_DELIVERY">Ready For Delivery</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-bold text-white">
                      ₹{totalCost.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <button
                        onClick={() => setSelectedJobCard(jc)}
                        className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-tech text-[11px] flex items-center gap-1 mx-auto"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Details</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
