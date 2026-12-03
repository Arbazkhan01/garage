import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, MessageSquare, MapPin, Clock, ArrowRight } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { AREA_PAGES } from '../../config/seoRoutes';

/** Booking / call / WhatsApp / address block shared by the service and area landing pages. */
export const LocalCta: React.FC<{ heading: string }> = ({ heading }) => (
  <section aria-labelledby="local-cta-heading" className="mt-20 rounded-2xl border border-white/10 bg-[#141416] p-6 sm:p-10">
    <h2 id="local-cta-heading" className="text-2xl sm:text-3xl text-white mb-3">{heading}</h2>
    <p className="text-sm text-neutral-400 mb-8 max-w-xl">
      Book online for an itemised quote, or call or WhatsApp us and we will help you pick the right service.
    </p>

    <div className="flex flex-col sm:flex-row gap-3 mb-10">
      <Link
        to="/book-service"
        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors"
      >
        Book a service <ArrowRight className="w-4 h-4" />
      </Link>
      <a
        href={`tel:${BRAND_INFO.phoneRaw}`}
        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-white/25 hover:border-white/60 text-white font-semibold text-sm transition-colors"
      >
        <Phone className="w-4 h-4" /> Call {BRAND_INFO.phoneDisplay}
      </a>
      <a
        href={BRAND_INFO.whatsappLink}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-white/25 hover:border-white/60 text-white font-semibold text-sm transition-colors"
      >
        <MessageSquare className="w-4 h-4" /> WhatsApp
      </a>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-neutral-300 border-t border-white/10 pt-8">
      <div className="flex items-start gap-3">
        <MapPin className="w-5 h-5 text-[#ff5500] shrink-0 mt-0.5" />
        <address className="not-italic">
          <strong className="text-white block font-medium">{BRAND_INFO.name}</strong>
          {BRAND_INFO.address}
          <a href={BRAND_INFO.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="block mt-1 text-[#ff6a1a] hover:underline">
            Get directions
          </a>
        </address>
      </div>
      <div className="flex items-start gap-3">
        <Clock className="w-5 h-5 text-[#ff5500] shrink-0 mt-0.5" />
        <div>
          <strong className="text-white block font-medium">Opening hours</strong>
          {BRAND_INFO.hours.map((h) => (
            <p key={h.label}>{h.label}: {h.time}</p>
          ))}
        </div>
      </div>
    </div>
  </section>
);

/** "Areas we serve" link row (helps visitors and search engines find the area pages). */
export const AreaLinks: React.FC<{ exclude?: string }> = ({ exclude }) => (
  <nav aria-label="Areas we serve" className="mt-14">
    <h2 className="text-lg text-white mb-4">Areas we serve</h2>
    <ul className="flex flex-wrap gap-2">
      {AREA_PAGES.filter((a) => a.slug !== exclude).map((a) => (
        <li key={a.slug}>
          <Link
            to={a.path}
            className="inline-block px-4 py-2 rounded-full border border-white/15 text-sm text-neutral-300 hover:text-white hover:border-white/40 transition-colors"
          >
            Car service in {a.name}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);
