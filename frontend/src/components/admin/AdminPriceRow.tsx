import { useState } from 'react';
import { reportError, showToast } from '../../services/apiClient';
import { type SegmentPrices } from '../../services/catalogStore';

const SEGMENTS: (keyof SegmentPrices)[] = ['economy', 'premium', 'luxury'];
const LABEL: Record<keyof SegmentPrices, string> = { economy: 'Economy', premium: 'Premium', luxury: 'Luxury' };
const MAX = 10_000_000;

/** One editable price row: economy / premium / luxury, saved together. Save shows only after a change. */
export const AdminPriceRow = ({ id, title, note, prices, onSave }: {
  id: string;
  title: string;
  note?: string;
  prices: SegmentPrices;
  onSave: (prices: SegmentPrices) => Promise<void>;
}) => {
  const toText = (p: SegmentPrices) => ({ economy: String(p.economy), premium: String(p.premium), luxury: String(p.luxury) });
  const [draft, setDraft] = useState(toText(prices));
  const [saving, setSaving] = useState(false);

  const parsed = SEGMENTS.map((k) => Number(draft[k]));
  const valid = SEGMENTS.every((k, i) => draft[k].trim() !== '' && Number.isInteger(parsed[i]) && parsed[i] >= 0 && parsed[i] <= MAX);
  const dirty = SEGMENTS.some((k, i) => parsed[i] !== prices[k]);

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ economy: parsed[0], premium: parsed[1], luxury: parsed[2] });
      showToast(`Prices saved: ${title}`);
    } catch (err) {
      reportError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr className="hover:bg-white/[0.03]">
      <th scope="row" className="py-2.5 px-3 text-left font-semibold text-white">
        {title}
        {note && <span className="block text-[11px] font-normal text-amber-400">{note}</span>}
      </th>
      {SEGMENTS.map((k) => (
        <td key={k} className="py-2.5 px-2">
          <label htmlFor={`price-${id}-${k}`} className="sr-only">{`${title}, ${LABEL[k]} price in rupees`}</label>
          <div className="flex items-center rounded-lg bg-black/40 border border-white/10 focus-within:border-[#ff5500]/60">
            <span aria-hidden="true" className="pl-2 text-neutral-500">₹</span>
            <input id={`price-${id}-${k}`} type="number" inputMode="numeric" min={0} max={MAX} step={1} value={draft[k]}
              onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
              className="w-full min-w-[5.5rem] bg-transparent px-2 py-1.5 text-right font-mono text-white focus:outline-none" />
          </div>
        </td>
      ))}
      <td className="py-2.5 px-3 text-right whitespace-nowrap">
        {dirty && (
          <span className="inline-flex gap-1.5">
            <button type="button" onClick={() => setDraft(toText(prices))} className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white">
              Undo
            </button>
            <button type="button" onClick={save} disabled={!valid || saving} aria-label={`Save prices for ${title}`}
              className="px-2.5 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold disabled:opacity-50">
              {saving ? 'Saving...' : 'Save'}
            </button>
          </span>
        )}
      </td>
    </tr>
  );
};
