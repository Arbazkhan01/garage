import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, CheckCircle2, ChevronRight, Search, Car } from 'lucide-react';
import { useCatalog } from '../services/catalogStore';
import { VEHICLE_DATABASE } from '../data/vehicleData';
import { PricingService } from '../services/pricingService';
import { SERVICES_DATA } from '../data/automotiveData';
import { servicePath } from '../config/seoRoutes';
import { AreaLinks } from './seo/LocalCta';

export const ServicesPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'mechanical' | 'diagnostics' | 'detailing'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Estimator vehicle state
  // Most local customers drive these, so the list opens on Maruti Suzuki prices.
  const [selectedBrand, setSelectedBrand] = useState(VEHICLE_DATABASE[0].name);
  const [selectedModel, setSelectedModel] = useState(VEHICLE_DATABASE[0].models[0].name);

  // Bundled prices in the prerendered HTML, live ones after hydration.
  const catalog = useCatalog();

  const filteredServices = useMemo(() => {
    return catalog.services.filter((s) => {
      const matchesCategory = selectedCategory === 'all' || s.category === selectedCategory;
      const matchesSearch =
        s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.shortDesc.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery, catalog]);

  const selectCls =
    'bg-transparent border border-white/15 rounded-full px-4 py-2 text-sm text-white focus:outline-none focus:border-white/40';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-28">
      {/* Header */}
      <header className="max-w-2xl mb-14">
        <div className="flex items-center gap-3 mb-5">
          <span className="w-7 h-px bg-[#ff5500]" />
          <span className="eyebrow">Services & prices</span>
        </div>
        <h1 className="text-4xl sm:text-6xl text-white leading-[1.05] mb-5">Car services and prices</h1>
        <p className="text-base sm:text-lg text-neutral-400 leading-relaxed">
          Choose your car below to see the starting price of every service for your model.
        </p>
      </header>

      {/* Vehicle selector */}
      <div className="border-y border-white/10 py-6 flex flex-col md:flex-row md:items-center justify-between gap-5 mb-10">
        <div className="flex items-center gap-3 text-sm">
          <Car className="w-5 h-5 text-[#ff6a1a]" />
          <span className="text-neutral-400">Showing estimated pricing for</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedBrand}
            onChange={(e) => {
              setSelectedBrand(e.target.value);
              const b = VEHICLE_DATABASE.find((v) => v.name === e.target.value);
              if (b && b.models.length > 0) setSelectedModel(b.models[0].name);
            }}
            className={selectCls}
          >
            {VEHICLE_DATABASE.map((b) => (
              <option key={b.name} value={b.name} className="bg-[#141416]">
                {b.name} ({b.category})
              </option>
            ))}
          </select>
          <select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)} className={selectCls}>
            {VEHICLE_DATABASE.find((b) => b.name === selectedBrand)?.models.map((m) => (
              <option key={m.name} value={m.name} className="bg-[#141416]">
                {m.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => navigate('/book-service')}
            className="px-5 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors"
          >
            Book this car
          </button>
        </div>
      </div>

      {/* Filter and search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 mb-4">
        <div className="flex items-center gap-1 overflow-x-auto -mx-1 px-1">
          {(['all', 'mechanical', 'diagnostics', 'detailing'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full text-sm capitalize whitespace-nowrap transition-colors ${
                selectedCategory === cat ? 'bg-white text-black font-semibold' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-neutral-500 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search service name"
            className="w-full bg-transparent border border-white/15 rounded-full pl-11 pr-4 py-2 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-white/40"
          />
        </div>
      </div>

      {/* Service list */}
      <div className="divide-y divide-white/10 border-t border-white/10">
        {filteredServices.length === 0 && (
          <p className="py-16 text-center text-neutral-400 text-sm">No service matches your search.</p>
        )}
        {filteredServices.map((service) => {
          const priceDisplay = PricingService.getServicePriceDisplay(service.id, selectedBrand, selectedModel);
          return (
            <article
              key={service.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-x-10 gap-y-5 py-9 group"
            >
              <div className="lg:col-span-5">
                <div className="flex items-center gap-3 text-xs text-neutral-500 mb-2 capitalize">
                  <span>{service.category}</span>
                  <span className="w-1 h-1 rounded-full bg-neutral-600" />
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {service.duration}
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-semibold text-white mb-2">{service.title}</h3>
                <p className="text-sm text-neutral-400 leading-relaxed">{service.shortDesc}</p>
              </div>

              <ul className="lg:col-span-4 space-y-2 text-sm text-neutral-300">
                {service.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-[#ff6a1a] shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <div className="lg:col-span-3 flex lg:flex-col items-end lg:items-end justify-between lg:justify-start gap-4 lg:text-right">
                <div>
                  <span className="text-xs text-neutral-500 block mb-1">
                    For {selectedBrand} {selectedModel}
                  </span>
                  <span className="text-2xl font-semibold text-white">{priceDisplay.display}</span>
                  {service.isInspectionDependent && (
                    <span className="block text-xs text-amber-400/90 mt-1">Final price after inspection</span>
                  )}
                </div>
                <button
                  onClick={() => navigate('/book-service')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-white/25 hover:bg-white hover:text-black text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Book this service
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Links to the per-service landing pages */}
      <nav aria-label="Service details" className="mt-16">
        <h2 className="text-lg text-white mb-4">Learn more about each service</h2>
        <ul className="flex flex-wrap gap-2">
          {SERVICES_DATA.map((s) => (
            <li key={s.id}>
              <Link
                to={servicePath(s.id)}
                className="inline-block px-4 py-2 rounded-full border border-white/15 text-sm text-neutral-300 hover:text-white hover:border-white/40 transition-colors"
              >
                {s.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <AreaLinks />
    </div>
  );
};
