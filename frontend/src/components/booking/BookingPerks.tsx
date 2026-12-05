import React from 'react';
import { CheckCircle2, Phone, ShieldCheck } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';

const PERKS = [
  { title: 'Clear prices', text: 'You approve the price before we touch your car. No surprises on the bill.' },
  { title: 'Experienced mechanics', text: 'Years of hands-on work on all car brands, from hatchbacks to SUVs.' },
  { title: 'Genuine parts', text: 'Genuine or good-quality branded parts, and we show you the old ones.' },
  { title: 'Photo updates', text: 'Photos of the problem and progress updates sent to your phone.' },
  { title: 'Warranty', text: `${BRAND_INFO.warranty} workshop warranty on our work.` },
];

/** "Why book with us?" panel next to the home page booking form. */
export const BookingPerks: React.FC = () => (
  <div className="hidden lg:block rounded-3xl bg-[#171719] border border-white/10 p-6 sm:p-8 shadow-xl relative">
    <div className="flex items-center gap-2.5 mb-6 pb-4 border-b border-white/8">
      <div className="w-8 h-8 rounded-lg bg-[#ff5500]/15 text-[#ff5500] flex items-center justify-center">
        <ShieldCheck className="w-5 h-5" />
      </div>
      <h3 className="text-lg font-display font-bold text-white">Why book with us?</h3>
    </div>

    <ul className="space-y-5">
      {PERKS.map((p) => (
        <li key={p.title} className="flex items-start gap-3">
          <div className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center flex-shrink-0 mt-0.5">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-tech font-bold uppercase tracking-wider text-white">{p.title}</h4>
            <p className="text-xs text-neutral-400 mt-1 leading-relaxed">{p.text}</p>
          </div>
        </li>
      ))}
    </ul>

    <div className="mt-8 pt-6 border-t border-white/8">
      <span className="text-xs font-tech uppercase tracking-wider text-neutral-400 block mb-2">Questions? Call us</span>
      <a
        href={`tel:${BRAND_INFO.phoneRaw}`}
        className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-white font-tech text-xs font-bold uppercase tracking-wider border border-white/10 transition-colors"
      >
        <Phone className="w-4 h-4 text-[#ff5500]" />
        <span>{BRAND_INFO.phoneDisplay}</span>
      </a>
    </div>
  </div>
);
