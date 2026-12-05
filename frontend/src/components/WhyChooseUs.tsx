import React from 'react';
import { m as motion } from 'motion/react';
import { 
  FileText, 
  Award, 
  Cpu, 
  Shield, 
  Smartphone, 
  CheckCircle2 
} from 'lucide-react';
import { WHY_CHOOSE_US_ITEMS, BRAND_INFO } from '../data/automotiveData';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  FileText,
  Award,
  Cpu,
  Shield,
  Smartphone,
  CheckCircle2
};

export const WhyChooseUs: React.FC = () => {
  return (
    <section id="why-us" className="relative py-16 sm:py-24 lg:py-36 bg-[#0b0b0c] overflow-hidden">
      {/* Radial lighting */}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="flex items-center justify-center gap-3 mb-5">
              <span className="w-7 h-px bg-[#ff5500]" />
              <span className="eyebrow">
              Why choose us
            </span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-display font-black text-white tracking-tight">
            Why car owners choose {BRAND_INFO.shortName}
          </h2>

          <p className="text-sm lg:text-base sm:text-base text-neutral-400 mt-4 leading-relaxed">
            Fair prices, honest advice and good work. No surprises on the bill.
          </p>
        </div>

        {/* 6 Features Staggered Grid */}
        <div className="flex md:grid overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-4 px-4 md:mx-0 md:px-0 pb-3 md:pb-0 gap-4 md:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {WHY_CHOOSE_US_ITEMS.map((item, index) => {
            const IconComp = ICON_MAP[item.iconName] || Shield;

            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.5, delay: index * 0.08 }}
                whileHover={{ y: -6 }}
                className="shrink-0 w-[82%] sm:w-[60%] md:w-auto snap-start group relative rounded-2xl bg-gradient-to-b from-[#151515] to-[#0e0e0e] border border-white/8 hover:border-[#ff5500]/40 p-7 transition-all duration-300 shadow-xl shadow-black/40 flex flex-col justify-between"
              >
                {/* Glow accent */}
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#ff5500]/5 rounded-bl-full group-hover:bg-[#ff5500]/10 transition-colors pointer-events-none" />

                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-xl bg-[#1c1c1f] border border-white/10 flex items-center justify-center text-[#ff5500] group-hover:bg-[#ff5500] group-hover:text-white transition-all duration-300 shadow-md">
                      <IconComp className="w-6 h-6" />
                    </div>

                    <span className="text-xs font-tech font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-white/4 border border-white/8 text-neutral-300 group-hover:text-[#ff5500] transition-colors">
                      {item.stat}
                    </span>
                  </div>

                  <h3 className="text-lg font-display font-bold text-white tracking-wide group-hover:text-[#ff5500] transition-colors">
                    {item.title}
                  </h3>

                  <p className="text-xs lg:text-sm sm:text-sm text-neutral-400 mt-2.5 leading-relaxed">
                    {item.description}
                  </p>
                </div>

              </motion.div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
