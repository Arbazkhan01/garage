import { Car } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminBaysTab = ({ m }: { m: AdminDashboardModel }) => {
  const { allowed, navigate, bays, handleToggleBayStatus } = m;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="sr-only">Workshop bays</h2>
        <span className="text-xs text-neutral-400 tabular-nums">
          {bays.filter((b) => b.status === 'occupied').length} of {bays.length} bays occupied
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {bays.map((bay) => (
          <div
            key={bay.id}
            className={`p-6 rounded-xl border transition-all flex flex-col justify-between space-y-4 ${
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
                  disabled={!allowed.workshop}
                  className={`text-[11px] font-tech font-bold px-2.5 py-0.5 rounded-full ${
                    bay.status === 'occupied'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  }`}
                >
                  {bay.status === 'occupied' ? 'Occupied' : 'Available'}{allowed.workshop && ' · toggle'}
                </button>
              </div>

              <h3 className="font-semibold text-lg text-white">{bay.name}</h3>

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
