import React from 'react';
import { Facebook, Instagram, Star, Youtube } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';

const LINKS = [
  { key: 'googleBusiness', label: 'Google reviews', icon: Star },
  { key: 'instagram', label: 'Instagram', icon: Instagram },
  { key: 'facebook', label: 'Facebook', icon: Facebook },
  { key: 'youtube', label: 'YouTube', icon: Youtube },
] as const;

/** Icon links for the social profiles set in site.config.ts. Renders nothing when none are set. */
export const SocialLinks: React.FC<{ className?: string }> = ({ className = '' }) => {
  const links = LINKS.filter((l) => BRAND_INFO.social[l.key]);
  if (links.length === 0) return null;

  return (
    <ul className={`flex items-center gap-2 ${className}`}>
      {links.map(({ key, label, icon: Icon }) => (
        <li key={key}>
          <a
            href={BRAND_INFO.social[key]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${BRAND_INFO.name} on ${label}`}
            title={label}
            className="w-11 h-11 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-neutral-300 hover:text-white hover:border-[#ff5500]/60 transition-colors"
          >
            <Icon className="w-4 h-4" />
          </a>
        </li>
      ))}
    </ul>
  );
};
