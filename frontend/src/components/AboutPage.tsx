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
          <span className="eyebrow">Engineering heritage & standards</span>
        </div>
        <h1 className="text-[2rem] min-[400px]:text-4xl sm:text-6xl text-white leading-[1.05] mb-6 break-words">
          Precision automotive care. Zero compromises.
        </h1>
        <p className="text-base sm:text-lg text-neutral-400 leading-relaxed">
          Founded by motorsport mechanics and aerospace diagnostic technicians, {BRAND_INFO.name} was established to bridge the gap between expensive dealership bureaucracy and inconsistent local workshops.
        </p>
      </header>

      {/* 4 Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12 border-t border-white/10 pt-12 mb-28">
        {[
          {
            icon: ShieldCheck,
            title: '100% Genuine OEM Parts',
            desc: 'Direct sourcing partnerships with Bosch, Motul, Brembo, and genuine OEM manufacturers with QR verifiable serials.'
          },
          {
            icon: Wrench,
            title: 'Dealer-Level Diagnostics',
            desc: 'OEM diagnostic platforms including ISTA (BMW), ODIS (Audi/VW), Xentry (Mercedes), and Hunter Hawkeye Elite 3D alignment.'
          },
          {
            icon: Award,
            title: '12-Month / 15,000 KM Warranty',
            desc: 'Comprehensive written warranty on all major mechanical repairs, sensor replacements, and structural overhauls.'
          },
          {
            icon: Activity,
            title: '60-Point Digital Transparency',
            desc: 'Every car receives a digital telemetry audit with HD inspection photos and bore-scope videos before a single bolt is turned.'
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

      {/* Baner Facility Specs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        <div className="lg:col-span-7 relative rounded-2xl overflow-hidden aspect-[4/3] bg-[#141416]">
          <img
            {...responsiveImage('/images/service-engine-transmission.webp', '(min-width: 1024px) 50vw, 100vw')}
            alt={`${BRAND_INFO.name} workshop`}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 text-sm">
            <span className="font-semibold text-white block">Bay 01 - Diagnostic Bay & Cleanroom</span>
            <span className="text-neutral-300 text-xs">Equipped with high-voltage hybrid isolators and digital telemetry analyzers.</span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-center gap-3 mb-5">
            <span className="w-7 h-px bg-[#ff5500]" />
            <span className="eyebrow">Facility blueprint</span>
          </div>
          <h2 className="text-3xl sm:text-4xl text-white leading-tight mb-5">State-of-the-art Baner technology center</h2>
          <p className="text-base text-neutral-400 leading-relaxed mb-8">
            Our 18,000 sq. ft. purpose-built facility in Baner, Pune features 6 hydraulic lift bays, a climate-controlled dust-free paint booth, cleanroom diagnostics hub, and a premium customer lounge with high-speed Wi-Fi and live workshop bay monitors.
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm mb-10">
            {[
              '6 Hydraulic Service Lifts',
              'Hunter 3D Wheel Aligner',
              'Dual-Climate Detailing Bay',
              'OBD-II Cloud Telemetry',
              'Chauffeur Valet Fleet',
              '24/7 Roadside Assistance'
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
            Schedule facility visit
          </button>
        </div>
      </div>
    </div>
  );
};
