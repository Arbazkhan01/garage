import { useState } from 'react';
import type { AddonOption } from '../../types';
import { useDialogA11y } from '../a11y';
import { type CatalogModel } from './useCatalogManagement';
import { dialogCls, fieldCls, ghostBtn, labelCls, overlayCls, primaryBtn, rupees, SEGMENTS } from './catalogUi';

const CATEGORIES: { id: AddonOption['category']; label: string }[] = [
  { id: 'engine', label: 'Engine' },
  { id: 'climate', label: 'AC & climate' },
  { id: 'wheels', label: 'Wheels & tyres' },
  { id: 'cleaning', label: 'Cleaning' },
  { id: 'safety', label: 'Safety' },
  { id: 'convenience', label: 'Convenience' },
];

/** Add an add-on (with its first prices), or edit an existing one's wording. */
export const AdminAddonEditorModal = ({ m }: { m: CatalogModel }) => {
  const original = m.addonEditor === 'new' ? null : m.addonEditor;
  const [title, setTitle] = useState(original?.title ?? '');
  const [description, setDescription] = useState(original?.description ?? '');
  const [category, setCategory] = useState<AddonOption['category']>(original?.category ?? 'engine');
  const [duration, setDuration] = useState(original?.duration ?? '');
  const [prices, setPrices] = useState({ economy: '', premium: '', luxury: '' });
  const close = () => m.setAddonEditor(null);
  const ref = useDialogA11y<HTMLDivElement>(true, close);

  const p = { economy: rupees(prices.economy), premium: rupees(prices.premium), luxury: rupees(prices.luxury) };
  const issue = title.trim().length < 2 ? 'Give the add-on a name.'
    : !original && Object.values(p).some((v) => v === null) ? 'Enter a price for each car segment (whole rupees).'
    : null;
  const saving = m.busy === `addon:${original?.id ?? 'new'}`;

  const save = async () => {
    if (issue) return;
    const text = { title: title.trim(), description: description.trim(), category, duration: duration.trim() || undefined };
    const ok = original
      ? await m.saveAddon(original.id, text)
      : await m.saveAddon(null, { ...text, priceEconomy: p.economy!, pricePremium: p.premium!, priceLuxury: p.luxury! });
    if (ok) close();
  };

  return (
    <div className={overlayCls}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="addon-editor-title" tabIndex={-1} className={`${dialogCls} max-w-lg`}>
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="addon-editor-title" className="font-bold text-lg text-white">{original ? `Edit ${original.title}` : 'New add-on'}</h3>
          <button type="button" aria-label="Close" onClick={close} className="text-neutral-400 hover:text-white">✕</button>
        </div>

        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_10rem] gap-3">
            <div>
              <label htmlFor="addon-title" className={labelCls}>Add-on name</label>
              <input id="addon-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Rat guard" className={fieldCls} />
            </div>
            <div>
              <label htmlFor="addon-category" className={labelCls}>Type</label>
              <select id="addon-category" value={category} onChange={(e) => setCategory(e.target.value as AddonOption['category'])} className={fieldCls}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="addon-desc" className={labelCls}>Description</label>
            <textarea id="addon-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={fieldCls} />
          </div>
          <div>
            <label htmlFor="addon-duration" className={labelCls}>Extra time (optional)</label>
            <input id="addon-duration" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="e.g. 30 mins" className={fieldCls} />
          </div>

          {original ? (
            <p className="text-neutral-500">To change this add-on's prices, use the Pricing tab.</p>
          ) : (
            <fieldset className="grid grid-cols-3 gap-3">
              <legend className={`${labelCls} mb-2`}>Price by car segment (₹)</legend>
              {SEGMENTS.map((s) => (
                <div key={s.id}>
                  <label htmlFor={`addon-price-${s.id}`} className={labelCls}>{s.label}</label>
                  <input id={`addon-price-${s.id}`} type="number" min={0} step={1} value={prices[s.id]}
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
            {saving ? 'Saving...' : original ? 'Save add-on' : 'Add add-on'}
          </button>
        </div>
      </div>
    </div>
  );
};
