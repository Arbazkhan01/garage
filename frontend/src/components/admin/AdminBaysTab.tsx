import { Car } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminBaysTab = ({ m }: { m: AdminDashboardModel }) => {
  const { navigate, bays, handleToggleBayStatus } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex justify-between items-center border-b border-white/10 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">Workshop Bays Floorplan ({BRAND_INFO.area} Facility)</h3>
          <p className="text-xs text-neutral-400">
            Live status of all 6 dedicated hydraulic lift & diagnostic bays.
          </p>
        </div>
        <span className="text-xs font-tech text-neutral-400">
          Occupied: {bays.filter((b) => b.status === 'occupied').length} / {bays.length}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {bays.map((bay) => (
          <div
            key={bay.id}
            className={`p-6 rounded-2xl border transition-all flex flex-col justify-between space-y-4 ${
              bay.status === 'occupied'
                ? 'bg-[#1c1c1c] border-[#ff5500]/40 shadow-lg'
                : 'bg-black/30 border-white/10 opacity-70'
            }`}
          >
            <div>
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-tech font-bold text-neutral-400">
                  {bay.type}
                </span>
                <button
                  onClick={() => handleToggleBayStatus(bay.id)}
                  className={`text-[11px] font-tech font-bold px-2.5 py-0.5 rounded-full ${
                    bay.status === 'occupied'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  }`}
                >
                  {bay.status === 'occupied' ? 'Occupied' : 'Available'} · toggle
                </button>
              </div>

              <h4 className="font-semibold text-lg text-white">{bay.name}</h4>

              {bay.status === 'occupied' ? (
                <div className="mt-3 p-3 rounded-xl bg-black/40 border border-white/5 space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 text-neutral-200 font-medium">
                    <Car className="w-3.5 h-3.5 text-[#ff5500]" />
                    <span>{bay.vehicleModel || 'Vehicle not recorded'}</span>
                  </div>
                  <p className="text-neutral-400 font-mono text-[11px]">
                    Booking: {bay.currentBookingId || '—'}
                  </p>
                  <p className="text-neutral-400 text-[11px]">
                    Lead: {bay.technicianName || 'Unassigned'}
                  </p>
                </div>
              ) : (
                <div className="mt-3 p-4 rounded-xl bg-white/5 border border-dashed border-white/10 text-center text-xs text-neutral-500">
                  Bay Ready For Vehicle Check-in
                </div>
              )}
            </div>

            {bay.currentBookingId && (
              <button
                onClick={() => navigate(`/service/${bay.currentBookingId}`)}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-tech text-xs transition-colors"
              >
                View Active Bay Job
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
