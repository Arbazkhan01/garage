import { Truck } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminPickupDropTab = ({ m }: { m: AdminDashboardModel }) => {
  const { allowed, pickupRequests, setDriverModalRequest, handleAdvancePickupStatus } = m;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="sr-only">Pickup & drop</h2>
        <span className="text-xs text-neutral-400 tabular-nums">{pickupRequests.length} requests</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-500 whitespace-nowrap">
              <th scope="col" className="py-2.5 px-3 font-medium">Request ID</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Vehicle Details</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Customer & Location</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Date & Slot</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Assigned Driver</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Pipeline Status</th>
              <th scope="col" className="py-2.5 px-3 font-medium text-center">Action</th>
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
                  ) : allowed.pickup ? (
                    <button
                      onClick={() => setDriverModalRequest(req)}
                      className="px-2 py-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30 font-tech text-[11px] font-bold"
                    >
                      + Assign Driver
                    </button>
                  ) : (
                    <span className="text-neutral-500">Not assigned</span>
                  )}
                </td>
                <td className="py-3.5 px-3">
                  <span className="px-2 py-0.5 rounded bg-black/60 border border-white/10 font-tech text-[11px] font-bold text-white">
                    {req.status.replace(/_/g, ' ')}
                  </span>
                </td>
                <td className="py-3.5 px-3 text-center">
                  {allowed.pickup && <div className="flex items-center justify-center gap-1">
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
                  </div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
