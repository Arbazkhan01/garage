import { Car, Wrench, ChevronRight, ShieldCheck } from 'lucide-react';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerHistoryTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { navigate, serviceHistory, jobCards } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">Documented Maintenance History</h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Official certified workshop service records with parts replaced, technicians, and warranty tags.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-tech font-bold">
            {serviceHistory.length} Certified Records
          </span>
        </div>
      </div>

      {serviceHistory.length === 0 ? (
        <div className="text-center py-12 text-neutral-400">
          <Wrench className="w-12 h-12 text-neutral-600 mx-auto mb-3" />
          <p className="text-sm">No historical service records found.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {serviceHistory.map((rec) => {
            const bookingId = jobCards.find((j) => j.jobCardNumber === rec.jobCardNumber)?.bookingId;
            return (
            <div
              key={rec.id}
              className="bg-black/40 border border-white/10 rounded-xl p-5 hover:border-white/20 transition-all space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#ff5500]/10 border border-[#ff5500]/30 flex items-center justify-center text-[#ff5500]">
                    <Car className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-base text-white">{rec.vehicleName}</h4>
                    <span className="text-neutral-400 font-mono text-xs">{rec.vehicleReg}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:text-right">
                  <div>
                    <span className="text-xs font-tech text-neutral-400 block">Service Date</span>
                    <strong className="text-xs text-white font-tech">{rec.date}</strong>
                  </div>
                  <div className="h-6 w-px bg-white/10 hidden sm:block" />
                  <div>
                    <span className="text-xs font-tech text-neutral-400 block">Total Amount</span>
                    <strong className="text-sm font-mono font-bold text-white">₹{rec.totalCost.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[11px] font-tech text-neutral-500 block">Service Package</span>
                  <strong className="text-neutral-200">{rec.serviceType}</strong>
                </div>
                <div>
                  <span className="text-[11px] font-tech text-neutral-500 block">Odometer Reading</span>
                  <span className="font-mono text-neutral-300">{rec.odometer.toLocaleString('en-IN')} KM</span>
                </div>
                <div>
                  <span className="text-[11px] font-tech text-neutral-500 block">Assigned Technician</span>
                  <span className="text-neutral-300">{rec.technicianName}</span>
                </div>
              </div>

              {rec.partsUsed && rec.partsUsed.length > 0 && (
                <div className="pt-2 border-t border-white/5">
                  <span className="text-[11px] font-tech text-neutral-500 block mb-1.5">
                    OEM Parts Installed
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {rec.partsUsed.map((part, pIdx) => (
                      <span
                        key={pIdx}
                        className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[11px] font-mono text-neutral-300"
                      >
                        ✓ {part}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>12 Months / 20,000 km Warranty</span>
                </div>

                <div className="flex items-center gap-3">
                  {bookingId && <button
                    onClick={() => navigate(`/service/${bookingId}`)}
                    className="text-[#ff5500] hover:underline font-tech text-xs flex items-center gap-1"
                  >
                    <span>View Inspection & Invoice</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>}
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
