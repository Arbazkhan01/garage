import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { VehicleBrand, VehicleModel } from '../../types';
import { useDialogA11y } from '../a11y';
import { type CatalogModel } from './useCatalogManagement';
import { AdminModelEditor } from './AdminModelEditor';
import { dialogCls, fieldCls, ghostBtn, labelCls, overlayCls, primaryBtn, SEGMENTS } from './catalogUi';

const blankModel = (category: VehicleModel['category']): VehicleModel => ({
  name: '', category, variants: [{ name: 'Standard', fuelTypes: ['Petrol'], multiplier: 1 }],
});

/** First problem that would stop the save, or null. Mirrors the server's checks. */
function problem(b: VehicleBrand): string | null {
  if (!b.name.trim()) return 'Give the brand a name.';
  if (b.models.length === 0) return 'Add at least one model.';
  const names = new Set<string>();
  for (const mo of b.models) {
    if (!mo.name.trim()) return 'Every model needs a name.';
    if (names.has(mo.name.trim().toLowerCase())) return `Two models are called ${mo.name}.`;
    names.add(mo.name.trim().toLowerCase());
    if (mo.variants.length === 0) return `${mo.name} needs at least one variant.`;
    const vs = new Set<string>();
    for (const v of mo.variants) {
      if (!v.name.trim()) return `Every variant of ${mo.name} needs a name.`;
      if (vs.has(v.name.trim().toLowerCase())) return `${mo.name} has two variants called ${v.name}.`;
      vs.add(v.name.trim().toLowerCase());
      if (v.fuelTypes.length === 0) return `Pick a fuel type for ${mo.name} ${v.name}.`;
      if (!(v.multiplier >= 0.5 && v.multiplier <= 10)) return `Price factor for ${mo.name} ${v.name} must be between 0.5 and 10.`;
    }
  }
  return null;
}

const trimmed = (b: VehicleBrand): VehicleBrand => ({
  ...b,
  name: b.name.trim(),
  country: b.country.trim(),
  models: b.models.map((mo) => ({ ...mo, name: mo.name.trim(), variants: mo.variants.map((v) => ({ ...v, name: v.name.trim() })) })),
});

/** Add a brand, or edit one: segment, models and variants. Saved models/variants can be hidden, not removed. */
export const AdminBrandEditorModal = ({ m }: { m: CatalogModel }) => {
  const original = m.brandEditor === 'new' ? null : m.brandEditor;
  const [draft, setDraft] = useState<VehicleBrand>(() =>
    original ? structuredClone(original) : { name: '', country: 'India', category: 'economy', models: [blankModel('economy')], active: true },
  );
  const close = () => m.setBrandEditor(null);
  const ref = useDialogA11y<HTMLDivElement>(true, close);
  const issue = problem(draft);
  const saving = m.busy === `brand:${(original?.name ?? draft.name.trim())}`;

  const setModel = (i: number, mo: VehicleModel) => setDraft({ ...draft, models: draft.models.map((x, j) => (j === i ? mo : x)) });
  const save = async () => {
    if (issue) return;
    if (await m.saveBrand(trimmed(draft), !original)) close();
  };

  return (
    <div className={overlayCls}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="brand-editor-title" tabIndex={-1} className={`${dialogCls} max-w-3xl`}>
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="brand-editor-title" className="font-bold text-lg text-white">{original ? `Edit ${original.name}` : 'New car brand'}</h3>
          <button type="button" aria-label="Close" onClick={close} className="text-neutral-400 hover:text-white">✕</button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label htmlFor="brand-name" className={labelCls}>Brand name</label>
            <input id="brand-name" value={draft.name} disabled={!!original} onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Hyundai" className={`${fieldCls} disabled:opacity-60`} />
          </div>
          <div>
            <label htmlFor="brand-country" className={labelCls}>Country</label>
            <input id="brand-country" value={draft.country} onChange={(e) => setDraft({ ...draft, country: e.target.value })} className={fieldCls} />
          </div>
          <div>
            <label htmlFor="brand-segment" className={labelCls}>Default segment</label>
            <select id="brand-segment" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as VehicleBrand['category'] })} className={fieldCls}>
              {SEGMENTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
        </div>
        <p className="text-[11px] text-neutral-500">
          The segment (economy, premium or luxury) picks which price column a car pays. Each model can have its own segment.
        </p>

        <div className="space-y-3 text-xs">
          {draft.models.map((mo, i) => {
            const savedModel = original && i < original.models.length ? original.models[i] : null;
            return (
              <AdminModelEditor key={i} idx={i} model={mo} saved={!!savedModel} savedVariants={savedModel?.variants.length ?? 0}
                onChange={(next) => setModel(i, next)}
                onRemove={() => setDraft({ ...draft, models: draft.models.filter((_, j) => j !== i) })} />
            );
          })}
          <button type="button" onClick={() => setDraft({ ...draft, models: [...draft.models, blankModel(draft.category)] })}
            className={`${ghostBtn} flex items-center gap-1.5`}>
            <Plus aria-hidden="true" className="w-3.5 h-3.5" /> Add model
          </button>
        </div>

        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-end gap-3">
          {issue && <p role="status" className="text-xs text-amber-400 mr-auto">{issue}</p>}
          <button type="button" onClick={close} className={ghostBtn}>Cancel</button>
          <button type="button" onClick={save} disabled={!!issue || saving} className={primaryBtn}>
            {saving ? 'Saving...' : original ? 'Save brand' : 'Add brand'}
          </button>
        </div>
      </div>
    </div>
  );
};
