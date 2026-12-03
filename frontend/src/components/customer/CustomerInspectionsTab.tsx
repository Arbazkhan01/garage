import { BRAND_INFO } from '../../data/automotiveData';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerInspectionsTab = ({ m }: { m: CustomerDashboardModel }) => {
  return (
    <div className="space-y-6">
      <div className="bg-[#141416] border border-white/10 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="text-xs font-tech font-bold text-[#ff5500]">
              Digital Vehicle Inspection (DVI)
            </span>
            <h3 className="text-xl font-bold text-white mt-1">Multi-Point Diagnostic Health Report</h3>
            <p className="text-xs text-neutral-400">
              Certified garage inspection by {BRAND_INFO.shortName} Master Technicians using OEM OBD-II diagnostic tools.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-tech font-bold text-xs">
              Overall Health: 92% (Pass)
            </span>
          </div>
        </div>

        {/* DVI 13-Point Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          {[
            { title: 'Engine Oil & Viscosity', status: 'pass', desc: '0W-40 Motul 300V fresh level optimal', color: 'emerald' },
            { title: 'Front Brake Pads (Brembo)', status: 'warning', desc: '4.2mm remaining (Recommend replacement at 3mm)', color: 'amber' },
            { title: 'Rear Brake Pads & Discs', status: 'pass', desc: '7.8mm remaining, rotors runout within 0.03mm', color: 'emerald' },
            { title: 'Battery State of Health (SoH)', status: 'pass', desc: '12.6V resting, 94% cold cranking capacity (CCA)', color: 'emerald' },
            { title: 'Suspension & Bushings', status: 'pass', desc: 'No hydraulic strut leakage, bushings intact', color: 'emerald' },
            { title: 'Tyre Tread & Alignment', status: 'warning', desc: 'Front tyres 3.8mm, minor toe-in angle deviation', color: 'amber' },
            { title: 'Cooling System & Radiator', status: 'pass', desc: '50/50 G13 coolant mix tested to -35°C, no leaks', color: 'emerald' },
            { title: 'Transmission Fluid & DSG', status: 'pass', desc: 'Shift adaptation normal, fluid clarity good', color: 'emerald' },
            { title: 'Air Conditioning & Cabin Filter', status: 'pass', desc: 'Vent temperature 6.2°C at idle, filter clean', color: 'emerald' },
            { title: 'Steering & Tie Rods', status: 'pass', desc: 'Zero rack play, electric power steering calibrated', color: 'emerald' },
            { title: 'OBD-II Electronics Scan', status: 'pass', desc: '0 Active DTC fault codes stored in ECU/TCU/ABS', color: 'emerald' },
            { title: 'Underbody & Exhaust Lines', status: 'pass', desc: 'Cat-back heat shields fastened, no corrosion', color: 'emerald' }
          ].map((item, idx) => (
            <div key={idx} className="bg-black/30 border border-white/5 rounded-xl p-4 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2 mb-2">
                <span className="font-bold text-white text-sm">{item.title}</span>
                <span
                  className={`text-[11px] font-tech font-bold px-2 py-0.5 rounded border ${
                    item.status === 'pass'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  }`}
                >
                  {item.status}
                </span>
              </div>
              <p className="text-xs text-neutral-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
