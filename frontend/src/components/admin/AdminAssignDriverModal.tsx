import { Truck } from 'lucide-react';
import { type AdminDashboardModel, OUTSIDE_DRIVER } from './useAdminDashboard';

export const AdminAssignDriverModal = ({ m }: { m: AdminDashboardModel }) => {
  const { driverModalRequest, setDriverModalRequest, driverDialogRef, driverName, setDriverName, driverPhone, setDriverPhone, handleAssignDriverSubmit, driverUserId, setDriverUserId, teamDrivers } = m;
  const outside = driverUserId === OUTSIDE_DRIVER;
  if (!driverModalRequest) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={driverDialogRef} role="dialog" aria-modal="true" aria-labelledby="driver-dialog-title" tabIndex={-1} className="bg-[#141416] border border-white/15 rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-[#ff5500]" />
            <h3 id="driver-dialog-title" className="font-bold text-lg text-white">Assign Valet Chauffeur</h3>
          </div>
          <button aria-label="Close" onClick={() => setDriverModalRequest(null)} className="text-neutral-400 hover:text-white">
            ✕
          </button>
        </div>

        <form onSubmit={handleAssignDriverSubmit} className="space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1">
            <span className="text-[11px] font-tech text-neutral-400">Customer & Destination</span>
            <strong className="text-white block">{driverModalRequest.customerName}</strong>
            <p className="text-neutral-400 text-[11px]">{driverModalRequest.pickupAddress}</p>
            <span className="text-amber-400 font-mono text-[11px] block mt-1">
              Vehicle: {driverModalRequest.vehicleInfo} • Slot: {driverModalRequest.date} ({driverModalRequest.time})
            </span>
          </div>

          <div>
            <label htmlFor="admin-driver-account" className="block font-tech text-neutral-400 mb-1">Driver</label>
            <select
              id="admin-driver-account"
              value={driverUserId}
              onChange={(e) => setDriverUserId(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            >
              {teamDrivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.phone} · {d.openTrips} open trip{d.openTrips === 1 ? '' : 's'}
                </option>
              ))}
              <option value={OUTSIDE_DRIVER}>Someone else (not on the team)</option>
            </select>
            {teamDrivers.length === 0 && (
              <p className="mt-1 text-[11px] text-neutral-500">No driver logins yet. Add one in Staff &amp; access so they get the trip on their phone.</p>
            )}
          </div>

          {outside && <>
          <div>
            <label htmlFor="admin-chauffeur-driver-name" className="block font-tech text-neutral-400 mb-1">Chauffeur / Driver Name</label>
            <input id="admin-chauffeur-driver-name"
              type="text"
              required
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              placeholder="e.g. Sanjay Patil"
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            />
          </div>

          <div>
            <label htmlFor="admin-driver-phone-number" className="block font-tech text-neutral-400 mb-1">Driver Phone Number</label>
            <input id="admin-driver-phone-number"
              type="text"
              required
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              placeholder="+91 98XXX XXXXX"
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            />
          </div>
          </>}

          <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDriverModalRequest(null)}
              className="px-4 py-2 rounded-xl bg-white/5 text-neutral-300 font-tech"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors"
            >
              Confirm & Dispatch
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
