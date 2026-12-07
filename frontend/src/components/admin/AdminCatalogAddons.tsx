import { Eye, EyeOff, Pencil, Plus } from 'lucide-react';
import { type CatalogModel } from './useCatalogManagement';
import { cardCls, ghostBtn, HiddenBadge, primaryBtn } from './catalogUi';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Every add-on (extras a customer can tick while booking), hidden ones too. */
export const AdminCatalogAddons = ({ m }: { m: CatalogModel }) => (
  <section aria-labelledby="catalog-addons" className={cardCls}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 id="catalog-addons" className="font-tech text-sm font-semibold text-white">Add-ons</h3>
      <button type="button" onClick={() => m.setAddonEditor('new')} className={`${primaryBtn} flex items-center gap-1.5`}>
        <Plus aria-hidden="true" className="w-4 h-4" /> New add-on
      </button>
    </div>
    <p className="text-xs text-neutral-400">Prices of existing add-ons are changed in the Pricing tab.</p>
    <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {m.addons.map((a) => {
        const hidden = a.active === false;
        return (
          <li key={a.id} className={`p-4 rounded-lg bg-black/30 border border-white/[0.06] flex items-start justify-between gap-3 ${hidden ? 'opacity-60' : ''}`}>
            <div className="text-xs space-y-1">
              <p className="text-white font-semibold text-sm">{a.title} {hidden && <span className={HiddenBadge}>Hidden</span>}</p>
              <p className="text-neutral-400 line-clamp-2">{a.description}</p>
              <p className="font-mono text-neutral-300">{inr(a.priceEconomy)} / {inr(a.pricePremium)} / {inr(a.priceLuxury)}</p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button type="button" onClick={() => m.setAddonEditor(a)} className={ghostBtn} aria-label={`Edit ${a.title}`}>
                <Pencil aria-hidden="true" className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => m.toggleAddon(a)} disabled={m.busy === `addon:${a.id}`} className={ghostBtn}
                aria-label={hidden ? `Show ${a.title}` : `Hide ${a.title}`}>
                {hidden ? <Eye aria-hidden="true" className="w-3.5 h-3.5" /> : <EyeOff aria-hidden="true" className="w-3.5 h-3.5" />}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  </section>
);
