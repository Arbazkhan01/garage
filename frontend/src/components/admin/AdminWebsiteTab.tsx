import { useEffect, useState } from 'react';
import { reportError } from '../../services/apiClient';
import { BUNDLED_CONTENT, SiteContentStore, type SiteOffer } from '../../services/siteContentStore';
import type { StatItem, TeamMember } from '../../types';
import { AdminOfferEditor } from './AdminOfferEditor';
import { AdminStatsEditor } from './AdminStatsEditor';
import { AdminTeamEditor } from './AdminTeamEditor';

type Loaded = { offer: SiteOffer; stats: StatItem[]; team: TeamMember[] };

/** Owner (content.manage): the home page offer banner, numbers strip and team. Reviews come from the Reviews tab. */
export const AdminWebsiteTab = () => {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    SiteContentStore.saved()
      .then((s) => setLoaded({
        // Never saved: start from what the website shows today (the bundled text).
        offer: s.site_offer ?? BUNDLED_CONTENT.offer ?? { enabled: false, badge: 'Offer', title: '', text: '' },
        stats: s.site_stats?.items ?? BUNDLED_CONTENT.stats,
        team: s.site_team?.members ?? BUNDLED_CONTENT.team,
      }))
      .catch(reportError);
  }, []);

  if (!loaded) return <p role="status" className="text-sm text-neutral-500">Loading the website content...</p>;
  return (
    <div className="space-y-6">
      <h2 className="sr-only">Website</h2>
      <p className="text-xs text-neutral-400 max-w-3xl">
        Changes show on the website straight away. Customer reviews you approve in the Reviews tab appear in the "Customer reviews" section.
        Search engines see the new text after the next website update (build).
      </p>
      <AdminOfferEditor initial={loaded.offer} />
      <AdminStatsEditor initial={loaded.stats} />
      <AdminTeamEditor initial={loaded.team} />
    </div>
  );
};
