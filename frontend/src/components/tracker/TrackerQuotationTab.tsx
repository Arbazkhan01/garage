import { CheckCircle2, Check } from 'lucide-react';
import { BookingService } from '../../services/bookingService';
import { can } from '../../services/permissions';
import { QuotationShareButtons } from '../payment/QuotationShareButtons';
import { type ServiceTrackerModel } from './useServiceTracker';

export const TrackerQuotationTab = ({ m }: { m: ServiceTrackerModel }) => {
  const { quotation, booking, currentUser, setActiveTab, quoteSuccessMsg, setShowChangeModal, handleApproveQuotation } = m;
  const staff = can(currentUser, 'bookings.manage', 'jobcards.manage');
  // The tracking API leaves the phone out; staff have it in their own bookings list.
  const phone = staff && booking ? BookingService.getBookingById(booking.id)?.customerPhone : undefined;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-tech text-base font-semibold text-white">
            Quote {quotation?.quotationNumber && <span className="font-mono text-sm text-neutral-400">{quotation.quotationNumber}</span>}
          </h2>
          <p className="text-sm text-neutral-400">
            Parts and labour the workshop recommends after the inspection. Work starts once you approve.
          </p>
          {booking && quotation?.quotationNumber && (
            <div className="mt-3">
              <QuotationShareButtons bookingId={booking.id} quotationNumber={quotation.quotationNumber} total={quotation.total}
                customerName={booking.customerName} customerPhone={phone}
                staff={staff} canRenew={can(currentUser, 'bookings.manage')} />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-tech font-bold ${
              quotation?.status === 'approved'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : quotation?.status === 'rejected'
                ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                : quotation?.status === ('revision_requested' as any)
                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
            }`}
          >
            {(() => {
              const s = (quotation?.status || 'pending').replace(/_/g, ' ');
              return s.charAt(0).toUpperCase() + s.slice(1);
            })()}
          </span>
        </div>
      </div>

      {quoteSuccessMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{quoteSuccessMsg}</span>
        </div>
      )}

      {/* Quotation Items Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-500 whitespace-nowrap">
              <th scope="col" className="py-2.5 px-2 font-medium">Scope Item / Component</th>
              <th scope="col" className="py-2.5 px-2 font-medium">Classification</th>
              <th scope="col" className="py-2.5 px-2 font-medium">Warranty</th>
              <th scope="col" className="py-2.5 px-2 font-medium text-right">Cost (INR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {quotation?.items.map((item) => (
              <tr key={item.id} className="hover:bg-white/5 transition-colors">
                <td className="py-3 px-2 text-white font-medium">{item.name}</td>
                <td className="py-3 px-2">
                  <span className="text-[11px] font-tech px-2 py-0.5 rounded bg-white/5 text-neutral-400">
                    {item.type}
                  </span>
                </td>
                <td className="py-3 px-2 text-neutral-400 font-tech">
                  {item.type === 'parts' ? '12 Mo / 20,000 km' : '6 Mo / 10,000 km'}
                </td>
                <td className="py-3 px-2 text-right text-white font-mono font-semibold">
                  ₹{item.cost.toLocaleString('en-IN')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="border-t border-white/10 pt-4 max-w-sm ml-auto space-y-2 text-xs">
        <div className="flex justify-between text-neutral-400">
          <span>Subtotal</span>
          <span className="font-mono text-white">₹{quotation?.subtotal.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex justify-between text-neutral-400">
          <span>GST @ 18% (CGST 9% + SGST 9%)</span>
          <span className="font-mono text-white">₹{quotation?.gst.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex justify-between text-base font-bold text-white pt-2 border-t border-white/10">
          <span className="font-tech">Total Quoted</span>
          <span className="font-mono text-[#ff5500]">₹{quotation?.total.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Action Approval Bar */}
      {quotation?.status === 'pending' && (
        <div className="p-5 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/25 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-white font-semibold text-sm">Happy with this quote?</h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Approving lets the workshop order the parts and start work right away.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleApproveQuotation}
              className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-tech font-bold text-xs transition-colors flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Approve quote</span>
            </button>
            <button
              onClick={() => setShowChangeModal(true)}
              className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-tech text-xs transition-colors"
            >
              Ask for changes
            </button>
          </div>
        </div>
      )}

      {quotation?.status === 'approved' && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>Scope authorized by owner. Genuine OEM parts reserved in inventory.</span>
          </div>
          <button
            onClick={() => setActiveTab('timeline')}
            className="text-xs font-tech text-[#ff5500] hover:underline"
          >
            Track Progress ➔
          </button>
        </div>
      )}
    </div>
  );
};
