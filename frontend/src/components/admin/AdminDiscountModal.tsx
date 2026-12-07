import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Invoice } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { InvoiceService } from '../../services/invoiceService';
import { useDialogA11y } from '../a11y';
import { dialogCls, fieldCls, ghostBtn, labelCls, overlayCls, primaryBtn } from './catalogUi';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Counter discount on an unpaid bill, before GST. Staff are held to the owner's % limit; the owner is not. */
export const AdminDiscountModal = ({ invoice, unlimited, onClose }: { invoice: Invoice; unlimited: boolean; onClose: () => void }) => {
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  const current = invoice.extraDiscount ?? 0;
  const base = invoice.subtotal - (invoice.discount - current); // before GST, after any booking coupon
  const [limit, setLimit] = useState<number | null>(null);
  const [amount, setAmount] = useState(current ? String(current) : '');
  const [reason, setReason] = useState(invoice.discountReason ?? '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    InvoiceService.getDiscountRules().then((r) => setLimit(r.staffMaxPercent)).catch(reportError);
  }, []);

  const value = Number(amount || 0);
  const cap = unlimited ? base : Math.floor((base * (limit ?? 0)) / 100);
  const taxable = base - value;
  const newTotal = taxable + Math.round(taxable * 0.09) * 2;
  const issue = !Number.isInteger(value) || value < 0 ? 'Enter a whole rupee amount.'
    : value > base ? `Can't be more than ${inr(base)}.`
    : value > cap ? `Up to ${limit}% (${inr(cap)}) without the owner.`
    : reason.trim().length < 2 ? 'Say why (the owner sees it in the audit trail).'
    : null;

  const submit = async () => {
    if (issue || busy) return;
    setBusy(true);
    try {
      const inv = await InvoiceService.setDiscount(invoice.id, value, reason.trim());
      showToast(value ? `Discount saved. New total ${inr(inv.total)}` : 'Discount removed');
      onClose();
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={overlayCls}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="discount-title" tabIndex={-1} className={`${dialogCls} max-w-md text-xs`}>
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="discount-title" className="font-bold text-lg text-white">Discount · {invoice.invoiceNumber}</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="text-neutral-400 hover:text-white"><X aria-hidden="true" className="w-5 h-5" /></button>
        </div>
        <p className="text-neutral-300">
          Bill before GST: <span className="font-mono text-white">{inr(base)}</span>.{' '}
          {unlimited ? 'As owner you can give any amount.' : limit !== null ? `You can give up to ${limit}% (${inr(cap)}).` : ''}
        </p>
        <div>
          <label htmlFor="discount-amount" className={labelCls}>Discount (₹, before GST; 0 removes it)</label>
          <input id="discount-amount" type="number" min={0} step={1} value={amount} onChange={(e) => setAmount(e.target.value)}
            className={`${fieldCls} font-mono text-right`} />
        </div>
        <div>
          <label htmlFor="discount-reason" className={labelCls}>Reason</label>
          <input id="discount-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
            placeholder="e.g. Regular customer" className={fieldCls} />
        </div>
        {!issue && <p className="text-neutral-400">New total with GST: about <span className="font-mono text-white">{inr(newTotal)}</span></p>}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-end gap-2">
          {issue && <p role="status" className="text-amber-400 mr-auto">{issue}</p>}
          <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
          <button type="button" onClick={submit} disabled={!!issue || busy} className={primaryBtn}>{busy ? 'Saving...' : 'Save discount'}</button>
        </div>
      </div>
    </div>
  );
};
