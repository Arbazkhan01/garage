import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowUpRight, Truck } from 'lucide-react';
import { BRAND_INFO, SERVICES_DATA } from '../../data/automotiveData';
import { useCatalog } from '../../services/catalogStore';
import { findArea, servicePath } from '../../config/seoRoutes';
import { AreaLinks, LocalCta } from './LocalCta';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/**
 * /car-service/:area: one page per entry in `serviceAreas` (site.config.ts).
 * Tip: pages that only swap the area name rank poorly. Add something genuinely local per area
 * (travel time, landmarks, a real job you did there) once you have it.
 */
export const AreaPage: React.FC = () => {
  const { areaSlug } = useParams();
  const area = findArea(areaSlug);
  const { pickupDropPrices } = useCatalog();
  if (!area) return <Navigate to="/services" replace />;

  const isCity = area.name.toLowerCase() === BRAND_INFO.city.toLowerCase();
  const isHome = BRAND_INFO.area.toLowerCase().includes(area.name.toLowerCase());
  const place = isCity ? BRAND_INFO.city : `${area.name}, ${BRAND_INFO.city}`;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-28">
      <header className="max-w-3xl mb-14">
        <div className="flex items-center gap-3 mb-5">
          <span className="w-7 h-px bg-[#ff5500]" />
          <span className="eyebrow">{BRAND_INFO.name}</span>
        </div>
        <h1 className="text-4xl sm:text-6xl text-white leading-[1.05] mb-6">Car service & repair in {place}</h1>
        <p className="text-base sm:text-lg text-neutral-300 leading-relaxed">
          {isHome || isCity
            ? `${BRAND_INFO.name} is an independent car workshop in ${BRAND_INFO.locality}. `
            : `${BRAND_INFO.name} is an independent car workshop in ${BRAND_INFO.locality}, serving car owners in ${area.name}. `}
          Periodic servicing, diagnostics, AC, brakes, electricals and detailing, with an itemised quote you approve
          before any work starts.
        </p>
      </header>

      {!isHome && (
        <div className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-5 mb-14 max-w-3xl">
          <Truck className="w-6 h-6 text-[#ff6a1a] shrink-0" />
          <p className="text-sm text-neutral-300 leading-relaxed">
            <strong className="text-white">Coming from {area.name}?</strong> Drive in to our {BRAND_INFO.area} workshop, or
            add pickup & drop when you book online (pickup only {inr(pickupDropPrices.pickup_only)}, pickup and
            drop {inr(pickupDropPrices.pickup_and_drop)}).
          </p>
        </div>
      )}

      <section aria-labelledby="area-services-heading">
        <h2 id="area-services-heading" className="text-2xl text-white mb-6">
          Services for cars in {area.name}
        </h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-px bg-white/10 border border-white/10 rounded-2xl overflow-hidden">
          {SERVICES_DATA.map((s) => (
            <li key={s.id} className="bg-[#0b0b0c]">
              <Link to={servicePath(s.id)} className="group flex h-full flex-col gap-2 p-6 hover:bg-white/[0.03] transition-colors">
                <span className="flex items-center justify-between gap-4">
                  <span className="text-white font-semibold">{s.title}</span>
                  <ArrowUpRight className="w-4 h-4 text-neutral-500 group-hover:text-[#ff6a1a]" />
                </span>
                <span className="text-sm text-neutral-400">{s.shortDesc}</span>
                <span className="text-sm text-neutral-300 mt-auto pt-2">
                  {s.priceEstimate} · {s.duration}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <LocalCta heading={`Book your car service in ${area.name}`} />

      <AreaLinks exclude={area.slug} />
    </div>
  );
};
