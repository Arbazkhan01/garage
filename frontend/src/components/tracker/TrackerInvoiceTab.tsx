import { CheckCircle2, ShieldCheck, Download, CreditCard, Printer } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { type ServiceTrackerModel } from './useServiceTracker';
import { InsuranceLine } from '../payment/InsuranceLine';

export const TrackerInvoiceTab = ({ m }: { m: ServiceTrackerModel }) => {
  const { invoice, setShowPaymentModal, invoicePaid, remainingBalance, activeTab } = m;
  if (!(activeTab === 'invoice' && invoice)) return null;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-tech text-base font-semibold text-white">Invoice</h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-tech font-bold ${
                invoicePaid
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
              }`}
            >
              {invoice.paymentStatus === 'settled' ? 'Settled' : invoicePaid ? 'Paid' : 'Payment due'}
            </span>
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            GSTIN: <strong>{invoice.gstin || '27AAACT2026Q1Z5'}</strong> • SAC Code: <strong>{invoice.sacCode || '998714'}</strong> (Automotive Maintenance Services)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-tech text-xs transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
          {!invoicePaid && (
            <button
              onClick={() => setShowPaymentModal(true)}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-tech font-bold text-xs transition-colors"
            >
              <CreditCard className="w-4 h-4" />
              <span>Pay online</span>
            </button>
          )}
        </div>
      </div>

      {/* Invoice Header Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-neutral-300 bg-black/30 p-4 rounded-xl border border-white/5">
        <div>
          <span className="text-neutral-500 font-tech block text-[11px]">Billed Customer</span>
          <strong className="text-white text-sm block">{invoice.customerName}</strong>
          <p>{invoice.customerPhone}</p>
          <p>{invoice.customerEmail}</p>
          <p className="text-neutral-400 mt-1">{invoice.customerAddress || `${BRAND_INFO.city}, ${BRAND_INFO.state}`}</p>
        </div>
        <div className="sm:text-right">
          <span className="text-neutral-500 font-tech block text-[11px]">Invoice Summary</span>
          <strong className="text-white text-sm block font-mono text-[#ff5500]">{invoice.invoiceNumber}</strong>
          <p>Date: {invoice.date}</p>
          <p>Vehicle: {invoice.vehicleDetails} ({invoice.vehicleReg})</p>
          {invoice.jobCardNumber && <p className="font-mono text-neutral-400">JC Ref: {invoice.jobCardNumber}</p>}
        </div>
      </div>

      {/* Line Items Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-500 whitespace-nowrap">
              <th scope="col" className="py-2.5 px-2 font-medium">Description</th>
              <th scope="col" className="py-2.5 px-2 font-medium text-center">Qty</th>
              <th scope="col" className="py-2.5 px-2 font-medium text-right">Rate (INR)</th>
              <th scope="col" className="py-2.5 px-2 font-medium text-right">Amount (INR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {invoice.items.map((it, idx) => (
              <tr key={idx} className="hover:bg-white/5 transition-colors">
                <td className="py-3 px-2 text-white font-medium">{it.description}</td>
                <td className="py-3 px-2 text-center font-mono text-neutral-400">{it.quantity}</td>
                <td className="py-3 px-2 text-right font-mono text-neutral-300">₹{it.rate.toLocaleString('en-IN')}</td>
                <td className="py-3 px-2 text-right font-mono text-white font-semibold">₹{it.amount.toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Detailed Tax Breakdown */}
      <div className="border-t border-white/10 pt-4 max-w-md ml-auto space-y-2 text-xs">
        <div className="flex justify-between text-neutral-400">
          <span>Taxable Subtotal</span>
          <span className="font-mono text-white">₹{invoice.subtotal.toLocaleString('en-IN')}</span>
        </div>
        {invoice.discount > 0 && (
          <div className="flex justify-between text-emerald-400">
            <span>Discount Applied {invoice.couponCode ? `(${invoice.couponCode})` : ''}</span>
            <span className="font-mono">-₹{invoice.discount.toLocaleString('en-IN')}</span>
          </div>
        )}
        <div className="flex justify-between text-neutral-400">
          <span>Central GST (CGST @ 9%)</span>
          <span className="font-mono text-white">₹{(invoice.cgst ?? Math.round(invoice.gst / 2)).toLocaleString('en-IN')}</span>
        </div>
        <div className="flex justify-between text-neutral-400">
          <span>State GST (SGST @ 9%)</span>
          <span className="font-mono text-white">₹{(invoice.sgst ?? Math.round(invoice.gst / 2)).toLocaleString('en-IN')}</span>
        </div>
        <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-white/10">
          <span className="font-tech">Grand Total (Incl. GST)</span>
          <span className="font-mono text-[#ff5500]">₹{invoice.total.toLocaleString('en-IN')}</span>
        </div>
        {(invoice.insurerShare ?? 0) > 0 && (
          <div className="flex justify-between text-neutral-300 pt-1">
            <span>Insurer pays</span>
            <span className="font-mono text-sky-300">₹{invoice.insurerShare!.toLocaleString('en-IN')}</span>
          </div>
        )}
        <InsuranceLine invoice={invoice} />
        <div className="flex justify-between text-neutral-300 pt-1">
          <span>Amount Paid</span>
          <span className="font-mono text-emerald-400">₹{(invoice.paidAmount || 0).toLocaleString('en-IN')}</span>
        </div>
        {(invoice.waivedAmount ?? 0) > 0 && (
          <div className="flex justify-between text-neutral-300">
            <span>Waived</span>
            <span className="font-mono text-sky-300">₹{invoice.waivedAmount!.toLocaleString('en-IN')}</span>
          </div>
        )}
        <div className="flex justify-between text-base font-semibold text-white pt-2 border-t border-white/10">
          <span className="font-tech">Balance Due</span>
          <span className="font-mono text-amber-400">₹{remainingBalance.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Payment CTA Banner */}
      {!invoicePaid ? (
        <div className="p-5 rounded-xl bg-amber-500/[0.06] border border-amber-500/25 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-white font-semibold text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>How to pay</span>
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Tap Payment info to see how to pay this bill. The invoice is marked paid once the garage records your payment.
            </p>
          </div>
          <button
            onClick={() => setShowPaymentModal(true)}
            className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-tech font-bold text-xs transition-colors shrink-0"
          >
            Payment info · ₹{remainingBalance.toLocaleString('en-IN')} due
          </button>
        </div>
      ) : (
        <div className="p-5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-white font-semibold text-sm">Invoice Settled in Full</h3>
              <p className="text-xs text-neutral-400">
                Payment verified. {invoice?.transactionId && <>Transaction Ref: <strong className="font-mono text-emerald-400">{invoice.transactionId}</strong> • </>}12 Months Warranty Active.
              </p>
            </div>
          </div>
          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-tech text-xs transition-colors flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>Save PDF Receipt</span>
          </button>
        </div>
      )}
    </div>
  );
};
