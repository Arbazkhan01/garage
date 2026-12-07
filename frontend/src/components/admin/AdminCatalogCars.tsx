import { useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Search } from 'lucide-react';
import { type CatalogModel } from './useCatalogManagement';
import { cardCls, fieldCls, ghostBtn, HiddenBadge, primaryBtn } from './catalogUi';

/** Car brands with their models; each brand opens in the editor, or can be hidden as a whole. */
export const AdminCatalogCars = ({ m }: { m: CatalogModel }) => {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const brands = m.brands.filter(
    (b) => !q || b.name.toLowerCase().includes(q) || b.models.some((mo) => mo.name.toLowerCase().includes(q)),
  );

  return (
    <section aria-labelledby="catalog-cars" className={cardCls}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="catalog-cars" className="font-tech text-sm font-semibold text-white">Car brands and models</h3>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search aria-hidden="true" className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <label htmlFor="catalog-car-search" className="sr-only">Search brands and models</label>
            <input id="catalog-car-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brand or model" className={`${fieldCls} pl-9 text-xs w-56`} />
          </div>
          <button type="button" onClick={() => m.setBrandEditor('new')} className={`${primaryBtn} flex items-center gap-1.5`}>
            <Plus aria-hidden="true" className="w-4 h-4" /> New brand
          </button>
        </div>
      </div>

      <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {brands.map((b) => {
          const hidden = b.active === false;
          const shown = b.models.filter((mo) => !mo.hidden);
          return (
            <li key={b.name} className={`p-4 rounded-lg bg-black/30 border border-white/[0.06] space-y-3 ${hidden ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-white font-semibold text-sm flex items-center gap-2">
                    {b.name} {hidden && <span className={HiddenBadge}>Hidden</span>}
                  </p>
                  <p className="text-[11px] text-neutral-500 font-tech uppercase tracking-wider">{b.category} · {b.country || 'n/a'}</p>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => m.setBrandEditor(b)} className={ghostBtn} aria-label={`Edit ${b.name}`}>
                    <Pencil aria-hidden="true" className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => m.toggleBrand(b)} disabled={m.busy === `brand:${b.name}`} className={ghostBtn}
                    aria-label={hidden ? `Show ${b.name}` : `Hide ${b.name}`}>
                    {hidden ? <Eye aria-hidden="true" className="w-3.5 h-3.5" /> : <EyeOff aria-hidden="true" className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <p className="text-xs text-neutral-300">
                {shown.map((mo) => mo.name).join(', ') || 'No models shown'}
                {b.models.length > shown.length && (
                  <span className="text-neutral-500"> (+{b.models.length - shown.length} hidden)</span>
                )}
              </p>
            </li>
          );
        })}
      </ul>
      {brands.length === 0 && <p className="text-xs text-neutral-500">No brand or model matches "{query}".</p>}
    </section>
  );
};
