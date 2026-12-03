import React, { useState } from 'react';
import { MapPin, Phone, Mail, Clock, MessageSquare, CheckCircle2 } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';

export const ContactPage: React.FC = () => {
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => {
      setName('');
      setPhone('');
      setMessage('');
      setSubmitted(false);
    }, 4000);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-28">
      <header className="max-w-2xl mb-16">
        <div className="flex items-center gap-3 mb-5">
          <span className="w-7 h-px bg-[#ff5500]" />
          <span className="eyebrow">Reach our service engineers</span>
        </div>
        <h1 className="text-4xl sm:text-6xl text-white leading-[1.05] mb-5">Contact {BRAND_INFO.name}</h1>
        <p className="text-base sm:text-lg text-neutral-400 leading-relaxed">
          Have an inquiry, custom modification request, or need emergency roadside support in Pune?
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
                <strong className="text-white block font-medium">Workshop Address</strong>
                <p>{BRAND_INFO.address}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#ff5500] shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block font-medium">Direct Telephone</strong>
                <a href={`tel:${BRAND_INFO.phoneRaw}`} className="hover:text-white font-mono">
                  {BRAND_INFO.phoneDisplay}
                </a>
                <span className="text-xs text-neutral-500 block">24/7 Roadside Assistance hotline</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MessageSquare className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block font-medium">WhatsApp Service Advisor</strong>
                <a
                  href={BRAND_INFO.whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-400 hover:underline font-mono"
                >
                  {BRAND_INFO.phoneDisplay && BRAND_INFO.whatsappNumber === BRAND_INFO.phoneRaw.slice(1) ? BRAND_INFO.phoneDisplay : `+${BRAND_INFO.whatsappNumber}`}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#ff5500] shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block font-medium">Service Inquiries Email</strong>
                <a href={`mailto:${BRAND_INFO.email}`} className="hover:text-white">
                  {BRAND_INFO.email}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#ff5500] shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block font-medium">Operating Hours</strong>
                {BRAND_INFO.hours.map((h) => (
                  <p key={h.label}>{h.label}: {h.time}</p>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7 bg-[#141416] rounded-2xl p-7 sm:p-10 space-y-8 self-start">
          <div>
            <h3 className="text-2xl font-semibold text-white">Send us a direct message</h3>
            <p className="text-sm text-neutral-400 mt-2">
              Our lead technical advisor will respond within 30 minutes during business hours.
            </p>
          </div>

          {submitted ? (
            <div className="p-6 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <h4 className="font-bold text-white text-base">Inquiry Dispatched Successfully</h4>
              <p className="text-xs">Thank you! An engineer has been assigned to your query.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-your-name" className="block text-neutral-400 mb-2">Your Name</label>
                  <input id="contact-your-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Vikram Malhotra"
                    className="w-full bg-transparent border border-white/15 rounded-xl px-4 py-3.5 text-sm text-white focus:border-white/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-phone-number" className="block text-neutral-400 mb-2">Phone Number</label>
                  <input id="contact-phone-number"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98221 44556"
                    className="w-full bg-transparent border border-white/15 rounded-xl px-4 py-3.5 text-sm text-white font-mono focus:border-white/50 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-message-vehicle-model-issue" className="block text-neutral-400 mb-2">Message / Vehicle Model / Issue</label>
                <textarea id="contact-message-vehicle-model-issue"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your vehicle model, symptoms, or service package of interest..."
                  className="w-full bg-transparent border border-white/15 rounded-xl px-4 py-3.5 text-sm text-white focus:border-white/50 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="px-7 py-3.5 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors"
              >
                Send message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
