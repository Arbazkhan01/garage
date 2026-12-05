import { ShieldCheck } from 'lucide-react';
import { Invoice } from '../../types';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Insurer, policy and claim number on a bill; for cashless claims, who pays what. */
export const InsuranceLine = ({ invoice, compact = false }: { invoice: Invoice; compact?: boolean }) => {
  const claim = invoice.insuranceClaim;
  if (!claim) return null;
  const share = invoice.insurerShare ?? 0;
  const yours = Math.max(0, invoice.total - share);
  return (
    <div className={compact ? 'text-[11px] text-sky-300' : 'rounded-lg border border-sky-500/20 bg-sky-500/[0.05] p-3 text-xs text-sky-200 space-y-0.5'}>
      <p className="flex items-center gap-1.5">
        <ShieldCheck aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
        Insurer: {claim.insurerName}
        {claim.policyNumber && ` · Policy ${claim.policyNumber}`}
        {claim.claimNumber && ` · Claim ${claim.claimNumber}`}
        {claim.mode === 'reimbursement' && ' · Reimbursement'}
      </p>
      {claim.mode === 'cashless' && share > 0 && <p>Insurer pays {inr(share)} · Your share {inr(yours)}</p>}
    </div>
  );
};
