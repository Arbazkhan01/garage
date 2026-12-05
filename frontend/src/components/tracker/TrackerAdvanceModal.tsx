import { useRef, useState } from 'react';
import { Wallet, XCircle } from 'lucide-react';
import { AdvanceRequirement, Booking } from '../../types';
import { reportError } from '../../services/apiClient';
import { AdvanceService, inr } from '../../services/advanceService';
import { AuthService } from '../../services/authService';
import { can } from '../../services/permissions';
import { useDialogA11y } from '../a11y';
import { AdminAdvanceModal } from '../admin/AdminAdvanceModal';

const REASON_TEXT = {
  big_quote: 'Big quotation',
  owes_money: 'Customer still owes money on earlier bills',
  waived_before: 'Money was waived for this customer before',
} as const;

/** Work can't start yet: collect the advance (and old dues), or the owner starts it anyway with a reason. */
export const TrackerAdvanceModal = (props: { booking: Booking; requirement: AdvanceRequirement; onClose: () => void; onReady: () => void }) => {
  const { booking, requirement: req, onClose, onReady } = props;
  const dialogRef = useDialogA11y<HTMLDivElement>(true, onClose);
  const owner = can(AuthService.getCurrentUser(), 'credit.approve');
  const [recording, setRecording] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const startAnyway = async () => {
    if (busyRef.current || !reason.trim()) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await AdvanceService.override(booking.id, reason.trim());
      onReady();
    } catch (err) {
      reportError(err);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // The server accepts up to max(estimate, approved quotation); the requirement's base is the quotation (minus any insurer share).
  const cap = Math.max(req.base ?? 0, req.required, req.paid + req.missing);
  if (recording) return <AdminAdvanceModal booking={booking} cap={cap} onClose={() => { setRecording(false); onReady(); }} />;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="advance-gate-title" tabIndex={-1}
        className="bg-[#141416] border border-white/15 rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 text-sm">
        <div className="flex justify-between items-start">
          <h3 id="advance-gate-title" className="text-lg font-bold text-white flex items-center gap-2">
            <Wallet aria-hidden="true" className="w-5 h-5 text-[#ff5500]" />Advance needed to start work
          </h3>
          <button type="button" aria-label="Close" onClick={onClose} className="text-neutral-500 hover:text-white p-1"><XCircle aria-hidden="true" className="w-6 h-6" /></button>
        </div>
        {(req.reasons ?? []).length > 0 && (
          <ul className="text-xs text-amber-300 list-disc pl-4">{req.reasons!.map((r) => <li key={r}>{REASON_TEXT[r]}</li>)}</ul>
        )}
        <dl className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">Advance</dt><dd className="text-white font-mono">{inr(req.required)}</dd></div>
          <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">Paid</dt><dd className="text-white font-mono">{inr(req.paid)}</dd></div>
          <div className="rounded-lg bg-black/40 p-2"><dt className="text-neutral-500">Missing</dt><dd className="text-[#ff7a33] font-mono">{inr(req.missing)}</dd></div>
        </dl>
        {req.oldDuesTotal > 0 && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/[0.06] p-3 text-xs space-y-1">
            <p className="text-red-300 font-semibold">Old dues to clear first: {inr(req.oldDuesTotal)}</p>
            <ul className="text-neutral-300">{(req.oldDues ?? []).map((p) => <li key={p.invoiceId} className="font-mono">{p.invoiceNumber} · {inr(p.remaining)}</li>)}</ul>
            <p className="text-neutral-400">Record those payments in Admin › Dues (Record payment).</p>
          </div>
        )}
        {req.missing > 0 && (
          <button type="button" onClick={() => setRecording(true)} className="w-full py-2.5 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-bold">
            Record advance
          </button>
        )}
        {owner && (
          <div className="border-t border-white/10 pt-3 space-y-2">
            <label htmlFor="advance-override-reason" className="block text-xs text-neutral-400">Owner: start without the advance (reason)</label>
            <input id="advance-override-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Regular fleet customer" className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white" />
            <button type="button" disabled={busy || !reason.trim()} onClick={startAnyway}
              className="w-full py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white font-bold disabled:opacity-50">
              {busy ? 'Saving…' : 'Start without advance'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
