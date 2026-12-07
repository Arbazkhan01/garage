import React from 'react';
import { m as motion } from 'motion/react';
import { ShieldCheck, Phone, ArrowRight, Sparkles, Clock } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';
import { useSiteContent } from '../services/siteContentStore';
import { responsiveImage } from '../config/images';

interface SpecialOfferProps {
  onBookClick: () => void;
}

export const SpecialOffer: React.FC<SpecialOfferProps> = ({ onBookClick }) => {
  // Set in the admin "Website" tab; the bundled text in automotiveData.ts until the owner saves one.
  const OPENING_OFFER = useSiteContent().offer;
  return (
    <section className="relative py-16 sm:py-24 lg:py-36 bg-[#131316] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-gradient-to-r from-[#141414] via-[#101010] to-[#181818] shadow-2xl p-8 sm:p-14">
          
          {/* Background automotive visual with dark gradient */}
          <div className="absolute inset-0 z-0">
            <img
              {...responsiveImage('/images/offer-car.webp', '100vw')}
              loading="lazy"
              alt=""
              className="w-full h-full object-cover object-right filter brightness-[0.35] contrast-[1.2]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#09090a] via-[#09090a]/85 to-transparent" />
            
            {/* Animated accent lighting */}
            <motion.div
              animate={{ opacity: [0.15, 0.35, 0.15] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-24 -left-24 w-96 h-96 bg-[#ff5500] rounded-full blur-[100px] pointer-events-none"
            />
          </div>

          <div className="relative z-10 max-w-2xl">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-7 h-px bg-[#ff5500]" />
              <span className="eyebrow">
                {OPENING_OFFER ? OPENING_OFFER.badge : 'Book today'}
              </span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-display font-black text-white tracking-tight leading-[1.1] mb-5">
              {OPENING_OFFER ? (
                <span className="text-[#ff6a1a]">{OPENING_OFFER.title}</span>
              ) : (
                <>
                  Ready for your <br />
                  <span className="text-[#ff6a1a]">next service?</span>
                </>
              )}
            </h2>

            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed mb-8 max-w-xl">
              {OPENING_OFFER
                ? OPENING_OFFER.text
                : 'Book online or call us. Every service includes a free 40-point check of your car, so you know exactly what needs attention.'}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 mb-8">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onBookClick}
                className="px-8 py-4 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-tech font-bold text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2 group"
              >
                <span>Book a Service</span>
                <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
              </motion.button>

              <a
                href={`tel:${BRAND_INFO.phoneRaw}`}
                className="px-8 py-4 rounded-xl bg-[#1c1c1f]/90 hover:bg-[#272727] text-neutral-200 hover:text-white font-tech font-semibold text-sm uppercase tracking-wider border border-white/12 transition-all flex items-center justify-center gap-2 backdrop-blur-md"
              >
                <Phone className="w-4 h-4 text-[#ff5500]" />
                <span>Call us</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-tech text-neutral-400">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#ff5500]" />
                <span>Periodic service done the same day</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Zero advance deposit needed</span>
              </div>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
};
