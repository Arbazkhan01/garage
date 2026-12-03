import { motion } from 'motion/react';
import { CheckCircle2, Tag, FileText, AlertCircle } from 'lucide-react';
import { COMPREHENSIVE_SERVICES, ADDON_OPTIONS } from '../../data/pricingData';
import { type BookingWizardModel } from './useBookingWizard';
import { WizardPriceSummary } from './WizardPriceSummary';

export const WizardReviewStep = ({ m }: { m: BookingWizardModel }) => {
  const { setStep, selectedBrand, selectedModel, selectedVariant, fuelType, regNumber, selectedServiceId, selectedAddonIds, selectedDate, selectedTimeSlot, pickupDrop, couponInput, setCouponInput, appliedCoupon, couponError, currentModelObj, priceBreakdown, handleApplyCoupon } = m;
  return (
    <motion.div
      key="step-6"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div>
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-[#ff5500]" />
          Step 6: Review & Transparent Price Breakdown
        </h3>
        <p className="text-xs text-neutral-400 mt-0.5">
          Review all selected services, parts estimate, and apply promotional coupons before confirmation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Summary details */}
        <div className="lg:col-span-2 space-y-4">
          {/* Selected Vehicle Card */}
          <div className="p-4 rounded-xl bg-[#171719] border border-white/10 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-tech uppercase tracking-wider text-neutral-400">
                Vehicle Selected
              </span>
              <h4 className="font-extrabold text-white text-base">
                {selectedBrand} {selectedModel}
              </h4>
              <p className="text-xs text-neutral-400">
                {selectedVariant} • {fuelType} • Reg: {regNumber}
              </p>
            </div>
            <button
              onClick={() => setStep(1)}
              className="text-xs font-tech uppercase text-[#ff5500] hover:underline"
            >
              Change
            </button>
          </div>

          {/* Selected Service & Schedule Card */}
          <div className="p-4 rounded-xl bg-[#171719] border border-white/10 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-tech uppercase tracking-wider text-neutral-400">
                Service Package & Slot
              </span>
              <h4 className="font-extrabold text-white text-base">
                {COMPREHENSIVE_SERVICES.find((s) => s.id === selectedServiceId)?.title}
              </h4>
              <p className="text-xs text-neutral-400">
                Date: {selectedDate} • Time: {selectedTimeSlot} • {pickupDrop === 'garage_drop' ? 'Workshop Drop' : 'Doorstep Valet'}
              </p>
            </div>
            <button
              onClick={() => setStep(2)}
              className="text-xs font-tech uppercase text-[#ff5500] hover:underline"
            >
              Change
            </button>
          </div>

          {/* Add-ons List */}
          {selectedAddonIds.length > 0 && (
            <div className="p-4 rounded-xl bg-[#171719] border border-white/10">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-tech uppercase tracking-wider text-neutral-400">
                  Selected Add-ons ({selectedAddonIds.length})
                </span>
                <button
                  onClick={() => setStep(3)}
                  className="text-xs font-tech uppercase text-[#ff5500] hover:underline"
                >
                  Edit
                </button>
              </div>
              <div className="space-y-1.5">
                {selectedAddonIds.map((id) => {
                  const addon = ADDON_OPTIONS.find((a) => a.id === id);
                  return (
                    <div key={id} className="flex justify-between text-xs text-neutral-300">
                      <span>• {addon?.title}</span>
                      <span className="font-tech text-white">
                        ₹{currentModelObj.category === 'luxury' ? addon?.priceLuxury : currentModelObj.category === 'premium' ? addon?.pricePremium : addon?.priceEconomy}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Coupon Form */}
          <form onSubmit={handleApplyCoupon} className="p-4 rounded-xl bg-[#171719] border border-white/10">
            <label htmlFor="wizard-promotional-coupon-code" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#ff5500]" />
              Promotional Coupon Code
            </label>
            <div className="flex gap-2">
              <input id="wizard-promotional-coupon-code"
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="e.g. TORQX10, FIRSTSERVICE"
                className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono tracking-wider focus:outline-none focus:border-[#ff5500]"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-tech uppercase text-xs tracking-wider rounded-lg transition-colors"
              >
                Apply
              </button>
            </div>
            {couponError && (
              <p className="text-[11px] text-red-400 mt-1.5 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {couponError}
              </p>
            )}
            {priceBreakdown.couponCode && !couponError && (
              <p className="text-[11px] text-emerald-400 mt-1.5 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Coupon <strong>{priceBreakdown.couponCode}</strong> successfully applied!
              </p>
            )}
            {appliedCoupon && !priceBreakdown.couponCode && !couponError && (
              <p className="text-[11px] text-amber-400 mt-1.5 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                Coupon <strong>{appliedCoupon}</strong> no longer applies (minimum order value not reached).
              </p>
            )}
          </form>
        </div>

        {/* Right 1 Col: Itemized Price Card */}
        <WizardPriceSummary m={m} />
      </div>
    </motion.div>
  );
};
