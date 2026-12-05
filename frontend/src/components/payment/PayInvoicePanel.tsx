import { useState } from 'react';
import { Check, Clock, Copy, CreditCard, HandCoins, Smartphone } from 'lucide-react';
import { Invoice } from '../../types';
import { BRAND } from '../../config/brand';
import { upiLink } from '../../services/paymentService';
import { usePayInvoice } from './usePayInvoice';
import { UpiQr } from './UpiQr';
import { InsuranceLine } from './InsuranceLine';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/**
 * How a customer pays an invoice. UPI: scan or open the UPI app, then send the UTR; the invoice is marked paid
 * only after the garage confirms the money arrived. Razorpay (cards, net banking, UPI) shows up when switched on.
 */
export const PayInvoicePanel = ({ invoice, onPaid }: { invoice: Invoice; onPaid?: () => void }) => {
  const p = usePayInvoice(invoice, onPaid);
  const [copied, setCopied] = useState(false);

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(BRAND.upiId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the id is on screen anyway */
    }
  };

  const header = (
    <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 flex justify-between items-center">
      <div>
        <span className="text-xs text-neutral-400 block">Balance due</span>
        <strong className="text-xl font-semibold text-white font-mono">{inr(p.due)}</strong>
        {invoice.duePromiseDate && p.due > 0 && <span className="text-xs text-amber-300 block">Due by {invoice.duePromiseDate}</span>}
        {(invoice.waivedAmount ?? 0) > 0 && <span className="text-xs text-sky-300 block">₹{invoice.waivedAmount!.toLocaleString('en-IN')} waived</span>}
        <InsuranceLine invoice={invoice} compact />
      </div>
      <span className="text-xs font-mono text-neutral-400">{invoice.invoiceNumber}</span>
    </div>
  );

  if (p.due <= 0) {
    return <p role="status" className="text-sm text-emerald-400 flex items-center gap-2"><Check aria-hidden="true" className="w-4 h-4" />This invoice is fully paid.</p>;
  }
  if (p.loading) return <div className="space-y-4">{header}<p role="status" className="text-xs text-neutral-500">Loading payment options...</p></div>;

  if (p.pendingDriver) {
    return (
      <div className="space-y-4">
        {header}
        <p role="status" className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-neutral-300">
          <span className="text-sm font-semibold text-amber-300 flex items-center gap-2 mb-1"><Clock aria-hidden="true" className="w-4 h-4" />Payment received by our driver</span>
          {inr(p.pendingDriver.amount)} by {p.pendingDriver.method} is being entered in our books. This invoice will show as paid shortly.
        </p>
      </div>
    );
  }

  // Online payment switched off by the garage (backend ONLINE_PAYMENTS=false): pay at handover.
  if (p.config && !p.config.online) {
    return (
      <div className="space-y-4 text-xs">
        {header}
        <section aria-labelledby={`pay-handover-${invoice.id}`} className="p-4 rounded-xl bg-black/50 border border-white/5 space-y-2">
          <h4 id={`pay-handover-${invoice.id}`} className="text-sm font-semibold text-white flex items-center gap-2">
            <HandCoins aria-hidden="true" className="w-4 h-4 text-[#ff5500]" /> Pay when you get your car back
          </h4>
          <ul className="list-disc list-inside text-neutral-300 space-y-1">
            <li><strong className="text-white">Pickup &amp; drop:</strong> pay our driver by cash or UPI when the car is delivered.</li>
            <li><strong className="text-white">At the workshop:</strong> pay at the counter by cash, UPI or card.</li>
          </ul>
          <p className="text-neutral-500">No online payment needed. You'll get a notification once the payment is recorded.</p>
        </section>
      </div>
    );
  }

  if (p.pendingClaim) {
    return (
      <div className="space-y-4">
        {header}
        <div role="status" className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5 text-xs">
          <p className="text-sm font-semibold text-amber-300 flex items-center gap-2"><Clock aria-hidden="true" className="w-4 h-4" />Waiting for the garage to confirm</p>
          <p className="text-neutral-300">
            You told us you paid {inr(p.pendingClaim.amount)} by UPI (reference <span className="font-mono text-white">{p.pendingClaim.utr}</span>).
            The garage checks its bank account and confirms it, usually within working hours. You'll get a notification when it's done.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      {header}

      {p.rejectedClaim && (
        <p role="alert" className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300">
          Your last UPI payment (reference {p.rejectedClaim.utr}) couldn't be confirmed{p.rejectedClaim.note ? `: ${p.rejectedClaim.note}` : ''}.
          Check the reference number and send it again, or call the workshop.
        </p>
      )}

      <section aria-labelledby="pay-upi" className="p-4 rounded-xl bg-black/50 border border-white/5 space-y-3">
        <h4 id="pay-upi" className="text-sm font-semibold text-white">Pay by UPI</h4>
        <ol className="list-decimal list-inside text-neutral-400 space-y-0.5">
          <li>Scan the QR code, or tap "Open UPI app" on your phone.</li>
          <li>Pay {inr(p.due)} and note the 12-digit UPI reference (UTR).</li>
          <li>Enter it below so the garage can match your payment.</li>
        </ol>
        <UpiQr value={upiLink(p.due, invoice.invoiceNumber)} label={`UPI QR code to pay ${inr(p.due)} to ${BRAND.name}`} />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <a href={upiLink(p.due, invoice.invoiceNumber)} className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white font-semibold flex items-center gap-1.5">
            <Smartphone aria-hidden="true" className="w-4 h-4" /> Open UPI app
          </a>
          <button type="button" onClick={copyUpi} className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white flex items-center gap-1.5">
            <Copy aria-hidden="true" className="w-4 h-4" /> <span className="font-mono">{BRAND.upiId}</span>
            <span className="sr-only">Copy UPI id</span>
            {copied && <span role="status" className="text-emerald-400">Copied</span>}
          </button>
        </div>

        <form onSubmit={p.submitUtr} className="space-y-2" noValidate>
          <label htmlFor={`utr-${invoice.id}`} className="block text-neutral-300">UPI reference number (UTR)</label>
          <input id={`utr-${invoice.id}`} value={p.utr} onChange={(e) => p.setUtr(e.target.value)} inputMode="numeric" autoComplete="off"
            maxLength={16} placeholder="12 digits, e.g. 412345678901" aria-invalid={!!p.utrError} aria-describedby={p.utrError ? `utr-err-${invoice.id}` : undefined}
            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 font-mono text-white focus:outline-none focus:border-[#ff5500]/60" />
          {p.utrError && <p id={`utr-err-${invoice.id}`} role="alert" className="text-red-400">{p.utrError}</p>}
          <button type="submit" disabled={p.submitting} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:opacity-60">
            {p.submitting ? 'Sending...' : "I've paid: send for confirmation"}
          </button>
        </form>
      </section>

      {p.config?.razorpay && (
        <button type="button" onClick={p.payOnline} disabled={p.onlineBusy}
          className="w-full py-3 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-bold flex items-center justify-center gap-2 disabled:opacity-60">
          <CreditCard aria-hidden="true" className="w-4 h-4" />
          {p.onlineBusy ? 'Opening secure checkout...' : `Pay ${inr(p.due)} online (card, net banking, UPI)`}
        </button>
      )}

      <p className="text-neutral-500 text-center">You can also pay by cash or card at the workshop counter.</p>
    </div>
  );
};
