import React, { useState } from 'react';
import { m as motion, AnimatePresence } from 'motion/react';
import { 
  Wrench, 
  CalendarCheck, 
  Disc, 
  Wind, 
  Gauge, 
  Cpu, 
  Zap, 
  Sparkles, 
  ArrowUpRight, 
  Check, 
  Clock, 
  Tag
} from 'lucide-react';
import { SERVICES_DATA } from '../data/automotiveData';
import { ServiceItem } from '../types';
import { useDialogA11y } from './a11y';
import { Link } from 'react-router-dom';
import { responsiveImage } from '../config/images';
import { servicePath } from '../config/seoRoutes';
import { useCatalog } from '../services/catalogStore';
import { startingPriceLabel } from '../config/serviceCatalog';

interface ServicesSectionProps {
  onSelectService: (serviceName: string) => void;
}

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Wrench,
  CalendarCheck,
  Disc,
  Wind,
  Gauge,
  Cpu,
  Zap,
  Sparkles
};

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onSelectService }) => {
  const [activeTab, setActiveTab] = useState<'all' | 'mechanical' | 'diagnostics' | 'detailing'>('all');
  const [selectedServiceDetail, setSelectedServiceDetail] = useState<ServiceItem | null>(null);
  const { services: catalog } = useCatalog();
  const serviceDialogRef = useDialogA11y<HTMLDivElement>(selectedServiceDetail !== null, () => setSelectedServiceDetail(null));

  const filteredServices = SERVICES_DATA.filter((service) => {
    if (activeTab === 'all') return true;
    return service.category === activeTab;
  });

  return (
    <section id="services" className="relative py-16 sm:py-24 lg:py-36 bg-[#131316] overflow-hidden">
      {/* Background glow */}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
          <div>
            <div className="flex items-center gap-3 mb-5">
              <span className="w-7 h-px bg-[#ff5500]" />
              <span className="eyebrow">
                Our services
              </span>
            </div>
            
            <h2 className="text-3xl sm:text-5xl font-display font-black text-white tracking-tight">
              Everything Your Car Needs.
            </h2>
            
            <p className="text-sm lg:text-base sm:text-base text-neutral-400 mt-3 max-w-2xl">
              From a regular service to finding a hard-to-trace fault, we look after every part of your car.
            </p>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 mt-6 md:mt-0 bg-[#141416] p-1.5 rounded-xl border border-white/8">
            {(
              [
                { id: 'all', label: 'All Services' },
                { id: 'mechanical', label: 'Mechanical' },
                { id: 'diagnostics', label: 'Diagnostics' },
                { id: 'detailing', label: 'Detailing' }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-tech font-bold uppercase tracking-wider transition-all ${
                  activeTab === tab.id
                    ? 'bg-[#ff5500] text-white shadow-md shadow-[#ff5500]/25'
                    : 'text-neutral-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Services Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          {filteredServices.map((service, index) => {
            const IconComp = ICON_MAP[service.iconName] || Wrench;

            return (
              <motion.div
                key={service.id}
                layout
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.5, delay: index * 0.07 }}
                whileHover={{ y: -8 }}
                className="group relative rounded-2xl bg-gradient-to-b from-[#171719] to-[#141416] border border-white/8 hover:border-[#ff5500]/50 transition-all duration-300 overflow-hidden flex flex-col justify-between shadow-xl shadow-black/40 hover:shadow-[#ff5500]/10"
              >
                {/* Image header with dark overlay */}
                <div className="relative h-28 sm:h-44 w-full overflow-hidden bg-neutral-900">
                  <img
                    {...responsiveImage(service.image, '(min-width: 1024px) 25vw, 50vw')}
                    alt={service.title}
                    className="w-full h-full object-cover object-center filter brightness-[0.75] contrast-[1.1] transform group-hover:scale-108 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#171719] via-[#171719]/50 to-transparent" />

                  {/* Icon badge floating over image */}
                  <div className="absolute top-4 left-4 w-11 h-11 hidden sm:flex rounded-xl bg-[#141416]/85 backdrop-blur-md border border-white/15 items-center justify-center text-[#ff5500] group-hover:bg-[#ff5500] group-hover:text-white group-hover:rotate-6 transition-all duration-300 shadow-lg">
                    <IconComp className="w-5 h-5 transition-transform duration-300" />
                  </div>

                  {/* Price Tag badge */}
                  <div className="absolute top-2 right-2 sm:top-4 sm:right-4 px-2 sm:px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-md border border-white/10 text-xs font-tech font-bold text-white">
                    {startingPriceLabel(service, catalog)}
                  </div>
                </div>

                {/* Content body */}
                <div className="p-3 sm:p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-base sm:text-lg leading-snug font-display font-bold text-white tracking-wide group-hover:text-[#ff5500] transition-colors flex items-center justify-between">
                      <span>{service.title}</span>
                      <ArrowUpRight className="hidden sm:block w-4 h-4 shrink-0 opacity-0 group-hover:opacity-100 transform -translate-x-1 translate-y-1 group-hover:translate-x-0 group-hover:translate-y-0 text-[#ff5500] transition-all" />
                    </h3>

                    <p className="text-xs lg:text-sm text-neutral-300 mt-2 line-clamp-2 leading-relaxed">
                      {service.shortDesc}
                    </p>

                    {/* Quick feature checklist revealed on hover or persistent */}
                    <ul className="hidden sm:block mt-4 space-y-1.5 pt-3 border-t border-white/6 text-xs font-tech text-neutral-400">
                      {service.features.slice(0, 2).map((feat, i) => (
                        <li key={i} className="flex items-center gap-1.5 truncate">
                          <Check className="w-3 h-3 text-[#ff5500] flex-shrink-0" />
                          <span className="truncate">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Bottom Action Strip */}
                  <div className="pt-2 mt-2 sm:pt-4 sm:mt-4 border-t border-white/6 flex items-center justify-between gap-2">
                    <button
                      onClick={() => setSelectedServiceDetail(service)}
                      className="inline-flex items-center text-xs font-tech text-neutral-400 hover:text-white underline decoration-white/20 underline-offset-4 transition-colors"
                    >
                      Details
                    </button>

                    <button
                      onClick={() => onSelectService(service.title)}
                      className="px-3 py-1.5 rounded-lg bg-[#212121] group-hover:bg-[#ff5500] text-neutral-200 group-hover:text-white text-xs font-tech font-bold tracking-wider uppercase transition-colors flex items-center gap-1 shadow-sm"
                    >
                      <span>Book</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Modal for Service Deep Specs */}
        <AnimatePresence>
          {selectedServiceDetail && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
              onClick={() => setSelectedServiceDetail(null)}
            >
              <motion.div
                initial={{ scale: 0.92, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.92, y: 20 }}
                ref={serviceDialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="service-detail-title"
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#141416] border border-white/15 rounded-2xl shadow-2xl relative"
              >
                <div className="relative h-48 w-full">
                  <img
                    {...responsiveImage(selectedServiceDetail.image, '(min-width: 768px) 768px, 100vw')}
                    alt={selectedServiceDetail.title}
                    className="w-full h-full object-cover filter brightness-[0.7]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#141416] via-transparent to-transparent" />
                  <button
                    onClick={() => setSelectedServiceDetail(null)}
                    className="absolute top-4 right-4 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/90 border border-white/20"
                    aria-label="Close service details"
                  >
                    <span aria-hidden="true">✕</span>
                  </button>
                </div>

                <div className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                    <div>
                      <h2 id="service-detail-title" className="text-2xl font-display font-extrabold text-white">
                        {selectedServiceDetail.title}
                      </h2>
                      <p className="text-xs lg:text-sm font-tech text-[#ff5500] uppercase tracking-wider mt-1">
                        {selectedServiceDetail.category}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-xs font-tech text-neutral-300 bg-white/5 px-2.5 py-1 rounded-md border border-white/10">
                        <Clock className="w-3.5 h-3.5 text-[#ff5500]" />
                        {selectedServiceDetail.duration}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-tech text-[#ff5500] font-bold bg-[#ff5500]/10 px-2.5 py-1 rounded-md border border-[#ff5500]/25">
                        <Tag className="w-3.5 h-3.5" />
                        {startingPriceLabel(selectedServiceDetail, catalog)}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm lg:text-base text-neutral-300 leading-relaxed mb-6">
                    {selectedServiceDetail.detailedDesc}
                  </p>

                  <h4 className="text-xs font-tech font-bold uppercase tracking-wider text-neutral-400 mb-3">
                    What's included
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-8">
                    {selectedServiceDetail.features.map((item, i) => (
                      <div key={i} className="flex items-center gap-2 p-2.5 rounded-lg bg-white/3 border border-white/6 text-xs text-neutral-200">
                        <Check className="w-4 h-4 text-[#ff5500] flex-shrink-0" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                    <button
                      onClick={() => setSelectedServiceDetail(null)}
                      className="px-4 py-2 rounded-lg text-xs font-tech uppercase text-neutral-400 hover:text-white"
                    >
                      Close
                    </button>
                    <Link
                      to={servicePath(selectedServiceDetail.id)}
                      className="px-4 py-2 rounded-lg text-xs font-tech uppercase text-neutral-300 hover:text-white border border-white/15"
                    >
                      Full details
                    </Link>
                    <button
                      onClick={() => {
                        const name = selectedServiceDetail.title;
                        setSelectedServiceDetail(null);
                        onSelectService(name);
                      }}
                      className="px-6 py-2.5 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white text-xs font-tech font-bold uppercase tracking-wider"
                    >
                      Book this service
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </section>
  );
};
