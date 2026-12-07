import { useState } from 'react';
import { reportError, showToast } from '../../services/apiClient';
import { SiteContentStore, type SiteOffer } from '../../services/siteContentStore';
import { cardCls, fieldCls, labelCls, primaryBtn } from './catalogUi';

/** The home page "Book today" banner: an offer, or (switched off) the regular "Ready for your next service?" text. */
export const AdminOfferEditor = ({ initial }: { initial: SiteOffer }) => {
  const [offer, setOffer] = useState<SiteOffer>(initial);
  const [busy, setBusy] = useState(false);
  const set = (part: Partial<SiteOffer>) => setOffer({ ...offer, ...part });
  const issue = !offer.badge.trim() ? 'Add a short badge, e.g. "Diwali offer".' : offer.title.trim().length < 2 ? 'Add a heading.' : null;

  const save = async () => {
    if (issue) return;
    setBusy(true);
    try {
      await SiteContentStore.saveOffer({ ...offer, badge: offer.badge.trim(), title: offer.title.trim(), text: offer.text.trim() });
      showToast(offer.enabled ? 'Offer is live on the website' : 'Offer switched off');
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="site-offer" className={cardCls}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="site-offer" className="font-tech text-sm font-semibold text-white">Offer banner (home page)</h3>
        <label htmlFor="offer-enabled" className="flex items-center gap-2 text-xs text-neutral-300">
          <input id="offer-enabled" type="checkbox" checked={offer.enabled} onChange={(e) => set({ enabled: e.target.checked })} className="accent-[#ff5500]" />
          Show this offer
        </label>
      </div>
      <p className="text-xs text-neutral-400">Switched off, the banner says "Ready for your next service?" instead.</p>
      <div className="grid grid-cols-1 sm:grid-cols-[12rem_1fr] gap-3 text-xs">
        <div>
          <label htmlFor="offer-badge" className={labelCls}>Badge</label>
          <input id="offer-badge" value={offer.badge} maxLength={40} onChange={(e) => set({ badge: e.target.value })} className={fieldCls} />
        </div>
        <div>
          <label htmlFor="offer-title" className={labelCls}>Heading</label>
          <input id="offer-title" value={offer.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} className={fieldCls} />
        </div>
      </div>
      <div className="text-xs">
        <label htmlFor="offer-text" className={labelCls}>Details (dates, conditions)</label>
        <textarea id="offer-text" rows={2} value={offer.text} maxLength={400} onChange={(e) => set({ text: e.target.value })} className={fieldCls} />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {issue && <p role="status" className="text-xs text-amber-400 mr-auto">{issue}</p>}
        <button type="button" onClick={save} disabled={!!issue || busy} className={primaryBtn}>{busy ? 'Saving...' : 'Save offer'}</button>
      </div>
    </section>
  );
};
