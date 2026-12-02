import React from 'react';
import { motion } from 'motion/react';
import { Shield, Wrench, Cpu, CheckCircle2, Calendar, Clock, ArrowRight, Sparkles } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';

interface HeroProps {
  onBookClick: () => void;
  onExploreServices: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onBookClick, onExploreServices }) => {
  return (
    <section
      id="hero"
      className="relative min-h-[92vh] flex items-center justify-center pt-28 pb-20 overflow-hidden bg-[#0b0b0c]"
    >
      {/* Cinematic Background Image with dark vignette and gradient overlays */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <motion.div
          initial={{ scale: 1.08, opacity: 0.4 }}
          animate={{ scale: 1, opacity: 0.5 }}
          transition={{ duration: 1.8, ease: 'easeOut' }}
          className="w-full h-full"
        >
          <img
            src="https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=2000&q=85"
            alt={`${BRAND_INFO.name} workshop`}
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-center filter brightness-[0.75] saturate-[0.85]"
          />
        </motion.div>

        {/* Multi-stage dark gradient overlays for maximum contrast and luxury atmosphere */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0c] via-[#0b0b0c]/75 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b0b0c] via-[#0b0b0c]/80 to-transparent" />
      </div>

      {/* Hero Content Container */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-8 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Column: Headlines, Trust, and CTAs */}
          <div className="lg:col-span-7 flex flex-col items-start text-left">
            
            {/* Eyebrow */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="flex items-center gap-3 mb-7 text-[13px] text-neutral-300"
            >
              <span className="w-8 h-px bg-[#ff5500]" />
              <span className="font-medium tracking-wide">Premium automotive service centre</span>
              <span className="text-neutral-500 hidden sm:inline">Pune, MH</span>
            </motion.div>

            {/* Large Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="text-[2.6rem] sm:text-6xl xl:text-7xl text-white leading-[1.04] mb-7"
            >
              Keep your car <br />
              running at its{' '}
              <em className="not-italic text-[#ff6a1a]">best.</em>
            </motion.h1>

            {/* Supporting text */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.35 }}
              className="text-base sm:text-lg text-neutral-300/90 max-w-lg font-normal leading-relaxed mb-10"
            >
              Expert diagnostics, maintenance and repairs performed by skilled technicians using modern tools and genuine-quality parts.
            </motion.p>

            {/* CTA buttons */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.45 }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto mb-10"
            >
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={onBookClick}
                id="hero-book-service-cta"
                className="px-7 py-3.5 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 group"
              >
                <span>Book a Service</span>
                <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={onExploreServices}
                id="hero-explore-services-cta"
                className="px-7 py-3.5 rounded-full text-neutral-100 hover:text-white font-semibold text-sm border border-white/25 hover:border-white/60 transition-colors flex items-center justify-center gap-2"
              >
                <span>Explore Services</span>
                
              </motion.button>
            </motion.div>

            {/* Trust */}
            <motion.ul
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.6 }}
              className="flex flex-wrap gap-x-8 gap-y-3 pt-7 border-t border-white/10 w-full text-sm text-neutral-300"
            >
              {['Certified Technicians', 'Advanced Diagnostics', 'Genuine OEM Parts'].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#ff6a1a]" />
                  <span>{t}</span>
                </li>
              ))}
            </motion.ul>
          </div>

          {/* Right Column: Animated Floating Service-Booking Quick Card */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="w-full max-w-md relative"
            >

              {/* Floating Card Content */}
              <div className="relative rounded-2xl bg-[#141416]/85 border border-white/10 p-6 backdrop-blur-xl">
                {/* Header of floating card */}
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/8">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#ff5500]">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-tech font-bold uppercase tracking-wider text-white">
                        Express Bay Priority
                      </h3>
                      <p className="text-[11px] text-neutral-400">Instant Online Scheduling</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[10px] font-tech font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 " />
                    Bays Open Today
                  </span>
                </div>

                {/* Next available slot widget */}
                <div className="grid grid-cols-2 gap-3 mb-5">
                  <div className="p-3 rounded-xl bg-white/4 border border-white/6">
                    <div className="flex items-center gap-1.5 text-neutral-400 text-[11px] mb-1 font-tech">
                      <Calendar className="w-3.5 h-3.5 text-[#ff5500]" />
                      <span>Earliest Slot</span>
                    </div>
                    <div className="text-xs font-bold text-white">Today Available</div>
                    <div className="text-[10px] text-neutral-400">2:30 PM & 4:15 PM</div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/4 border border-white/6">
                    <div className="flex items-center gap-1.5 text-neutral-400 text-[11px] mb-1 font-tech">
                      <Clock className="w-3.5 h-3.5 text-[#ff5500]" />
                      <span>Inspection</span>
                    </div>
                    <div className="text-xs font-bold text-white">40-Point Check</div>
                    <div className="text-[10px] text-emerald-400 font-medium">Complimentary</div>
                  </div>
                </div>

                {/* Popular Services Quick Selector */}
                <div className="space-y-2 mb-5">
                  <span className="text-[11px] font-tech uppercase tracking-wider text-neutral-400 block">
                    Fast Lane Quick Select
                  </span>
                  
                  <button
                    onClick={onBookClick}
                    className="w-full flex items-center justify-between p-2.5 rounded-lg bg-[#1c1c1f] hover:bg-[#232323] border border-white/6 hover:border-[#ff5500]/40 transition-all text-left group"
                  >
                    <div className="flex items-center gap-2.5">
                      <Wrench className="w-4 h-4 text-[#ff5500]" />
                      <div>
                        <div className="text-xs font-semibold text-neutral-200 group-hover:text-white">Full Periodic Maintenance</div>
                        <div className="text-[10px] text-neutral-400">Oil, Filters, 40-pt safety audit</div>
                      </div>
                    </div>
                    <span className="text-xs font-tech font-bold text-neutral-300 group-hover:text-[#ff5500] transition-colors">
                      From ₹3,199
                    </span>
                  </button>

                  <button
                    onClick={onBookClick}
                    className="w-full flex items-center justify-between p-2.5 rounded-lg bg-[#1c1c1f] hover:bg-[#232323] border border-white/6 hover:border-[#ff5500]/40 transition-all text-left group"
                  >
                    <div className="flex items-center gap-2.5">
                      <Cpu className="w-4 h-4 text-[#ff5500]" />
                      <div>
                        <div className="text-xs font-semibold text-neutral-200 group-hover:text-white">Computer ECU Diagnostics</div>
                        <div className="text-[10px] text-neutral-400">Full vehicle code scan & report</div>
                      </div>
                    </div>
                    <span className="text-xs font-tech font-bold text-neutral-300 group-hover:text-[#ff5500] transition-colors">
                      From ₹1,499
                    </span>
                  </button>
                </div>

                {/* Action button inside card */}
                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={onBookClick}
                  className="w-full py-3 px-4 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] transition-colors text-white font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <Shield className="w-4 h-4" />
                  <span>Schedule Service with Warranty</span>
                </motion.button>

                <p className="text-[10px] text-center text-neutral-400 mt-2.5">
                  No advance payment needed • Pay after satisfaction
                </p>
              </div>
            </motion.div>
          </div>

        </div>
      </div>

    </section>
  );
};
