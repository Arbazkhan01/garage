import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Booking } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { BookingService } from '../../services/bookingService';
import { useDialogA11y } from '../a11y';

const METHODS = [
  { id: 'Cash at Counter', label: 'Cash' },
  { id: 'UPI', label: 'UPI to the shop' },
  { id: 'Card', label: 'Card machine' },
];

/** Money taken at the counter before the bill exists. It is applied to the invoice when that is made. */
/** `cap`: the most the server accepts (the booking estimate, or the approved quotation when that is larger). */
export const AdminAdvanceModal = ({ booking, onClose, cap }: { booking: Booking; onClose: () => void; cap?: number }) => {
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  const estimate = Math.max(booking.priceBreakdown.grandTotal, cap ?? 0);
  const [method, setMethod] = useState(METHODS[0].id);
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const busyRef = useRef(false);
  /** Same id on a double click or retry: the server records the advance once. */
  const txnRef = useRef(`ADV-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  const value = Number(amount);
  const valid = Number.isInteger(value) && value > 0 && value <= estimate;

  const save = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setSaving(true);
    try {
      await BookingService.recordAdvance(booking.id, method, value, reference.trim() || txnRef.current);
      showToast(`Advance of ₹${value.toLocaleString('en-IN')} saved for ${booking.id}`);
      onClose();
    } catch (err) {
      reportError(err);
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="advance-title" tabIndex={-1}
        className="bg-[#141416] border border-white/10 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="advance-title" className="font-bold text-lg text-white">Record advance · {booking.id}</h3>
          <button aria-label="Close" onClick={onClose} className="text-neutral-400 hover:text-white"><X aria-hidden="true" className="w-5 h-5" /></button>
        </div>
        <p className="text-neutral-400">
          {booking.customerName} · limit (estimate or approved quotation) <strong className="text-white font-mono">₹{estimate.toLocaleString('en-IN')}</strong>
          {(booking.advancePaid ?? 0) > 0 && <> · already paid <strong className="text-white font-mono">₹{booking.advancePaid!.toLocaleString('en-IN')}</strong></>}
        </p>
        <p className="text-neutral-500">No bill yet. This amount is taken off the bill automatically when it's made.</p>

        <fieldset className="space-y-2">
          <legend className="text-neutral-400 mb-1">How was it paid?</legend>
          {METHODS.map((m) => (
            <label key={m.id} htmlFor={`adv-${m.id}`} className="flex items-center gap-2 text-white">
              <input id={`adv-${m.id}`} type="radio" name="advance-method" checked={method === m.id} onChange={() => setMethod(m.id)} className="accent-[#ff5500]" />
              {m.label}
            </label>
          ))}
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="adv-amount" className="block text-neutral-400 mb-1">Amount (₹)</label>
            <input id="adv-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white font-mono" />
          </div>
          <div>
            <label htmlFor="adv-ref" className="block text-neutral-400 mb-1">Reference (optional)</label>
            <input id="adv-ref" value={reference} maxLength={80} onChange={(e) => setReference(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white" />
          </div>
        </div>
        {amount !== '' && !valid && <p role="alert" className="text-red-400">Enter an amount up to ₹{estimate.toLocaleString('en-IN')}.</p>}

        <button type="button" disabled={!valid || saving} onClick={save}
          className="w-full py-2.5 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-bold disabled:opacity-50">
          {saving ? 'Saving…' : 'Save advance'}
        </button>
      </div>
    </div>
  );
};
