import { COMPREHENSIVE_SERVICES } from '../../data/pricingData';
import { VEHICLE_DATABASE } from '../../data/vehicleData';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminPricingTab = ({ m }: { m: AdminDashboardModel }) => {
  const { calcBrand, setCalcBrand, calcModel, setCalcModel, calcService, setCalcService, calculatedTestPrice } = m;
  return (
    <div className="space-y-6">
      <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
        <h2 className="sr-only">Pricing</h2>
        <p className="text-xs text-neutral-400">
          Price = segment base (Economy / Premium / Luxury) × trim multiplier + parts + labour + add-ons + 18% GST.
        </p>

        {/* Live Pricing Test Sandbox */}
        <div className="p-4 sm:p-5 rounded-lg bg-black/30 border border-white/[0.06] space-y-4">
          <h3 className="font-tech text-sm font-semibold text-white">Price calculator</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label htmlFor="admin-brand" className="block font-tech text-neutral-400 mb-1">Brand</label>
              <select id="admin-brand"
                value={calcBrand}
                onChange={(e) => {
                  setCalcBrand(e.target.value);
                  const b = VEHICLE_DATABASE.find((item) => item.name === e.target.value);
                  if (b && b.models.length > 0) setCalcModel(b.models[0].name);
                }}
                className="w-full bg-[#141416] border border-white/10 rounded-xl p-3 text-white"
              >
                {VEHICLE_DATABASE.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name} ({b.category.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="admin-model" className="block font-tech text-neutral-400 mb-1">Model</label>
              <select id="admin-model"
                value={calcModel}
                onChange={(e) => setCalcModel(e.target.value)}
                className="w-full bg-[#141416] border border-white/10 rounded-xl p-3 text-white"
              >
                {VEHICLE_DATABASE.find((b) => b.name === calcBrand)?.models.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="admin-service-package" className="block font-tech text-neutral-400 mb-1">Service Package</label>
              <select id="admin-service-package"
                value={calcService}
                onChange={(e) => setCalcService(e.target.value)}
                className="w-full bg-[#141416] border border-white/10 rounded-xl p-3 text-white"
              >
                {COMPREHENSIVE_SERVICES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live Result Display */}
          <div className="mt-4 p-4 rounded-xl bg-white/5 border border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <span className="text-neutral-400 font-tech block">Computed Breakdown</span>
              <span className="text-white font-mono">
                Base: ₹{calculatedTestPrice.serviceBasePrice.toLocaleString('en-IN')} + Parts: ₹{calculatedTestPrice.partsEstimate.toLocaleString('en-IN')} + Labour: ₹{calculatedTestPrice.labourCharges.toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-neutral-400 font-tech block">GST @ 18%</span>
              <span className="text-white font-mono">₹{calculatedTestPrice.gstAmount.toLocaleString('en-IN')}</span>
            </div>
            <div className="text-right">
              <span className="text-[#ff5500] font-semibold block">Grand Total Output</span>
              <span className="text-2xl font-semibold text-[#ff5500] font-tech">
                ₹{calculatedTestPrice.grandTotal.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Base Rates Catalog */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-neutral-500 whitespace-nowrap">
                <th scope="col" className="py-2.5 px-3 font-medium">Service</th>
                <th scope="col" className="py-2.5 px-3 font-medium">Category</th>
                <th scope="col" className="py-2.5 px-3 font-medium text-right">Economy Base</th>
                <th scope="col" className="py-2.5 px-3 font-medium text-right">Premium Base</th>
                <th scope="col" className="py-2.5 px-3 font-medium text-right">Luxury Base</th>
                <th scope="col" className="py-2.5 px-3 font-medium text-center">Inspection Dependent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {COMPREHENSIVE_SERVICES.map((s) => (
                <tr key={s.id} className="hover:bg-white/5 transition-colors">
                  <td className="py-3 px-3 font-bold text-white">{s.title}</td>
                  <td className="py-3 px-3 text-neutral-400 font-tech">{s.category}</td>
                  <td className="py-3 px-3 text-right font-mono text-neutral-300">
                    ₹{s.basePriceEconomy.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-neutral-300">
                    ₹{s.basePricePremium.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-white font-bold">
                    ₹{s.basePriceLuxury.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {s.isInspectionDependent ? (
                      <span className="text-amber-400 text-[11px] font-tech font-bold px-2 py-0.5 rounded bg-amber-500/10">
                        Yes
                      </span>
                    ) : (
                      <span className="text-neutral-500 text-[11px] font-tech">Fixed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
