import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Wrench, Award, CheckCircle2, Activity } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';
import { responsiveImage } from '../config/images';

export const AboutPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-28">
      {/* Header */}
      <header className="max-w-3xl mb-20">
        <div className="flex items-center gap-3 mb-5">
          <span className="w-7 h-px bg-[#ff5500]" />
          <span className="eyebrow">About us</span>
        </div>
        <h1 className="text-[2rem] min-[400px]:text-4xl sm:text-6xl text-white leading-[1.05] mb-6 break-words">
          Honest car service in {BRAND_INFO.area}.
        </h1>
        <p className="text-base sm:text-lg text-neutral-400 leading-relaxed">
          {BRAND_INFO.name} services and repairs all car brands in {BRAND_INFO.locality}. We started the workshop to give car owners a better choice than an expensive dealership or a garage that never explains anything.
        </p>
      </header>

      {/* 4 Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12 border-t border-white/10 pt-12 mb-28">
        {[
          {
            icon: ShieldCheck,
            title: 'Genuine parts',
            desc: 'We fit genuine or good-quality branded parts, and we show you the old parts we take out.'
          },
          {
            icon: Wrench,
            title: 'Computer diagnostics',
            desc: 'We scan your car with computer tools to find the real cause of a problem, instead of guessing.'
          },
          {
            icon: Award,
            title: `${BRAND_INFO.warranty} warranty`,
            desc: 'Our repair work comes with a workshop warranty. If something we fixed goes wrong, bring the car back.'
          },
          {
            icon: Activity,
            title: 'Price first, then work',
            desc: 'We check your car, send you photos and a price, and start only after you say yes.'
          }
        ].map((pillar, i) => {
          return (
            <div key={i} className="flex gap-6">
              <span className="font-display text-3xl text-[#ff6a1a] leading-none pt-1">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="font-semibold text-xl text-white mb-2">{pillar.title}</h3>
                <p className="text-sm text-neutral-400 leading-relaxed">{pillar.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Workshop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        <div className="lg:col-span-7 relative rounded-2xl overflow-hidden aspect-[4/3] bg-[#141416]">
          <img
            {...responsiveImage('/images/about-workshop.webp', '(min-width: 1024px) 50vw, 100vw')}
            alt={`${BRAND_INFO.name} workshop`}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 text-sm">
            <span className="font-semibold text-white block">Our workshop</span>
            <span className="text-neutral-300 text-xs">{BRAND_INFO.addressShort}</span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-center gap-3 mb-5">
            <span className="w-7 h-px bg-[#ff5500]" />
            <span className="eyebrow">What we do</span>
          </div>
          <h2 className="text-3xl sm:text-4xl text-white leading-tight mb-5">Everything your car needs, in one place</h2>
          <p className="text-base text-neutral-400 leading-relaxed mb-8">
            Visit us at {BRAND_INFO.addressShort}, or book a pickup and we will collect your car from home.
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm mb-10">
            {[
              'Periodic service & repairs',
              'AC service & gas refill',
              'Wheel alignment & balancing',
              'Computer diagnostics',
              'Interior & exterior detailing',
              'Pickup & drop from home'
            ].map((item, idx) => (
              <li key={idx} className="flex items-center gap-2.5 text-neutral-300">
                <CheckCircle2 className="w-4 h-4 text-[#ff6a1a] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <button
            onClick={() => navigate('/book-service')}
            className="px-7 py-3.5 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors"
          >
            Book a service
          </button>
        </div>
      </div>
    </div>
  );
};
