import { useState } from 'react';
import { useDialogA11y } from '../a11y';
import { type CatalogModel } from './useCatalogManagement';
import { dialogCls, fieldCls, ghostBtn, labelCls, overlayCls, primaryBtn, rupees, SEGMENTS } from './catalogUi';

const CATEGORIES = [
  { id: 'mechanical', label: 'Mechanical' },
  { id: 'diagnostics', label: 'Diagnostics' },
  { id: 'detailing', label: 'Detailing' },
] as const;
type Category = (typeof CATEGORIES)[number]['id'];

/** Add a service (with its first prices), or edit an existing one's wording. */
export const AdminServiceEditorModal = ({ m }: { m: CatalogModel }) => {
  const original = m.serviceEditor === 'new' ? null : m.serviceEditor;
  const [title, setTitle] = useState(original?.title ?? '');
  const [category, setCategory] = useState<Category>(original && original.category !== 'all' ? original.category : 'mechanical');
  const [shortDesc, setShortDesc] = useState(original?.shortDesc ?? '');
  const [detailedDesc, setDetailedDesc] = useState(original?.detailedDesc ?? '');
  const [duration, setDuration] = useState(original?.duration ?? '');
  const [features, setFeatures] = useState((original?.features ?? []).join('\n'));
  const [inspection, setInspection] = useState(original?.isInspectionDependent ?? false);
  const [prices, setPrices] = useState({ economy: '', premium: '', luxury: '' });
  const close = () => m.setServiceEditor(null);
  const ref = useDialogA11y<HTMLDivElement>(true, close);

  const priceValues = { economy: rupees(prices.economy), premium: rupees(prices.premium), luxury: rupees(prices.luxury) };
  const issue = title.trim().length < 2 ? 'Give the service a name.'
    : !original && Object.values(priceValues).some((v) => v === null) ? 'Enter a price for each car segment (whole rupees).'
    : null;
  const saving = m.busy === `service:${original?.id ?? 'new'}`;

  const save = async () => {
    if (issue) return;
    const text = {
      title: title.trim(), category, shortDesc: shortDesc.trim(), detailedDesc: detailedDesc.trim(), duration: duration.trim(),
      features: features.split('\n').map((f) => f.trim()).filter(Boolean).slice(0, 20), isInspectionDependent: inspection,
    };
    const ok = original
      ? await m.saveService(original.id, text)
      : await m.saveService(null, { ...text, basePriceEconomy: priceValues.economy!, basePricePremium: priceValues.premium!, basePriceLuxury: priceValues.luxury! });
    if (ok) close();
  };

  return (
    <div className={overlayCls}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="service-editor-title" tabIndex={-1} className={`${dialogCls} max-w-xl`}>
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="service-editor-title" className="font-bold text-lg text-white">{original ? `Edit ${original.title}` : 'New service'}</h3>
          <button type="button" aria-label="Close" onClick={close} className="text-neutral-400 hover:text-white">✕</button>
        </div>

        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_10rem] gap-3">
            <div>
              <label htmlFor="svc-title" className={labelCls}>Service name</label>
              <input id="svc-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ceramic Coating" className={fieldCls} />
            </div>
            <div>
              <label htmlFor="svc-category" className={labelCls}>Type</label>
              <select id="svc-category" value={category} onChange={(e) => setCategory(e.target.value as Category)} className={fieldCls}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="svc-short" className={labelCls}>One-line summary</label>
            <input id="svc-short" value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} className={fieldCls} />
          </div>
          <div>
            <label htmlFor="svc-detail" className={labelCls}>Full description</label>
            <textarea id="svc-detail" rows={3} value={detailedDesc} onChange={(e) => setDetailedDesc(e.target.value)} className={fieldCls} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="svc-duration" className={labelCls}>Time taken</label>
              <input id="svc-duration" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="e.g. 3 - 4 Hours" className={fieldCls} />
            </div>
            <div className="flex items-end">
              <label htmlFor="svc-inspection" className="flex items-center gap-2 text-neutral-300 py-2">
                <input id="svc-inspection" type="checkbox" checked={inspection} onChange={(e) => setInspection(e.target.checked)} className="accent-[#ff5500]" />
                Starting price; final after inspection
              </label>
            </div>
          </div>
          <div>
            <label htmlFor="svc-features" className={labelCls}>What's included (one per line)</label>
            <textarea id="svc-features" rows={4} value={features} onChange={(e) => setFeatures(e.target.value)} className={fieldCls} />
          </div>

          {original ? (
            <p className="text-neutral-500">To change this service's prices, use the Pricing tab.</p>
          ) : (
            <fieldset className="grid grid-cols-3 gap-3">
              <legend className={`${labelCls} mb-2`}>Base price by car segment (₹)</legend>
              {SEGMENTS.map((s) => (
                <div key={s.id}>
                  <label htmlFor={`svc-price-${s.id}`} className={labelCls}>{s.label}</label>
                  <input id={`svc-price-${s.id}`} type="number" min={0} step={1} value={prices[s.id]}
                    onChange={(e) => setPrices({ ...prices, [s.id]: e.target.value })} className={`${fieldCls} font-mono text-right`} />
                </div>
              ))}
            </fieldset>
          )}
        </div>

        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-end gap-3">
          {issue && <p role="status" className="text-xs text-amber-400 mr-auto">{issue}</p>}
          <button type="button" onClick={close} className={ghostBtn}>Cancel</button>
          <button type="button" onClick={save} disabled={!!issue || saving} className={primaryBtn}>
            {saving ? 'Saving...' : original ? 'Save service' : 'Add service'}
          </button>
        </div>
      </div>
    </div>
  );
};
