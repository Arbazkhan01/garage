import { useState } from 'react';
import { X } from 'lucide-react';
import { Invoice } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { CounterPaymentMethod, InvoiceService } from '../../services/invoiceService';
import { balanceDue } from '../../services/paymentService';
import { useDialogA11y } from '../a11y';

const METHODS: { id: CounterPaymentMethod; label: string }[] = [
  { id: 'Cash at Counter', label: 'Cash' },
  { id: 'UPI', label: 'UPI to the shop (seen on the phone)' },
  { id: 'Card', label: 'Card machine' },
];

/** Staff record money taken at the workshop counter. */
export const AdminRecordPaymentModal = ({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) => {
  const due = balanceDue(invoice);
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  const [method, setMethod] = useState<CounterPaymentMethod>('Cash at Counter');
  const [amount, setAmount] = useState(String(due));
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const value = Number(amount);
  const valid = Number.isInteger(value) && value > 0 && value <= due;

  const save = async () => {
    setSaving(true);
    try {
      await InvoiceService.recordCounterPayment(invoice.id, method, value, reference.trim() || undefined);
      showToast(`Payment of ₹${value.toLocaleString('en-IN')} recorded for ${invoice.invoiceNumber}`);
      onClose();
    } catch (err) {
      reportError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="record-pay-title" tabIndex={-1}
        className="bg-[#141416] border border-white/10 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="record-pay-title" className="font-bold text-lg text-white">Record payment · {invoice.invoiceNumber}</h3>
          <button aria-label="Close" onClick={onClose} className="text-neutral-400 hover:text-white"><X aria-hidden="true" className="w-5 h-5" /></button>
        </div>
        <p className="text-neutral-400">{invoice.customerName} · balance due <strong className="text-white font-mono">₹{due.toLocaleString('en-IN')}</strong></p>

        <fieldset className="space-y-2">
          <legend className="text-neutral-400 mb-1">How was it paid?</legend>
          {METHODS.map((m) => (
            <label key={m.id} htmlFor={`rec-${m.id}`} className="flex items-center gap-2 text-white">
              <input id={`rec-${m.id}`} type="radio" name="record-method" checked={method === m.id} onChange={() => setMethod(m.id)} className="accent-[#ff5500]" />
              {m.label}
            </label>
          ))}
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="rec-amount" className="block text-neutral-400 mb-1">Amount (₹)</label>
            <input id="rec-amount" type="number" min={1} max={due} value={amount} onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 font-mono text-white focus:outline-none focus:border-[#ff5500]/60" />
          </div>
          <div>
            <label htmlFor="rec-ref" className="block text-neutral-400 mb-1">Reference (optional)</label>
            <input id="rec-ref" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} placeholder="UTR / slip no."
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 font-mono text-white focus:outline-none focus:border-[#ff5500]/60" />
          </div>
        </div>
        {!valid && <p role="alert" className="text-red-400">Enter a whole amount between ₹1 and ₹{due.toLocaleString('en-IN')}.</p>}

        <button type="button" onClick={save} disabled={!valid || saving}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:opacity-50">
          {saving ? 'Saving...' : `Record ₹${valid ? value.toLocaleString('en-IN') : '-'} received`}
        </button>
      </div>
    </div>
  );
};
