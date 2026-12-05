import React from 'react';
import { MapPin, Phone, Mail, Clock, MessageSquare } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';
import { ContactForm } from './ContactForm';
import { SocialLinks } from './SocialLinks';

export const ContactPage: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-28">
      <header className="max-w-2xl mb-16">
        <div className="flex items-center gap-3 mb-5">
          <span className="w-7 h-px bg-[#ff5500]" />
          <span className="eyebrow">Contact us</span>
        </div>
        <h1 className="text-4xl sm:text-6xl text-white leading-[1.05] mb-5">Contact {BRAND_INFO.name}</h1>
        <p className="text-base sm:text-lg text-neutral-400 leading-relaxed">
          Call, WhatsApp or visit us. Ask about a price, book a service or tell us what is wrong with your car.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-20">
        {/* Contact Info Card */}
        <div className="lg:col-span-5 space-y-8">
          <div>
            <h3 className="text-2xl font-semibold text-white mb-2">{BRAND_INFO.area} Workshop</h3>
            <p className="text-sm text-neutral-400">
              {BRAND_INFO.addressShort}
            </p>
          </div>

          <div className="divide-y divide-white/10 border-t border-white/10 text-sm text-neutral-300 [&>div]:py-5">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#ff5500] shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block font-medium">Address</strong>
                <p>{BRAND_INFO.address}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#ff5500] shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block font-medium">Phone</strong>
                <a href={`tel:${BRAND_INFO.phoneRaw}`} className="inline-flex items-center hover:text-white font-mono">
                  {BRAND_INFO.phoneDisplay}
                </a>
                <span className="text-xs text-neutral-500 block">24/7 Roadside Assistance hotline</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MessageSquare className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block font-medium">WhatsApp</strong>
                <a
                  href={BRAND_INFO.whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-emerald-400 hover:underline font-mono"
                >
                  {BRAND_INFO.phoneDisplay && BRAND_INFO.whatsappNumber === BRAND_INFO.phoneRaw.slice(1) ? BRAND_INFO.phoneDisplay : `+${BRAND_INFO.whatsappNumber}`}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#ff5500] shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block font-medium">Email</strong>
                <a href={`mailto:${BRAND_INFO.email}`} className="inline-flex items-center hover:text-white">
                  {BRAND_INFO.email}
                </a>
              </div>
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

          <SocialLinks />
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7 bg-[#141416] rounded-2xl p-7 sm:p-10 space-y-8 self-start">
          <div>
            <h3 className="text-2xl font-semibold text-white">Send us a message</h3>
            <p className="text-sm text-neutral-400 mt-2">
              Tell us about your car and we will call you back during opening hours.
            </p>
          </div>

          <ContactForm />
        </div>
      </div>
    </div>
  );
};
