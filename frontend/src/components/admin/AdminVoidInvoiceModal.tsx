import { useState } from 'react';
import { X } from 'lucide-react';
import { Invoice } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { InvoiceService } from '../../services/invoiceService';
import { useDialogA11y } from '../a11y';
import { dialogCls, fieldCls, ghostBtn, labelCls, overlayCls } from './catalogUi';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Owner only: cancel a wrong bill. It stays on record as void; a fresh bill is made and payments move to it. */
export const AdminVoidInvoiceModal = ({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) => {
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = reason.trim().length >= 5;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      const { replacement } = await InvoiceService.voidInvoice(invoice.id, reason.trim());
      showToast(`Voided ${invoice.invoiceNumber}. New bill ${replacement.invoiceNumber}: ${inr(replacement.total)}`);
      onClose();
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={overlayCls}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="void-title" tabIndex={-1} className={`${dialogCls} max-w-md text-xs`}>
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="void-title" className="font-bold text-lg text-white">Void {invoice.invoiceNumber}</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="text-neutral-400 hover:text-white"><X aria-hidden="true" className="w-5 h-5" /></button>
        </div>
        <ul className="list-disc pl-4 space-y-1 text-neutral-300">
          <li>This bill ({inr(invoice.total)}) is kept on record as <strong className="text-white">void</strong>, never deleted.</li>
          <li>A fresh bill is made at once from the job card as it is now (fix the parts or labour there first).</li>
          <li>Money already paid ({inr(invoice.paidAmount ?? 0)}) counts towards the fresh bill. The customer is told.</li>
        </ul>
        <div>
          <label htmlFor="void-reason" className={labelCls}>Why is this bill wrong?</label>
          <textarea id="void-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
            placeholder="e.g. Brake pads charged twice" className={fieldCls} />
        </div>
        <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
          <button type="button" onClick={submit} disabled={!valid || busy}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold text-xs disabled:opacity-50">
            {busy ? 'Voiding...' : 'Void and make a fresh bill'}
          </button>
        </div>
      </div>
    </div>
  );
};
