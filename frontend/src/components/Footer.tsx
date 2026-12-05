import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gauge, Phone, Mail, MapPin, ArrowUpRight } from 'lucide-react';
import { BRAND_INFO, SERVICES_DATA } from '../data/automotiveData';
import { AREA_PAGES, servicePath } from '../config/seoRoutes';
import { SocialLinks } from './SocialLinks';

interface FooterProps {
  onOpenLegal: (type: 'privacy' | 'terms') => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenLegal }) => {
  // Set after mount so a page prerendered in one year doesn't keep showing it.
  const [year, setYear] = useState<number | null>(null);
  useEffect(() => setYear(new Date().getFullYear()), []);

  return (
    <footer className="relative bg-[#080808] border-t border-white/10 text-neutral-400 pt-16 pb-28 lg:pb-12 overflow-hidden">
      {/* Top ambient highlight */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-[1px] bg-gradient-to-r from-transparent via-[#ff5500]/50 to-transparent" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Footer Content Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-x-6 gap-y-10 lg:gap-10 pb-12 border-b border-white/8">
          
          {/* Brand Column */}
          <div className="col-span-2 lg:col-span-4">
            <a href="#hero" className="flex items-center gap-3 mb-4 group">
              <div className="w-10 h-10 rounded-lg bg-[#171719] border border-white/10 flex items-center justify-center text-[#ff5500] group-hover:border-[#ff5500]/60 transition-colors">
                <Gauge className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display font-extrabold text-xl tracking-wider text-white">
                  {BRAND_INFO.logoMain}
                </span>
                <span className="text-xs font-tech font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30 ml-2">
                  {BRAND_INFO.logoBadge}
                </span>
              </div>
            </a>

            <p className="text-sm text-neutral-300 font-tech font-bold mb-3 text-[#ff5500]">
              {BRAND_INFO.tagline}
            </p>

            <p className="text-xs text-neutral-400 leading-relaxed mb-6 max-w-sm">
              Car service and repair workshop in {BRAND_INFO.locality}. Servicing, repairs, AC, computer diagnostics and detailing for all car brands.
            </p>

            <SocialLinks className="mt-5" />
          </div>

          {/* Quick Links Column */}
          <div className="lg:col-span-2">
            <h4 className="text-xs font-tech font-bold uppercase tracking-widest text-white mb-4">
              Navigation
            </h4>
            <ul className="space-y-0.5 text-xs font-tech">
              <li>
                <a href="#hero" className="hover:text-white transition-colors inline-flex items-center py-1.5">Home</a>
              </li>
              <li>
                <a href="#services" className="hover:text-white transition-colors inline-flex items-center py-1.5">Services</a>
              </li>
              <li>
                <a href="#about" className="hover:text-white transition-colors inline-flex items-center py-1.5">About us</a>
              </li>
              <li>
                <a href="#why-us" className="hover:text-white transition-colors inline-flex items-center py-1.5">Why choose us</a>
              </li>
              <li>
                <a href="#prices" className="hover:text-white transition-colors inline-flex items-center py-1.5">Price list</a>
              </li>
              <li>
                <a href="#our-work" className="hover:text-white transition-colors inline-flex items-center py-1.5">Our work</a>
              </li>
              <li>
                <a href="#reviews" className="hover:text-white transition-colors inline-flex items-center py-1.5">Reviews</a>
              </li>
              <li>
                <a href="#contact" className="hover:text-white transition-colors inline-flex items-center py-1.5">Contact</a>
              </li>
            </ul>
          </div>

          {/* Services Column */}
          <div className="lg:col-span-3">
            <h4 className="text-xs font-tech font-bold uppercase tracking-widest text-white mb-4">
              Services
            </h4>
            <ul className="space-y-0.5 text-xs font-tech">
              {SERVICES_DATA.map((s) => (
                <li key={s.id}>
                  <Link
                    to={servicePath(s.id)}
                    className="hover:text-[#ff5500] text-left transition-colors flex items-center justify-between w-full py-1.5"
                  >
                    <span>{s.title}</span>
                    <ArrowUpRight className="w-3 h-3 text-neutral-600" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Details Column */}
          <div className="col-span-2 lg:col-span-3">
            <h4 className="text-xs font-tech font-bold uppercase tracking-widest text-white mb-4">
              Visit us
            </h4>
            
            <div className="space-y-3 text-xs font-tech">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#ff5500] flex-shrink-0 mt-0.5" />
                <span className="text-neutral-300">
                  {BRAND_INFO.addressShort}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#ff5500] flex-shrink-0" />
                <a href={`tel:${BRAND_INFO.phoneRaw}`} className="inline-flex items-center text-white hover:text-[#ff5500] transition-colors font-bold">
                  {BRAND_INFO.phoneDisplay}
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#ff5500] flex-shrink-0" />
                <a href={`mailto:${BRAND_INFO.email}`} className="inline-flex items-center text-neutral-300 hover:text-white transition-colors">
                  {BRAND_INFO.email}
                </a>
              </div>

              <div className="pt-2 text-xs text-neutral-400">
                {BRAND_INFO.hours.map((h) => (
                  <p key={h.label}>{h.shortLabel}: {h.time}</p>
                ))}
              </div>
            </div>
          </div>

        </div>

        {/* Area landing pages */}
        <nav aria-label="Areas we serve" className="py-6 border-b border-white/6 text-xs font-tech text-neutral-400 flex flex-wrap items-center gap-x-4 gap-y-0">
          <span className="text-neutral-300">Areas we serve:</span>
          {AREA_PAGES.map((a) => (
            <Link key={a.slug} to={a.path} className="inline-flex items-center hover:text-white transition-colors">
              Car service in {a.name}
            </Link>
          ))}
        </nav>

        {/* Bottom copyright and legal */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-tech">
          <div>
            © {year ?? ''} {BRAND_INFO.name}. All rights reserved.
          </div>

          <div className="flex items-center gap-6">
            <button
              onClick={() => onOpenLegal('privacy')}
              className="inline-flex items-center text-neutral-400 hover:text-white transition-colors underline decoration-white/20 underline-offset-4"
            >
              Privacy Policy
            </button>
            <button
              onClick={() => onOpenLegal('terms')}
              className="inline-flex items-center text-neutral-400 hover:text-white transition-colors underline decoration-white/20 underline-offset-4"
            >
              Terms & Conditions
            </button>
          </div>
        </div>

      </div>
    </footer>
  );
};
