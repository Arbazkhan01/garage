import { Eye, EyeOff, Pencil, Plus } from 'lucide-react';
import { type CatalogModel } from './useCatalogManagement';
import { cardCls, ghostBtn, HiddenBadge, primaryBtn } from './catalogUi';

const inr = (n?: number) => `₹${(n ?? 0).toLocaleString('en-IN')}`;

/** Every service, hidden ones too: add, edit the wording, hide or show. */
export const AdminCatalogServices = ({ m }: { m: CatalogModel }) => (
  <section aria-labelledby="catalog-services" className={cardCls}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 id="catalog-services" className="font-tech text-sm font-semibold text-white">Services</h3>
      <button type="button" onClick={() => m.setServiceEditor('new')} className={`${primaryBtn} flex items-center gap-1.5`}>
        <Plus aria-hidden="true" className="w-4 h-4" /> New service
      </button>
    </div>
    <p className="text-xs text-neutral-400">Prices of existing services are changed in the Pricing tab.</p>
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-white/10 text-neutral-500 text-left whitespace-nowrap">
            <th scope="col" className="py-2 px-3 font-medium">Service</th>
            <th scope="col" className="py-2 px-2 font-medium">Type</th>
            <th scope="col" className="py-2 px-2 font-medium text-right">Economy / Premium / Luxury</th>
            <th scope="col" className="py-2 px-3"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {m.services.map((s) => {
            const hidden = s.active === false;
            return (
              <tr key={s.id} className={hidden ? 'opacity-60' : ''}>
                <td className="py-2.5 px-3">
                  <span className="text-white font-medium">{s.title}</span> {hidden && <span className={HiddenBadge}>Hidden</span>}
                  <p className="text-neutral-500 line-clamp-1">{s.shortDesc}</p>
                </td>
                <td className="py-2.5 px-2 capitalize text-neutral-300">{s.category}</td>
                <td className="py-2.5 px-2 text-right font-mono text-neutral-300 whitespace-nowrap">
                  {inr(s.basePriceEconomy)} / {inr(s.basePricePremium)} / {inr(s.basePriceLuxury)}
                </td>
                <td className="py-2.5 px-3">
                  <div className="flex justify-end gap-1.5">
                    <button type="button" onClick={() => m.setServiceEditor(s)} className={ghostBtn} aria-label={`Edit ${s.title}`}>
                      <Pencil aria-hidden="true" className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => m.toggleService(s)} disabled={m.busy === `service:${s.id}`} className={ghostBtn}
                      aria-label={hidden ? `Show ${s.title}` : `Hide ${s.title}`}>
                      {hidden ? <Eye aria-hidden="true" className="w-3.5 h-3.5" /> : <EyeOff aria-hidden="true" className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </section>
);
