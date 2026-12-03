import React from 'react';
import { AnimatePresence } from 'motion/react';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';
import { clickableProps } from './a11y';
import { useBookingWizard, BookingWizardProps } from './booking/useBookingWizard';
import { WizardVehicleStep } from './booking/WizardVehicleStep';
import { WizardServiceStep } from './booking/WizardServiceStep';
import { WizardAddonsStep } from './booking/WizardAddonsStep';
import { WizardSlotStep } from './booking/WizardSlotStep';
import { WizardDetailsStep } from './booking/WizardDetailsStep';
import { WizardReviewStep } from './booking/WizardReviewStep';
import { WizardConfirmation } from './booking/WizardConfirmation';

export const BookingWizard: React.FC<BookingWizardProps> = ({ initialServiceId }) => {
  const m = useBookingWizard({ initialServiceId });
  const { step, setStep, stepError, setStepError, validateStep, createdBookingId, priceBreakdown, handleConfirmBooking, isSubmitting } = m;

  return (
    <div className="w-full max-w-5xl mx-auto bg-[#111111] border border-white/10 rounded-2xl shadow-2xl overflow-hidden text-neutral-200">
      {/* Wizard Header */}
      <div className="bg-[#171719] border-b border-white/10 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#ff5500]"></span>
            <span className="text-[11px] font-tech font-bold uppercase tracking-widest text-[#ff5500]">
              {BRAND_INFO.shortName} Precision Booking System
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-wide">
            Book Your Service Appointment
          </h2>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Real-time dynamic pricing tailored to your car's exact model, variant & powertrain.
          </p>
        </div>

        {/* Step Indicator Pills (Desktop) */}
        {step < 7 && (
          <div className="hidden lg:flex items-center gap-2 bg-[#09090a] p-2 rounded-xl border border-white/5">
            {[
              { num: 1, label: 'Vehicle' },
              { num: 2, label: 'Service' },
              { num: 3, label: 'Add-ons' },
              { num: 4, label: 'Slot' },
              { num: 5, label: 'Details' },
              { num: 6, label: 'Review' }
            ].map((s) => (
              <div
                key={s.num}
                onClick={() => {
                  if (s.num < step) setStep(s.num);
                }}
                {...(s.num < step ? clickableProps(() => setStep(s.num)) : {})}
                aria-current={step === s.num ? 'step' : undefined}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-tech tracking-wider cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                  step === s.num
                    ? 'bg-[#ff5500] text-white font-bold'
                    : s.num < step
                    ? 'bg-white/10 text-neutral-200 hover:bg-white/15'
                    : 'text-neutral-500 cursor-not-allowed'
                }`}
              >
                <span>{s.num}.</span>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Progress Bar */}
      {step < 7 && (
        <div className="w-full bg-white/5 h-1.5 overflow-hidden">
          <div
            className="bg-gradient-to-r from-[#ff5500] to-amber-500 h-full transition-all duration-300 ease-out"
            style={{ width: `${(step / 6) * 100}%` }}
          />
        </div>
      )}

      {/* Wizard Content Body */}
      <div className="p-6 sm:p-8">
        <AnimatePresence mode="wait">
          {/* STEP 1: SELECT VEHICLE */}
          {step === 1 && <WizardVehicleStep m={m} />}

          {/* STEP 2: SELECT SERVICE */}
          {step === 2 && <WizardServiceStep m={m} />}

          {/* STEP 3: SELECT ADD-ONS */}
          {step === 3 && <WizardAddonsStep m={m} />}

          {/* STEP 4: APPOINTMENT & PICKUP/DROP */}
          {step === 4 && <WizardSlotStep m={m} />}

          {/* STEP 5: CUSTOMER DETAILS */}
          {step === 5 && <WizardDetailsStep m={m} />}

          {/* STEP 6: PRICE SUMMARY & REVIEW */}
          {step === 6 && <WizardReviewStep m={m} />}

          {/* STEP 7: BOOKING CONFIRMED SCREEN */}
          {step === 7 && createdBookingId && <WizardConfirmation m={m} />}
        </AnimatePresence>
      </div>

      {/* Wizard Footer Navigation */}
      {step < 7 && (
        <>
        {stepError && (
          <div role="alert" className="mx-5 sm:mx-8 mb-3 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
            {stepError}
          </div>
        )}
        <div className="bg-[#171719] border-t border-white/10 p-5 sm:px-8 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => {
              setStepError(null);
              setStep((s) => Math.max(1, s - 1));
            }}
            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-tech uppercase tracking-wider transition-colors ${
              step === 1
                ? 'text-neutral-600 cursor-not-allowed'
                : 'text-neutral-300 hover:text-white hover:bg-white/5 border border-white/10'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-[10px] text-neutral-500 font-tech uppercase block">
                <span className="hidden sm:inline">Estimated Total (Incl. GST)</span>
                <span className="sm:hidden">Total</span>
              </span>
              <span className="text-base font-extrabold text-white font-tech">
                ₹{priceBreakdown.grandTotal.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                const problem = validateStep(step);
                if (problem) {
                  setStepError(problem);
                  return;
                }
                setStepError(null);
                if (step < 6) {
                  setStep((s) => s + 1);
                } else {
                  handleConfirmBooking();
                }
              }}
              disabled={step === 6 && isSubmitting}
              aria-busy={step === 6 && isSubmitting}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] disabled:opacity-60 disabled:cursor-wait text-white font-tech font-bold text-xs uppercase tracking-wider shadow-lg shadow-[#ff5500]/25 transition-all"
            >
              <span>{step === 6 ? (isSubmitting ? 'Confirming…' : 'Confirm Booking') : 'Continue'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        </>
      )}
    </div>
  );
};
