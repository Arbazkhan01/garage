import { useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { InsuranceClaim } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { InsuranceClaimInput, InsuranceService } from '../../services/insuranceService';

const field = 'w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white text-sm';
const empty: InsuranceClaimInput = { mode: 'cashless', insurerName: '', policyNumber: '', claimNumber: '', surveyorName: '', approvedAmount: null, notes: '' };

/** Staff: insurance details for this booking. Cashless: the approved amount is what the insurer pays the garage. */
export const TrackerInsuranceCard = ({ bookingId, claim, onSaved }: { bookingId: string; claim?: InsuranceClaim; onSaved: () => void }) => {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<InsuranceClaimInput>(empty);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const open = () => {
    setForm(claim ? { mode: claim.mode, insurerName: claim.insurerName, policyNumber: claim.policyNumber, claimNumber: claim.claimNumber,
      surveyorName: claim.surveyorName ?? '', approvedAmount: claim.approvedAmount ?? null, notes: claim.notes ?? '' } : empty);
    setEditing(true);
  };

  const save = async () => {
    if (busyRef.current || !form.insurerName.trim()) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await InsuranceService.save(bookingId, { ...form, insurerName: form.insurerName.trim() });
      showToast('Insurance claim saved');
      setEditing(false);
      onSaved();
    } catch (err) {
      reportError(err);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const id = (s: string) => `ins-${s}`;
  return (
    <section aria-labelledby="ins-title" className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 space-y-3 text-sm">
      <div className="flex items-center justify-between">
        <h2 id="ins-title" className="font-bold text-white flex items-center gap-2"><ShieldCheck aria-hidden="true" className="w-4 h-4 text-sky-300" />Insurance claim</h2>
        {!editing && <button type="button" onClick={open} className="text-xs text-sky-300 hover:underline">{claim ? 'Edit' : 'Add claim'}</button>}
      </div>
      {!editing && claim && (
        <p className="text-xs text-neutral-300">
          {claim.insurerName} · {claim.mode === 'cashless' ? 'Cashless' : 'Reimbursement'}
          {claim.claimNumber && ` · Claim ${claim.claimNumber}`}
          {claim.mode === 'cashless' && (claim.approvedAmount != null ? ` · Insurer pays ₹${claim.approvedAmount.toLocaleString('en-IN')}` : ' · Amount not approved yet')}
          {claim.customerRefundDue > 0 && <span className="block text-amber-300">Refund ₹{claim.customerRefundDue.toLocaleString('en-IN')} to the customer once the insurer pays.</span>}
        </p>
      )}
      {!editing && !claim && <p className="text-xs text-neutral-500">No insurance on this job.</p>}
      {editing && (
        <div className="grid sm:grid-cols-2 gap-3">
          <fieldset className="sm:col-span-2 flex gap-4 text-xs text-white">
            <legend className="sr-only">Claim type</legend>
            {(['cashless', 'reimbursement'] as const).map((mode) => (
              <label key={mode} htmlFor={id(mode)} className="flex items-center gap-1.5">
                <input id={id(mode)} type="radio" name="ins-mode" checked={form.mode === mode} onChange={() => setForm({ ...form, mode })} className="accent-[#ff5500]" />
                {mode === 'cashless' ? 'Cashless (insurer pays us)' : 'Reimbursement (customer pays, claims later)'}
              </label>
            ))}
          </fieldset>
          <div><label htmlFor={id('insurer')} className="block text-xs text-neutral-400 mb-1">Insurer</label>
            <input id={id('insurer')} value={form.insurerName} maxLength={120} onChange={(e) => setForm({ ...form, insurerName: e.target.value })} className={field} /></div>
          <div><label htmlFor={id('policy')} className="block text-xs text-neutral-400 mb-1">Policy number</label>
            <input id={id('policy')} value={form.policyNumber} maxLength={80} onChange={(e) => setForm({ ...form, policyNumber: e.target.value })} className={field} /></div>
          <div><label htmlFor={id('claimno')} className="block text-xs text-neutral-400 mb-1">Claim number</label>
            <input id={id('claimno')} value={form.claimNumber} maxLength={80} onChange={(e) => setForm({ ...form, claimNumber: e.target.value })} className={field} /></div>
          <div><label htmlFor={id('surveyor')} className="block text-xs text-neutral-400 mb-1">Surveyor (optional)</label>
            <input id={id('surveyor')} value={form.surveyorName ?? ''} maxLength={120} onChange={(e) => setForm({ ...form, surveyorName: e.target.value })} className={field} /></div>
          {form.mode === 'cashless' && (
            <div><label htmlFor={id('amount')} className="block text-xs text-neutral-400 mb-1">Amount the insurer approved (₹, empty if not yet)</label>
              <input id={id('amount')} inputMode="numeric" value={form.approvedAmount ?? ''} className={`${field} font-mono`}
                onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setForm({ ...form, approvedAmount: v === '' ? null : Number(v) }); }} /></div>
          )}
          <div className="sm:col-span-2"><label htmlFor={id('notes')} className="block text-xs text-neutral-400 mb-1">Notes (staff only)</label>
            <input id={id('notes')} value={form.notes ?? ''} maxLength={1000} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={field} /></div>
          <div className="sm:col-span-2 flex gap-2">
            <button type="button" onClick={save} disabled={busy || !form.insurerName.trim()} className="px-4 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-bold disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button>
            <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white">Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
};
