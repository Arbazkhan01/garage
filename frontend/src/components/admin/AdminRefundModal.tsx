import { useState } from 'react';
import { X } from 'lucide-react';
import { Invoice, InvoiceRefund } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { InvoiceService } from '../../services/invoiceService';
import { useDialogA11y } from '../a11y';
import { dialogCls, fieldCls, ghostBtn, labelCls, overlayCls, primaryBtn } from './catalogUi';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const METHODS: InvoiceRefund['method'][] = ['Cash at Counter', 'UPI', 'Bank transfer', 'Card'];

/** Owner only: record money given back to the customer (up to what the bill shows as due back). */
export const AdminRefundModal = ({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) => {
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  const due = invoice.refundDue ?? 0;
  const [amount, setAmount] = useState(String(due));
  const [method, setMethod] = useState<InvoiceRefund['method']>('Cash at Counter');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const value = Number(amount);
  const valid = Number.isInteger(value) && value > 0 && value <= due;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      await InvoiceService.recordRefund(invoice.id, { amount: value, method, reference: reference.trim() || undefined, note: note.trim() || undefined });
      showToast(`Refund of ${inr(value)} recorded`);
      onClose();
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={overlayCls}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="refund-title" tabIndex={-1} className={`${dialogCls} max-w-md text-xs`}>
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="refund-title" className="font-bold text-lg text-white">Refund · {invoice.invoiceNumber}</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="text-neutral-400 hover:text-white"><X aria-hidden="true" className="w-5 h-5" /></button>
        </div>
        <p className="text-neutral-300">
          Due back to {invoice.customerName}: <strong className="text-white font-mono">{inr(due)}</strong>. Record it once the money has gone back.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="refund-amount" className={labelCls}>Amount (₹)</label>
            <input id="refund-amount" type="number" min={1} max={due} step={1} value={amount} onChange={(e) => setAmount(e.target.value)}
              className={`${fieldCls} font-mono text-right`} />
          </div>
          <div>
            <label htmlFor="refund-method" className={labelCls}>Paid back by</label>
            <select id="refund-method" value={method} onChange={(e) => setMethod(e.target.value as InvoiceRefund['method'])} className={fieldCls}>
              {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="refund-reference" className={labelCls}>UPI / bank reference (optional)</label>
          <input id="refund-reference" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} className={fieldCls} />
        </div>
        <div>
          <label htmlFor="refund-note" className={labelCls}>Note (optional)</label>
          <input id="refund-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={fieldCls} />
        </div>
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-end gap-2">
          {!valid && <p role="status" className="text-amber-400 mr-auto">Enter a whole amount from ₹1 to {inr(due)}.</p>}
          <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
          <button type="button" onClick={submit} disabled={!valid || busy} className={primaryBtn}>{busy ? 'Saving...' : 'Record refund'}</button>
        </div>
      </div>
    </div>
  );
};
