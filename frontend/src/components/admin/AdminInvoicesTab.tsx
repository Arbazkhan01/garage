import { useState } from 'react';
import { Invoice } from '../../types';
import { balanceDue, isClosed, isVoid } from '../../services/paymentService';
import { AdminPaymentQueue } from './AdminPaymentQueue';
import { AdminRecordPaymentModal } from './AdminRecordPaymentModal';
import { AdminWaiveModal } from './AdminWaiveModal';
import { InsuranceLine } from '../payment/InsuranceLine';
import { AdminVoidInvoiceModal } from './AdminVoidInvoiceModal';
import { AdminRefundModal } from './AdminRefundModal';
import { AdminDiscountModal } from './AdminDiscountModal';
import { AdminDiscountRules } from './AdminDiscountRules';
import { BillShareModal } from '../payment/BillShareModal';
import { AdminBillLetterhead } from './AdminBillLetterhead';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
/** A discount can only go on a bill nobody has paid towards yet (the server checks the same). */
const discountable = (inv: Invoice) =>
  !isVoid(inv) && !(inv.paidAmount ?? 0) && !(inv.waivedAmount ?? 0) && !(inv.insurerShare ?? 0) && !(inv.refundDue ?? 0);
const link = 'hover:underline font-tech text-[11px] whitespace-nowrap';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminInvoicesTab = ({ m }: { m: AdminDashboardModel }) => {
  const { navigate, invoices, allowed } = m;
  const [recording, setRecording] = useState<Invoice | null>(null);
  const [waiving, setWaiving] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<Invoice | null>(null);
  const [refunding, setRefunding] = useState<Invoice | null>(null);
  const [discounting, setDiscounting] = useState<Invoice | null>(null);
  const [sharing, setSharing] = useState<Invoice | null>(null);
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <h2 className="sr-only">Invoices</h2>
      {allowed.billsSetup && <AdminBillLetterhead />}
      {allowed.bigDiscounts && <AdminDiscountRules />}
      <AdminPaymentQueue canManage={allowed.invoices} invoices={invoices} />

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-500 whitespace-nowrap">
              <th scope="col" className="py-2.5 px-3 font-medium">Invoice Number</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Date</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Customer Name</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Vehicle Details</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Status</th>
              <th scope="col" className="py-2.5 px-3 font-medium text-right">Amount (INR)</th>
              <th scope="col" className="py-2.5 px-3 font-medium text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {invoices.map((inv) => (
              <tr key={inv.id} className={`hover:bg-white/5 transition-colors ${isVoid(inv) ? 'opacity-50' : ''}`}>
                <td className="py-3.5 px-3 font-mono font-bold text-[#ff5500]">{inv.invoiceNumber}</td>
                <td className="py-3.5 px-3 text-neutral-300 font-tech">{inv.date}</td>
                <td className="py-3.5 px-3 text-white font-medium">{inv.customerName}<InsuranceLine invoice={inv} compact /></td>
                <td className="py-3.5 px-3 text-neutral-400">{inv.vehicleDetails}</td>
                <td className="py-3.5 px-3 space-y-1">
                  <span
                    title={isVoid(inv) ? `Voided by ${inv.voidedBy ?? 'the owner'}: ${inv.voidReason ?? ''}` : undefined}
                    className={`text-[11px] font-tech font-bold px-2.5 py-0.5 rounded-full ${
                      isVoid(inv)
                        ? 'bg-white/5 text-neutral-400 border border-white/10 line-through'
                        : isClosed(inv)
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {inv.paymentStatus}
                  </span>
                  {(inv.refundDue ?? 0) > 0 && (
                    <span className="block text-[11px] text-rose-300 font-tech">Refund due {inr(inv.refundDue ?? 0)}</span>
                  )}
                  {(inv.extraDiscount ?? 0) > 0 && (
                    <span className="block text-[11px] text-sky-300 font-tech" title={inv.discountReason}>Discount {inr(inv.extraDiscount ?? 0)}</span>
                  )}
                </td>
                <td className="py-3.5 px-3 text-right font-mono font-bold text-white">
                  ₹{inv.total.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-3 text-center">
                  <span className="inline-flex items-center gap-3">
                    <button
                      onClick={() => navigate(`/service/${inv.bookingId}`)}
                      className="text-[#ff5500] hover:underline font-tech text-[11px]"
                    >
                      View
                    </button>
                    <button onClick={() => setSharing(inv)} aria-label={`PDF and share for ${inv.invoiceNumber}`} className={`text-white ${link}`}>
                      PDF / Share
                    </button>
                    {allowed.invoices && balanceDue(inv) > 0 && (
                      <button onClick={() => setRecording(inv)} aria-label={`Record a counter payment for ${inv.invoiceNumber}`}
                        className="text-emerald-400 hover:underline font-tech text-[11px] whitespace-nowrap">
                        Record payment
                      </button>
                    )}
                    {(allowed.invoices || allowed.bigDiscounts) && discountable(inv) && (
                      <button onClick={() => setDiscounting(inv)} aria-label={`Discount on ${inv.invoiceNumber}`} className={`text-sky-300 ${link}`}>
                        Discount
                      </button>
                    )}
                    {allowed.voidBills && (inv.refundDue ?? 0) > 0 && (
                      <button onClick={() => setRefunding(inv)} aria-label={`Record a refund for ${inv.invoiceNumber}`} className={`text-rose-300 ${link}`}>
                        Refund
                      </button>
                    )}
                    {allowed.voidBills && !isVoid(inv) && (
                      <button onClick={() => setVoiding(inv)} aria-label={`Void ${inv.invoiceNumber}`} className={`text-red-400 ${link}`}>
                        Void
                      </button>
                    )}
                    {allowed.credit && !isVoid(inv) && ((inv.waivedAmount ?? 0) > 0 || balanceDue(inv) > 0) && (
                      <button onClick={() => setWaiving(inv.id)} aria-label={`Waive part of ${inv.invoiceNumber}`}
                        className="text-sky-300 hover:underline font-tech text-[11px] whitespace-nowrap">
                        Waive
                      </button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {recording && <AdminRecordPaymentModal invoice={recording} onClose={() => setRecording(null)} />}
      {waiving && <AdminWaiveModal invoiceId={waiving} onClose={() => setWaiving(null)} />}
      {voiding && <AdminVoidInvoiceModal invoice={voiding} onClose={() => setVoiding(null)} />}
      {refunding && <AdminRefundModal invoice={refunding} onClose={() => setRefunding(null)} />}
      {sharing && <BillShareModal invoice={sharing} canRenew={allowed.invoices} onClose={() => setSharing(null)} />}
      {discounting && <AdminDiscountModal invoice={discounting} unlimited={allowed.bigDiscounts} onClose={() => setDiscounting(null)} />}
    </div>
  );
};
