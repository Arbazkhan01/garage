import { useEffect, useState } from 'react';
import { StatItem, TeamMember, TestimonialItem } from '../types';
import { OPENING_OFFER, STATS_DATA, TEAM_MEMBERS, TESTIMONIALS_DATA } from '../data/automotiveData';
import { Api } from './apiClient';

export interface SiteOffer {
  enabled: boolean;
  badge: string;
  title: string;
  text: string;
}

export interface SiteContent {
  /** null = show the regular "Ready for your next service?" banner. */
  offer: SiteOffer | null;
  stats: StatItem[];
  team: TeamMember[];
  /** Approved customer reviews; the bundled testimonials until there is at least one. */
  testimonials: TestimonialItem[];
}

export const BUNDLED_CONTENT: SiteContent = {
  offer: OPENING_OFFER ? { enabled: true, ...OPENING_OFFER } : null,
  stats: STATS_DATA,
  team: TEAM_MEMBERS,
  testimonials: TESTIMONIALS_DATA,
};

type Settings = { site_offer?: SiteOffer; site_stats?: { items: StatItem[] }; site_team?: { members: TeamMember[] } };

/**
 * Website content the owner edits in the admin "Website" tab (stored in the DB). Pages render the bundled
 * text first (prerendered HTML and hydration match), then swap in the live content, like CatalogStore.
 */
export class SiteContentStore {
  static content: SiteContent = BUNDLED_CONTENT;
  static live = false;
  private static pending: Promise<void> | null = null;
  private static listeners = new Set<() => void>();

  static load(force = false): Promise<void> {
    if (this.pending && !force) return this.pending;
    this.pending = (async () => {
      try {
        const [settings, reviews] = await Promise.all([
          Api.get<Settings>('/api/settings'),
          Api.get<TestimonialItem[]>('/api/reviews').catch(() => [] as TestimonialItem[]),
        ]);
        this.content = {
          offer: settings.site_offer ? (settings.site_offer.enabled ? settings.site_offer : null) : BUNDLED_CONTENT.offer,
          stats: settings.site_stats?.items?.length ? settings.site_stats.items : BUNDLED_CONTENT.stats,
          team: settings.site_team ? settings.site_team.members : BUNDLED_CONTENT.team,
          testimonials: reviews.length ? reviews : BUNDLED_CONTENT.testimonials,
        };
        this.live = true;
        this.listeners.forEach((fn) => fn());
      } catch {
        this.pending = null; // keep the bundled content
      }
    })();
    return this.pending;
  }

  static subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Raw saved values for the editor (undefined = never saved, the site shows the bundled text). */
  static async saved(): Promise<Settings> {
    return Api.get<Settings>('/api/settings');
  }

  static async saveOffer(offer: SiteOffer): Promise<void> {
    await Api.put('/api/site-content/offer', { ...offer });
    await this.load(true);
  }

  static async saveStats(items: StatItem[]): Promise<void> {
    await Api.put('/api/site-content/stats', { items } as any);
    await this.load(true);
  }

  static async saveTeam(members: TeamMember[]): Promise<void> {
    await Api.put('/api/site-content/team', { members } as any);
    await this.load(true);
  }
}

/** Bundled content on the first render (server and client agree), live content once loaded. */
export function useSiteContent(): SiteContent {
  const [, setVersion] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    const off = SiteContentStore.subscribe(() => setVersion((v) => v + 1));
    SiteContentStore.load();
    return off;
  }, []);
  return ready ? SiteContentStore.content : BUNDLED_CONTENT;
}
