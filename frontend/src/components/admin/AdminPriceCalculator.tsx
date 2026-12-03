import { useState } from 'react';
import { VEHICLE_DATABASE } from '../../data/vehicleData';
import { PricingService } from '../../services/pricingService';
import { type ServiceItem } from '../../types';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Check what a customer would pay for a car + service, using the live prices above. */
export const AdminPriceCalculator = ({ services }: { services: ServiceItem[] }) => {
  const [brand, setBrand] = useState('BMW');
  const [model, setModel] = useState('3 Series');
  const [serviceId, setServiceId] = useState('periodic-service');
  // Recomputed every render, so a saved price shows up here straight away.
  const price = PricingService.calculatePricing({ brandName: brand, modelName: model, serviceId, pickupDrop: 'garage_drop' });
  const select = 'w-full bg-[#141416] border border-white/10 rounded-xl p-3 text-white';

  return (
    <section aria-labelledby="price-calc" className="p-4 sm:p-5 rounded-lg bg-black/30 border border-white/[0.06] space-y-4">
      <h3 id="price-calc" className="font-tech text-sm font-semibold text-white">Price calculator</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div>
          <label htmlFor="admin-brand" className="block font-tech text-neutral-400 mb-1">Brand</label>
          <select id="admin-brand" value={brand} className={select}
            onChange={(e) => {
              setBrand(e.target.value);
              const b = VEHICLE_DATABASE.find((item) => item.name === e.target.value);
              if (b && b.models.length > 0) setModel(b.models[0].name);
            }}>
            {VEHICLE_DATABASE.map((b) => <option key={b.name} value={b.name}>{b.name} ({b.category.toUpperCase()})</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="admin-model" className="block font-tech text-neutral-400 mb-1">Model</label>
          <select id="admin-model" value={model} onChange={(e) => setModel(e.target.value)} className={select}>
            {VEHICLE_DATABASE.find((b) => b.name === brand)?.models.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="admin-service-package" className="block font-tech text-neutral-400 mb-1">Service</label>
          <select id="admin-service-package" value={serviceId} onChange={(e) => setServiceId(e.target.value)} className={select}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div>
          <span className="text-neutral-400 font-tech block">Breakdown</span>
          <span className="text-white font-mono">
            Base {inr(price.serviceBasePrice)} + Parts {inr(price.partsEstimate)} + Labour {inr(price.labourCharges)}
          </span>
        </div>
        <div>
          <span className="text-neutral-400 font-tech block">GST @ 18%</span>
          <span className="text-white font-mono">{inr(price.gstAmount)}</span>
        </div>
        <div className="text-right">
          <span className="text-[#ff5500] font-semibold block">Customer pays</span>
          <span className="text-2xl font-semibold text-[#ff5500] font-tech">{inr(price.grandTotal)}</span>
        </div>
      </div>
    </section>
  );
};
