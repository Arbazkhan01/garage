import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { StatItem } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { SiteContentStore } from '../../services/siteContentStore';
import { cardCls, fieldCls, ghostBtn, labelCls, primaryBtn } from './catalogUi';

/** The numbers strip under the hero ("10+ Years", "5,000+ Cars serviced"...). 1 to 6 items. */
export const AdminStatsEditor = ({ initial }: { initial: StatItem[] }) => {
  const [items, setItems] = useState<StatItem[]>(initial);
  const [busy, setBusy] = useState(false);
  const setItem = (i: number, part: Partial<StatItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...part } : x)));
  const issue = items.length === 0 ? 'Keep at least one number.'
    : items.some((s) => !s.label.trim()) ? 'Every number needs a label.'
    : items.some((s) => !Number.isInteger(s.value) || s.value < 0) ? 'Numbers must be whole and not negative.'
    : null;

  const save = async () => {
    if (issue) return;
    setBusy(true);
    try {
      await SiteContentStore.saveStats(items.map((s) => ({ ...s, label: s.label.trim(), sublabel: s.sublabel.trim(), suffix: s.suffix.trim() })));
      showToast('Numbers saved');
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="site-stats" className={cardCls}>
      <h3 id="site-stats" className="font-tech text-sm font-semibold text-white">Numbers strip (home page)</h3>
      <div className="space-y-2 text-xs">
        {items.map((s, i) => (
          <div key={i} className="grid grid-cols-2 sm:grid-cols-[7rem_4rem_1fr_1fr_auto] gap-2 items-end p-2 rounded bg-white/[0.02]">
            <div>
              <label htmlFor={`stat-${i}-value`} className={labelCls}>Number</label>
              <input id={`stat-${i}-value`} type="number" min={0} step={1} value={s.value} onChange={(e) => setItem(i, { value: Number(e.target.value) })}
                className={`${fieldCls} font-mono text-right`} />
            </div>
            <div>
              <label htmlFor={`stat-${i}-suffix`} className={labelCls}>After it</label>
              <input id={`stat-${i}-suffix`} value={s.suffix} maxLength={8} placeholder="+" onChange={(e) => setItem(i, { suffix: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label htmlFor={`stat-${i}-label`} className={labelCls}>Label</label>
              <input id={`stat-${i}-label`} value={s.label} maxLength={40} onChange={(e) => setItem(i, { label: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label htmlFor={`stat-${i}-sub`} className={labelCls}>Small text</label>
              <input id={`stat-${i}-sub`} value={s.sublabel} maxLength={80} onChange={(e) => setItem(i, { sublabel: e.target.value })} className={fieldCls} />
            </div>
            <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} className={`${ghostBtn} py-2`} aria-label={`Remove ${s.label || 'this number'}`}>
              <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {items.length < 6 && (
          <button type="button" onClick={() => setItems([...items, { value: 0, suffix: '+', label: '', sublabel: '' }])}
            className={`${ghostBtn} flex items-center gap-1.5 mr-auto`}>
            <Plus aria-hidden="true" className="w-3.5 h-3.5" /> Add number
          </button>
        )}
        {issue && <p role="status" className="text-xs text-amber-400">{issue}</p>}
        <button type="button" onClick={save} disabled={!!issue || busy} className={primaryBtn}>{busy ? 'Saving...' : 'Save numbers'}</button>
      </div>
    </section>
  );
};
