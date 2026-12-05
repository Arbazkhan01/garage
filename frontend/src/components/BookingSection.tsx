import React, { lazy, Suspense, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { BookingFormData } from '../types';
import { QuickBookingForm } from './booking/QuickBookingForm';
import { QuickBookingSuccess } from './booking/QuickBookingSuccess';
import { BookingPerks } from './booking/BookingPerks';
// The full wizard is heavy and only shown on demand, so load it lazily.
const BookingWizard = lazy(() => import('./BookingWizard').then((mod) => ({ default: mod.BookingWizard })));

interface BookingSectionProps {
  preselectedService?: string;
  onBookingSuccess: (bookingId: string) => void;
}

const MODES = [
  { id: 'quick', label: 'Quick form' },
  { id: 'wizard', label: 'Full booking with price' },
] as const;

/** Home page booking: a short form, or the full booking wizard with a live price. */
export const BookingSection: React.FC<BookingSectionProps> = ({ preselectedService, onBookingSuccess }) => {
  const [bookingMode, setBookingMode] = useState<'quick' | 'wizard'>('quick');
  const [confirmed, setConfirmed] = useState<{ id: string; data: BookingFormData } | null>(null);

  return (
    <section id="booking" className="relative py-16 sm:py-24 lg:py-36 bg-[#0b0b0c] border-t border-white/5 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="flex items-center justify-center gap-3 mb-5">
            <span className="w-7 h-px bg-[#ff5500]" />
            <span className="eyebrow">Book a service</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-display font-black text-white tracking-tight">Book Your Service</h2>
          <p className="text-sm lg:text-base sm:text-base text-neutral-400 mt-3">
            Leave your details and we will call you to confirm the slot. You approve the price before any work starts.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">
            <div className="rounded-3xl bg-[#141416] border border-white/10 p-6 sm:p-10 shadow-2xl relative overflow-hidden">
              <AnimatePresence mode="wait">
                {confirmed ? (
                  <QuickBookingSuccess key="success" booking={confirmed} onBookAnother={() => setConfirmed(null)} />
                ) : (
                  <div key="form">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-white/10">
                      <span id="booking-mode-label" className="text-xs font-tech uppercase tracking-wider text-neutral-400">
                        How do you want to book?
                      </span>
                      <div role="group" aria-labelledby="booking-mode-label" className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                        {MODES.map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            aria-pressed={bookingMode === mode.id}
                            onClick={() => setBookingMode(mode.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-tech uppercase tracking-wider transition-colors ${
                              bookingMode === mode.id ? 'bg-[#ff5500] text-white font-bold' : 'text-neutral-400 hover:text-white'
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {bookingMode === 'wizard' ? (
                      <Suspense fallback={<div className="py-16 text-center text-neutral-500 text-xs uppercase tracking-widest">Loading...</div>}>
                        <BookingWizard />
                      </Suspense>
                    ) : (
                      <QuickBookingForm
                        preselectedService={preselectedService}
                        onBooked={(id, data) => {
                          setConfirmed({ id, data });
                          onBookingSuccess(id);
                        }}
                      />
                    )}
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="lg:col-span-4">
            <BookingPerks />
          </div>
        </div>
      </div>
    </section>
  );
};
