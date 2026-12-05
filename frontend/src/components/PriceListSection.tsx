import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Truck } from 'lucide-react';
import { useCatalog } from '../services/catalogStore';
import { VEHICLE_DATABASE } from '../data/vehicleData';
import { formatRupees } from '../config/serviceCatalog';
import { VehicleCategory } from '../types';

/** Services listed on the home page price list, in display order (catalogue ids). */
const LISTED_SERVICES = [
  'periodic-service',
  'general-service',
  'engine-oil-change',
  'ac-service',
  'ac-gas-refill',
  'brake-service',
  'wheel-alignment',
  'wheel-balancing',
  'computer-diagnostics',
  'interior-detailing',
  'exterior-detailing',
];

const CAR_CLASSES: { id: VehicleCategory; label: string; priceKey: 'basePriceEconomy' | 'basePricePremium' | 'basePriceLuxury' }[] = [
  { id: 'economy', label: 'Small & family cars', priceKey: 'basePriceEconomy' },
  { id: 'premium', label: 'Premium cars', priceKey: 'basePricePremium' },
  { id: 'luxury', label: 'Luxury cars', priceKey: 'basePriceLuxury' },
];

const brandsIn = (category: VehicleCategory) =>
  VEHICLE_DATABASE.filter((b) => b.category === category).map((b) => b.name).join(', ');

/** Home page price list: starting prices per car class, from the live catalogue (bundled prices before it loads). */
export const PriceListSection: React.FC = () => {
  const { services, pickupDropPrices } = useCatalog();
  const [carClass, setCarClass] = useState(CAR_CLASSES[0]);

  const rows = LISTED_SERVICES.map((id) => services.find((s) => s.id === id)).filter(
    (s): s is NonNullable<typeof s> => Boolean(s && s[carClass.priceKey]),
  );

  return (
    <section id="prices" className="relative py-16 sm:py-24 lg:py-32 bg-[#0b0b0c] border-t border-white/5">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="flex items-center justify-center gap-3 mb-5">
            <span className="w-7 h-px bg-[#ff5500]" />
            <span className="eyebrow">Price list</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-display font-black text-white tracking-tight">Know the price before you come</h2>
          <p className="text-sm lg:text-base sm:text-base text-neutral-400 mt-3">
            Starting prices for each type of car. If your car needs extra parts, we show you and tell you the price before we fit them.
          </p>
        </div>

        <div role="group" aria-label="Car type" className="flex flex-wrap justify-center gap-2 mb-3">
          {CAR_CLASSES.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={carClass.id === c.id}
              onClick={() => setCarClass(c)}
              className={`px-4 py-2 rounded-full text-xs font-tech font-bold uppercase tracking-wider border transition-colors ${
                carClass.id === c.id
                  ? 'bg-[#ff5500] border-[#ff5500] text-white'
                  : 'border-white/15 text-neutral-300 hover:text-white hover:border-white/40'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-neutral-500 mb-8">{brandsIn(carClass.id)}</p>

        <ul className="rounded-2xl border border-white/10 bg-[#141416] divide-y divide-white/8">
          {rows.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4">
              <div className="min-w-0">
                <span className="block text-sm sm:text-base font-semibold text-white">{s.title}</span>
                <span className="block text-xs text-neutral-400 mt-0.5">{s.duration}</span>
              </div>
              <span className="shrink-0 text-right">
                <span className="block text-xs uppercase tracking-wider text-neutral-500">From</span>
                <span className="text-base sm:text-lg font-tech font-bold text-white">{formatRupees(s[carClass.priceKey]!)}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <p className="flex items-center gap-2 text-neutral-300">
            <Truck className="w-4 h-4 text-[#ff5500] shrink-0" />
            Pickup & drop from your home: {formatRupees(pickupDropPrices.pickup_and_drop)} (pickup only {formatRupees(pickupDropPrices.pickup_only)})
          </p>
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 text-[#ff6a1a] hover:text-white font-semibold transition-colors"
          >
            Exact price for your car model <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
};
