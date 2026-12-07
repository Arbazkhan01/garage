import React from 'react';
import { m as motion } from 'motion/react';
import { useSiteContent } from '../services/siteContentStore';
import { Award, Car, ThumbsUp, Clock } from 'lucide-react';

const ICONS = [Award, Car, ThumbsUp, Clock];

// The numbers are plain text (no count-up animation) so the prerendered HTML that Google and
// slow phones see shows the real values, not "0".
export const StatsStrip: React.FC = () => {
  const { stats } = useSiteContent();
  return (
  <section className="relative z-20 border-y border-white/10 bg-gradient-to-b from-[#141416] to-[#0b0b0c]">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-6 divide-y lg:divide-y-0 lg:divide-x divide-white/10">
        {stats.map((stat, index) => {
          const IconComponent = ICONS[index % ICONS.length];
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.6, delay: index * 0.12 }}
              className={`flex flex-col items-center text-center ${index !== 0 ? 'pt-6 lg:pt-0 lg:pl-6' : ''}`}
            >
              <div className="w-10 h-10 rounded-xl bg-[#1c1c1f] border border-white/10 flex items-center justify-center text-[#ff5500] mb-3 shadow-inner">
                <IconComponent className="w-5 h-5" />
              </div>

              <div className="flex items-baseline justify-center gap-0.5">
                <span className="text-3xl sm:text-4xl lg:text-5xl font-display font-black text-white tracking-tight">
                  {stat.value.toLocaleString('en-IN')}
                </span>
                <span className="text-2xl sm:text-3xl font-display font-extrabold text-[#ff5500]">{stat.suffix}</span>
              </div>

              <h3 className="text-xs sm:text-sm font-tech font-bold uppercase tracking-wider text-neutral-200 mt-1">
                {stat.label}
              </h3>
              <p className="text-xs sm:text-xs text-neutral-400 mt-0.5 max-w-[200px]">{stat.sublabel}</p>
            </motion.div>
          );
        })}
      </div>
    </div>
  </section>
);
};
