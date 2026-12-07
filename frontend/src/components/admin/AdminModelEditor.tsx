import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import type { FuelType, VehicleModel, VehicleVariant } from '../../types';
import { fieldCls, ghostBtn, HiddenBadge, labelCls, SEGMENTS } from './catalogUi';

const FUELS: FuelType[] = ['Petrol', 'Diesel', 'CNG', 'Hybrid', 'Electric'];

type Props = {
  model: VehicleModel;
  idx: number;
  /** Saved before: can be hidden but not removed. */
  saved: boolean;
  /** How many of the variants (from the top) were saved before; those can only be hidden. */
  savedVariants: number;
  onChange: (model: VehicleModel) => void;
  onRemove: () => void;
};

/** One model inside the brand editor, with its variants (trims). */
export const AdminModelEditor = ({ model, idx, saved, savedVariants, onChange, onRemove }: Props) => {
  const setVariant = (i: number, v: Partial<VehicleVariant>) =>
    onChange({ ...model, variants: model.variants.map((x, j) => (j === i ? { ...x, ...v } : x)) });
  const addVariant = () => onChange({ ...model, variants: [...model.variants, { name: '', fuelTypes: ['Petrol'], multiplier: 1 }] });
  const removeVariant = (i: number) => onChange({ ...model, variants: model.variants.filter((_, j) => j !== i) });
  const id = `model-${idx}`;

  return (
    <fieldset className={`p-4 rounded-lg border border-white/[0.08] bg-black/20 space-y-3 ${model.hidden ? 'opacity-60' : ''}`}>
      <legend className="px-1 text-xs text-neutral-400 flex items-center gap-2">
        {model.name || 'New model'} {model.hidden && <span className={HiddenBadge}>Hidden</span>}
      </legend>
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_9rem_auto] gap-3 items-end">
        <div>
          <label htmlFor={`${id}-name`} className={labelCls}>Model name</label>
          <input id={`${id}-name`} value={model.name} disabled={saved} onChange={(e) => onChange({ ...model, name: e.target.value })}
            placeholder="e.g. Creta" className={`${fieldCls} disabled:opacity-60`} />
        </div>
        <div>
          <label htmlFor={`${id}-segment`} className={labelCls}>Segment</label>
          <select id={`${id}-segment`} value={model.category} onChange={(e) => onChange({ ...model, category: e.target.value as VehicleModel['category'] })} className={fieldCls}>
            {SEGMENTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        {saved ? (
          <button type="button" onClick={() => onChange({ ...model, hidden: !model.hidden })} className={`${ghostBtn} py-2 flex items-center gap-1.5`}>
            {model.hidden ? <Eye aria-hidden="true" className="w-3.5 h-3.5" /> : <EyeOff aria-hidden="true" className="w-3.5 h-3.5" />}
            {model.hidden ? 'Show model' : 'Hide model'}
          </button>
        ) : (
          <button type="button" onClick={onRemove} className={`${ghostBtn} py-2 flex items-center gap-1.5`}>
            <Trash2 aria-hidden="true" className="w-3.5 h-3.5" /> Remove
          </button>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-[11px] text-neutral-500">
          Variants. Price factor 1.00 = normal price; 1.10 = 10% more for a bigger engine or top trim.
        </p>
        {model.variants.map((v, i) => {
          const vid = `${id}-v${i}`;
          const isSaved = i < savedVariants;
          return (
            <div key={i} className={`grid grid-cols-1 md:grid-cols-[1fr_auto_6rem_auto] gap-2 items-end p-2 rounded bg-white/[0.02] ${v.hidden ? 'opacity-60' : ''}`}>
              <div>
                <label htmlFor={`${vid}-name`} className={labelCls}>Variant</label>
                <input id={`${vid}-name`} value={v.name} disabled={isSaved} onChange={(e) => setVariant(i, { name: e.target.value })}
                  placeholder="e.g. SX 1.5 Diesel" className={`${fieldCls} disabled:opacity-60`} />
              </div>
              <div role="group" aria-label={`Fuel types for ${v.name || 'new variant'}`} className="flex flex-wrap gap-1">
                {FUELS.map((f) => {
                  const on = v.fuelTypes.includes(f);
                  return (
                    <button key={f} type="button" aria-pressed={on}
                      onClick={() => setVariant(i, { fuelTypes: on ? v.fuelTypes.filter((x) => x !== f) : [...v.fuelTypes, f] })}
                      className={`px-2 py-1.5 rounded text-[11px] border ${on ? 'bg-[#ff5500]/15 border-[#ff5500]/60 text-white' : 'border-white/10 text-neutral-500'}`}>
                      {f}
                    </button>
                  );
                })}
              </div>
              <div>
                <label htmlFor={`${vid}-mult`} className={labelCls}>Price factor</label>
                <input id={`${vid}-mult`} type="number" step={0.01} min={0.5} max={10} value={v.multiplier}
                  onChange={(e) => setVariant(i, { multiplier: Number(e.target.value) })} className={`${fieldCls} font-mono text-right`} />
              </div>
              {isSaved ? (
                <button type="button" onClick={() => setVariant(i, { hidden: !v.hidden })} className={`${ghostBtn} py-2`}
                  aria-label={v.hidden ? `Show variant ${v.name}` : `Hide variant ${v.name}`}>
                  {v.hidden ? <Eye aria-hidden="true" className="w-3.5 h-3.5" /> : <EyeOff aria-hidden="true" className="w-3.5 h-3.5" />}
                </button>
              ) : (
                <button type="button" onClick={() => removeVariant(i)} className={`${ghostBtn} py-2`} aria-label="Remove this variant">
                  <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
        <button type="button" onClick={addVariant} className={`${ghostBtn} flex items-center gap-1.5`}>
          <Plus aria-hidden="true" className="w-3.5 h-3.5" /> Add variant
        </button>
      </div>
    </fieldset>
  );
};
