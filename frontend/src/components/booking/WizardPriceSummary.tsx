import { CheckCircle2, ShieldAlert, AlertCircle } from 'lucide-react';
import { type BookingWizardModel } from './useBookingWizard';

/** Itemised price card with total and confirm button. */
export const WizardPriceSummary = ({ m }: { m: BookingWizardModel }) => {
  const { bookingError, priceBreakdown, handleConfirmBooking, isSubmitting } = m;
  return (
    <div className="p-5 rounded-xl bg-gradient-to-b from-[#1c1c1f] to-[#141416] border border-white/10 flex flex-col justify-between">
      <div>
        <h4 className="font-extrabold text-white text-sm font-tech uppercase tracking-wider pb-3 border-b border-white/10">
          Pricing Summary
        </h4>

        <div className="space-y-2.5 py-4 text-xs">
          <div className="flex justify-between text-neutral-300">
            <span>Service Base Package</span>
            <span className="font-mono text-white font-semibold">
              ₹{priceBreakdown.serviceBasePrice.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex justify-between text-neutral-300">
            <span>Estimated OEM Parts</span>
            <span className="font-mono text-white">
              ₹{priceBreakdown.partsEstimate.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex justify-between text-neutral-300">
            <span>Calibrated Labour Charges</span>
            <span className="font-mono text-white">
              ₹{priceBreakdown.labourCharges.toLocaleString('en-IN')}
            </span>
          </div>

          {priceBreakdown.addonsTotal > 0 && (
            <div className="flex justify-between text-neutral-300">
              <span>Add-ons Total</span>
              <span className="font-mono text-white">
                ₹{priceBreakdown.addonsTotal.toLocaleString('en-IN')}
              </span>
            </div>
          )}

          {priceBreakdown.pickupDropFee > 0 && (
            <div className="flex justify-between text-neutral-300">
              <span>Doorstep Valet Transfer</span>
              <span className="font-mono text-white">
                ₹{priceBreakdown.pickupDropFee.toLocaleString('en-IN')}
              </span>
            </div>
          )}

          <div className="pt-2 border-t border-white/10 flex justify-between text-neutral-300">
            <span>Subtotal</span>
            <span className="font-mono text-white font-bold">
              ₹{priceBreakdown.subtotal.toLocaleString('en-IN')}
            </span>
          </div>

          {priceBreakdown.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-400">
              <span>Coupon Discount ({priceBreakdown.couponCode})</span>
              <span className="font-mono font-bold">
                -₹{priceBreakdown.discountAmount.toLocaleString('en-IN')}
              </span>
            </div>
          )}

          <div className="flex justify-between text-neutral-400 text-[11px]">
            <span>GST @ 18% (Govt. mandated)</span>
            <span className="font-mono">
              +₹{priceBreakdown.gstAmount.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-white/10">
        <div className="flex justify-between items-baseline mb-4">
          <span className="font-tech uppercase text-xs tracking-wider text-neutral-400">
            Grand Total
          </span>
          <span className="text-2xl font-extrabold text-[#ff5500] font-tech">
            ₹{priceBreakdown.grandTotal.toLocaleString('en-IN')}
          </span>
        </div>

        {priceBreakdown.isInspectionSubject && (
          <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 mb-3 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
            <span>
              Starting estimate. Final price may vary after vehicle physical inspection.
            </span>
          </div>
        )}

        {bookingError && (
          <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-300 mb-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <span>{bookingError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleConfirmBooking}
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full py-3.5 px-4 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] disabled:opacity-60 disabled:cursor-wait text-white font-tech font-bold text-xs uppercase tracking-wider shadow-lg shadow-[#ff5500]/30 transition-all flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{isSubmitting ? 'Confirming…' : 'Confirm & Reserve Slot'}</span>
        </button>
      </div>
    </div>
  );
};
