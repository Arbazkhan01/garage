import { useState } from 'react';
import { Archive, Car, Pencil, Plus, RotateCcw } from 'lucide-react';
import type { ServiceBay } from '../../types';
import { AdminService } from '../../services/adminService';
import { reportError, showToast } from '../../services/apiClient';
import { type AdminDashboardModel } from './useAdminDashboard';
import { AdminBayEditorModal } from './AdminBayEditorModal';
import { ghostBtn, primaryBtn } from './catalogUi';

export const AdminBaysTab = ({ m }: { m: AdminDashboardModel }) => {
  const { allowed, navigate, bays, handleToggleBayStatus } = m;
  const [editing, setEditing] = useState<ServiceBay | 'new' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const active = bays.filter((b) => b.active !== false);
  const retired = bays.filter((b) => b.active === false);

  const act = async (bay: ServiceBay, retire: boolean) => {
    if (retire && !window.confirm(`Retire ${bay.name}? Upcoming bookings in it move to other bays, and each time slot takes one booking fewer.`)) return;
    setBusy(bay.id);
    try {
      await (retire ? AdminService.retireBay(bay.id) : AdminService.restoreBay(bay.id));
      showToast(retire ? `${bay.name} retired` : `${bay.name} is back in use`);
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="sr-only">Workshop bays</h2>
        <span className="text-xs text-neutral-400 tabular-nums">
          {active.filter((b) => b.status === 'occupied').length} of {active.length} bays occupied · up to {active.length} bookings per time slot
        </span>
        {allowed.workshopSetup && (
          <button type="button" onClick={() => setEditing('new')} className={`${primaryBtn} flex items-center gap-1.5`}>
            <Plus aria-hidden="true" className="w-4 h-4" /> Add bay
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {active.map((bay) => (
          <div
            key={bay.id}
            className={`p-6 rounded-xl border transition-all flex flex-col justify-between space-y-4 ${
              bay.status === 'occupied' ? 'bg-[#1c1c1c] border-[#ff5500]/40 shadow-lg' : 'bg-black/30 border-white/10'
            }`}
          >
            <div>
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-tech font-bold text-neutral-400">{bay.type}</span>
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

              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-lg text-white">{bay.name}</h3>
                {allowed.workshopSetup && (
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => setEditing(bay)} className={ghostBtn} aria-label={`Edit ${bay.name}`}>
                      <Pencil aria-hidden="true" className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => act(bay, true)} disabled={busy === bay.id || bay.status === 'occupied'}
                      className={ghostBtn} aria-label={`Retire ${bay.name}`}
                      title={bay.status === 'occupied' ? 'A car is in this bay' : 'Retire this bay'}>
                      <Archive aria-hidden="true" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {bay.status === 'occupied' ? (
                <div className="mt-3 p-3 rounded-xl bg-black/40 border border-white/5 space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 text-neutral-200 font-medium">
                    <Car className="w-3.5 h-3.5 text-[#ff5500]" />
                    <span>{bay.vehicleModel || 'Vehicle not recorded'}</span>
                  </div>
                  <p className="text-neutral-400 font-mono text-[11px]">Booking: {bay.currentBookingId || '—'}</p>
                  <p className="text-neutral-400 text-[11px]">Lead: {bay.technicianName || 'Unassigned'}</p>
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

      {retired.length > 0 && (
        <section aria-labelledby="retired-bays" className="space-y-2">
          <h3 id="retired-bays" className="font-tech text-xs font-semibold text-neutral-400">Retired bays</h3>
          <ul className="flex flex-wrap gap-2">
            {retired.map((bay) => (
              <li key={bay.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-black/30 border border-white/[0.06] text-xs text-neutral-400">
                {bay.name} · {bay.type}
                {allowed.workshopSetup && (
                  <button type="button" onClick={() => act(bay, false)} disabled={busy === bay.id} className={`${ghostBtn} flex items-center gap-1`}>
                    <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" /> Bring back
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && <AdminBayEditorModal bay={editing === 'new' ? null : editing} bays={bays} onClose={() => setEditing(null)} />}
    </div>
  );
};
