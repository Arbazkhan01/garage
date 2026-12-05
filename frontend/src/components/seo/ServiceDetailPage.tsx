import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Tag, ChevronRight } from 'lucide-react';
import { BRAND_INFO, SERVICES_DATA } from '../../data/automotiveData';
import { findService, servicePath } from '../../config/seoRoutes';
import { responsiveImage } from '../../config/images';
import { AreaLinks, LocalCta } from './LocalCta';

/** /services/:serviceId: one indexable page per service in SERVICES_DATA. */
export const ServiceDetailPage: React.FC = () => {
  const { serviceId } = useParams();
  const service = findService(serviceId);
  if (!service) return <Navigate to="/services" replace />;

  const others = SERVICES_DATA.filter((s) => s.id !== service.id);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-28">
      <nav aria-label="Breadcrumb" className="mb-8 text-xs text-neutral-500">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link to="/" className="inline-flex items-center hover:text-white">Home</Link></li>
          <li aria-hidden="true"><ChevronRight className="w-3 h-3" /></li>
          <li><Link to="/services" className="inline-flex items-center hover:text-white">Services</Link></li>
          <li aria-hidden="true"><ChevronRight className="w-3 h-3" /></li>
          <li aria-current="page" className="text-neutral-300">{service.title}</li>
        </ol>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <header className="lg:col-span-7">
          <div className="flex items-center gap-3 mb-5">
            <span className="w-7 h-px bg-[#ff5500]" />
            <span className="eyebrow">{BRAND_INFO.locality}</span>
          </div>
          <h1 className="text-4xl sm:text-5xl text-white leading-[1.05] mb-6">
            {service.title} in {BRAND_INFO.city}
          </h1>
          <p className="text-base sm:text-lg text-neutral-300 leading-relaxed mb-8">{service.detailedDesc}</p>

          <dl className="flex flex-wrap gap-x-10 gap-y-4 text-sm border-y border-white/10 py-5">
            <div className="flex items-center gap-2.5">
              <Tag className="w-4 h-4 text-[#ff6a1a]" />
              <dt className="sr-only">Price</dt>
              <dd className="text-white font-semibold">{service.priceEstimate}</dd>
            </div>
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-[#ff6a1a]" />
              <dt className="text-neutral-400">Typical time:</dt>
              <dd className="text-white">{service.duration}</dd>
            </div>
          </dl>
          <p className="text-xs text-neutral-500 mt-3">
            Final price depends on your car's make and model; you get an itemised quote before any work starts.
          </p>
        </header>

        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-white/10 aspect-[4/3]">
          <img
            {...responsiveImage(service.image, '(min-width: 1024px) 40vw, 100vw')}
            alt={service.title}
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <section aria-labelledby="included-heading" className="mt-16">
        <h2 id="included-heading" className="text-2xl text-white mb-6">What's included</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {service.features.map((f) => (
            <li key={f} className="flex items-start gap-3 text-neutral-300 text-sm">
              <CheckCircle2 className="w-5 h-5 text-[#ff6a1a] shrink-0" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </section>

      <LocalCta heading={`Book ${service.title} at ${BRAND_INFO.name}`} />

      <nav aria-label="Other services" className="mt-14">
        <h2 className="text-lg text-white mb-4">Other services</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 divide-y divide-white/10 sm:divide-y-0">
          {others.map((s) => (
            <li key={s.id}>
              <Link to={servicePath(s.id)} className="flex items-center justify-between py-3 text-sm text-neutral-300 hover:text-white">
                <span>{s.title}</span>
                <span className="text-neutral-500">{s.priceEstimate}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <AreaLinks />
    </div>
  );
};
