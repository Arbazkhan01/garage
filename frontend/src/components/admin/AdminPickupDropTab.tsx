import { Truck } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminPickupDropTab = ({ m }: { m: AdminDashboardModel }) => {
  const { pickupRequests, setDriverModalRequest, handleAdvancePickupStatus } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-[#ff5500]" />
            <h3 className="text-xl font-bold text-white">Valet Pickup & Doorstep Delivery Logistics</h3>
          </div>
          <p className="text-xs text-neutral-400 mt-0.5">
            Real-time pickup & drop dispatch across {BRAND_INFO.city} ({BRAND_INFO.serviceAreas.filter((a) => a !== BRAND_INFO.city).join(', ')}).
          </p>
        </div>
        <span className="text-xs font-mono px-3 py-1 rounded bg-white/5 text-neutral-300 border border-white/10">
          Total Dispatches: {pickupRequests.length}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-400 font-tech">
              <th className="py-3 px-3">Request ID</th>
              <th className="py-3 px-3">Vehicle Details</th>
              <th className="py-3 px-3">Customer & Location</th>
              <th className="py-3 px-3">Date & Slot</th>
              <th className="py-3 px-3">Assigned Driver</th>
              <th className="py-3 px-3">Pipeline Status</th>
              <th className="py-3 px-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {pickupRequests.map((req) => (
              <tr key={req.id} className="hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-3">
                  <span className="font-mono font-bold text-white block">{req.id}</span>
                  <span className="text-[11px] text-neutral-500">Booking: {req.bookingId}</span>
                </td>
                <td className="py-3.5 px-3">
                  <strong className="text-white block">{req.vehicleInfo}</strong>
                </td>
                <td className="py-3.5 px-3">
                  <strong className="text-white block">{req.customerName}</strong>
                  <span className="text-neutral-400 text-[11px] block">{req.pickupAddress}</span>
                  <span className="text-neutral-500 text-[11px] font-mono">{req.customerPhone}</span>
                </td>
                <td className="py-3.5 px-3 font-mono text-neutral-300">
                  <div>{req.date}</div>
                  <div className="text-neutral-500 text-[11px]">{req.time}</div>
                </td>
                <td className="py-3.5 px-3">
                  {req.driverName ? (
                    <div>
                      <span className="text-white font-bold block">{req.driverName}</span>
                      <span className="text-[11px] font-mono text-neutral-400">{req.driverPhone}</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDriverModalRequest(req)}
                      className="px-2 py-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30 font-tech text-[11px] font-bold"
                    >
                      + Assign Driver
                    </button>
                  )}
                </td>
                <td className="py-3.5 px-3">
                  <span className="px-2 py-0.5 rounded bg-black/60 border border-white/10 font-tech text-[11px] font-bold text-white">
                    {req.status.replace(/_/g, ' ')}
                  </span>
                </td>
                <td className="py-3.5 px-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button
                      onClick={() => setDriverModalRequest(req)}
                      className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-neutral-300 font-tech text-[11px] border border-white/10"
                    >
                      Reassign
                    </button>
                    {req.status !== 'DELIVERED' && (
                      <button
                        onClick={() => {
                          const nextMap: Record<string, any> = {
                            REQUESTED: 'DRIVER_ASSIGNED',
                            DRIVER_ASSIGNED: 'DRIVER_EN_ROUTE',
                            DRIVER_EN_ROUTE: 'VEHICLE_PICKED_UP',
                            VEHICLE_PICKED_UP: 'AT_WORKSHOP',
                            AT_WORKSHOP: 'READY_FOR_DROP',
                            READY_FOR_DROP: 'DELIVERED'
                          };
                          handleAdvancePickupStatus(req.id, nextMap[req.status] || 'DELIVERED');
                        }}
                        className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 font-tech text-[11px] font-bold border border-emerald-500/30"
                      >
                        Advance ➔
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
