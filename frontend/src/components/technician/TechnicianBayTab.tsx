/** Bay status cards (static demo values; no telemetry API yet). */
export const TechnicianBayTab = () => (
  <section aria-label="Bay status" className="grid grid-cols-1 md:grid-cols-3 gap-4">
    <div className="p-5 rounded-xl bg-[#121214] border border-white/[0.06] space-y-1">
      <span className="text-xs text-neutral-500">Active bay</span>
      <p className="text-xl font-semibold text-white font-tech">Bay 01 - Diagnostics</p>
      <p className="text-xs text-emerald-400">Hydraulic lift calibrated · OBD online</p>
    </div>
    <div className="p-5 rounded-xl bg-[#121214] border border-white/[0.06] space-y-1">
      <span className="text-xs text-neutral-500">Shift elapsed</span>
      <p className="text-xl font-semibold text-white font-tech">5 hrs 20 mins</p>
      <p className="text-xs text-neutral-400">Scheduled 09:00 AM - 06:30 PM</p>
    </div>
    <div className="p-5 rounded-xl bg-[#121214] border border-white/[0.06] space-y-1">
      <span className="text-xs text-neutral-500">Quality pass rate</span>
      <p className="text-xl font-semibold text-[#ff5500] font-tech">99.2%</p>
      <p className="text-xs text-neutral-400">No customer returns in the last 90 days</p>
    </div>
  </section>
);
