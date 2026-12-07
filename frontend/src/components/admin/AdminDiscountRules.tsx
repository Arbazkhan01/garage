import { useEffect, useState } from 'react';
import { reportError, showToast } from '../../services/apiClient';
import { InvoiceService } from '../../services/invoiceService';
import { fieldCls, primaryBtn } from './catalogUi';

/** Owner (discounts.approve): the biggest discount the counter may give on a bill without the owner. */
export const AdminDiscountRules = () => {
  const [saved, setSaved] = useState<number | null>(null);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    InvoiceService.getDiscountRules()
      .then((r) => {
        setSaved(r.staffMaxPercent);
        setValue(String(r.staffMaxPercent));
      })
      .catch(reportError);
  }, []);

  const n = Number(value);
  const valid = value.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 100;

  const save = async () => {
    if (!valid) return;
    setBusy(true);
    try {
      const r = await InvoiceService.saveDiscountRules(n);
      setSaved(r.staffMaxPercent);
      showToast(`Staff can now give up to ${r.staffMaxPercent}% discount`);
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  if (saved === null) return null;
  return (
    <section aria-labelledby="discount-rules" className="p-4 rounded-lg bg-black/30 border border-white/[0.06] flex flex-wrap items-end gap-4 text-xs">
      <div className="max-w-md">
        <h3 id="discount-rules" className="font-tech text-sm font-semibold text-white">Staff discount limit</h3>
        <p className="text-neutral-400 mt-1">The biggest discount (% of the bill before GST) your staff can give without you. Only you can give more.</p>
      </div>
      <div>
        <label htmlFor="discount-limit" className="block text-neutral-400 mb-1">Limit (%)</label>
        <input id="discount-limit" type="number" min={0} max={100} step={1} value={value} onChange={(e) => setValue(e.target.value)}
          className={`${fieldCls} w-24 text-right font-mono`} />
      </div>
      {valid && n !== saved && (
        <button type="button" onClick={save} disabled={busy} className={primaryBtn}>{busy ? 'Saving...' : 'Save limit'}</button>
      )}
    </section>
  );
};
