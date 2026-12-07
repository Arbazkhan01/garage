import React from 'react';
import { useSiteContent } from '../services/siteContentStore';
import { responsiveImage } from '../config/images';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

/** "Meet the team". Edited in the admin "Website" tab; renders nothing while the team list is empty. */
export const TeamSection: React.FC = () => {
  const { team } = useSiteContent();
  if (team.length === 0) return null;

  return (
    <section id="team" className="relative py-16 sm:py-24 lg:py-32 bg-[#131316] border-t border-white/5">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="flex items-center justify-center gap-3 mb-5">
            <span className="w-7 h-px bg-[#ff5500]" />
            <span className="eyebrow">Our team</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-display font-black text-white tracking-tight">The people who work on your car</h2>
        </div>

        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {team.map((p) => (
            <li key={p.name} className="rounded-2xl bg-[#141416] border border-white/10 p-6 text-center">
              {p.photo ? (
                <img
                  {...responsiveImage(p.photo, '96px')}
                  alt={p.name}
                  loading="lazy"
                  className="w-24 h-24 rounded-full object-cover mx-auto mb-4 border border-white/10"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-24 h-24 rounded-full mx-auto mb-4 bg-[#1c1c1f] border border-white/10 flex items-center justify-center text-2xl font-display text-[#ff6a1a]"
                >
                  {initials(p.name)}
                </div>
              )}
              <h3 className="text-lg font-semibold text-white">{p.name}</h3>
              <p className="text-sm lg:text-base text-[#ff6a1a]">{p.role}</p>
              {p.yearsExperience ? (
                <p className="text-xs lg:text-sm text-neutral-400 mt-2">{p.yearsExperience} years experience</p>
              ) : null}
              {p.note ? <p className="text-xs lg:text-sm text-neutral-400 mt-1">{p.note}</p> : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};
