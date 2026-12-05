import React from 'react';
import { AnimatePresence } from 'motion/react';
import { Car } from 'lucide-react';
import { useServiceTracker } from './tracker/useServiceTracker';
import { TrackerHeader } from './tracker/TrackerHeader';
import { TrackerTabs } from './tracker/TrackerTabs';
import { TrackerSignInPrompt } from './tracker/TrackerSignInPrompt';
import { TrackerTimelineTab } from './tracker/TrackerTimelineTab';
import { TrackerInspectionTab } from './tracker/TrackerInspectionTab';
import { TrackerQuotationTab } from './tracker/TrackerQuotationTab';
import { TrackerInvoiceTab } from './tracker/TrackerInvoiceTab';
import { TrackerPaymentModal } from './tracker/TrackerPaymentModal';
import { TrackerChangeRequestModal } from './tracker/TrackerChangeRequestModal';
import { TrackerHandoverModal } from './tracker/TrackerHandoverModal';
import { TrackerAdvanceModal } from './tracker/TrackerAdvanceModal';
import { TrackerInsuranceCard } from './tracker/TrackerInsuranceCard';

const EmptyPanel = ({ title, text }: { title: string; text: string }) => (
  <div role="status" className="rounded-xl border border-dashed border-white/10 py-14 px-6 text-center">
    <h2 className="font-tech text-base font-semibold text-white">{title}</h2>
    <p className="mt-1 text-sm text-neutral-400 max-w-sm mx-auto">{text}</p>
  </div>
);

export const ServiceTracker: React.FC = () => {
  const m = useServiceTracker();
  const { navigate, booking, invoice, inspection, isLoading, restricted, activeTab, showPaymentModal, showChangeModal, currentId } = m;

  if (isLoading) {
    return (
      <div role="status" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-24 space-y-4" aria-label="Loading booking">
        <div className="h-4 w-40 rounded bg-white/[0.05] animate-pulse" />
        <div className="h-56 rounded-xl bg-white/[0.04] animate-pulse" />
        <div className="h-11 rounded-xl bg-white/[0.04] animate-pulse" />
        <div className="h-80 rounded-xl bg-white/[0.03] animate-pulse" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center text-neutral-400">
        <Car aria-hidden="true" className="w-10 h-10 text-neutral-600 mb-5" />
        <h1 className="text-3xl text-white mb-3">Booking not found</h1>
        <p className="text-sm max-w-md mb-8">
          We could not find a booking with reference "{currentId}". Check the ID and try again.
        </p>
        <button
          onClick={() => navigate('/track')}
          className="px-7 py-3 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors"
        >
          Track another booking
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-24 space-y-5">
      <TrackerHeader m={m} />
      {m.isStaff && !restricted && booking && <TrackerInsuranceCard bookingId={booking.id} claim={booking.insuranceClaim} onSaved={m.loadData} />}

      {restricted ? (
        <>
          <TrackerSignInPrompt />
          <TrackerTimelineTab m={m} />
        </>
      ) : (
        <>
          <TrackerTabs m={m} />

          <div id="tracker-panel" role="tabpanel" aria-labelledby={`tracker-tab-${activeTab}`} tabIndex={0} className="focus:outline-none">
            {activeTab === 'timeline' && <TrackerTimelineTab m={m} />}
            {activeTab === 'inspection' &&
              (inspection ? (
                <TrackerInspectionTab m={m} />
              ) : (
                <EmptyPanel title="No inspection report yet" text="Your technician's check-up report will appear here once the car has been inspected." />
              ))}
            {activeTab === 'quotation' && <TrackerQuotationTab m={m} />}
            {activeTab === 'invoice' &&
              (invoice ? (
                <TrackerInvoiceTab m={m} />
              ) : (
                <EmptyPanel
                  title="No invoice yet"
                  text={`The invoice is created when the work is finished.${(booking?.advancePaid ?? 0) > 0 ? ` Paid in advance: ₹${booking!.advancePaid!.toLocaleString('en-IN')}, taken off the bill when it's made.` : ''}`}
                />
              ))}
          </div>
        </>
      )}

      <AnimatePresence>{showPaymentModal && invoice && <TrackerPaymentModal m={m} />}</AnimatePresence>
      <AnimatePresence>{showChangeModal && <TrackerChangeRequestModal m={m} />}</AnimatePresence>
      {m.advanceGate && booking && (
        <TrackerAdvanceModal booking={booking} requirement={m.advanceGate.requirement} onClose={() => m.setAdvanceGate(null)} onReady={m.retryAfterAdvance} />
      )}
      {m.handover && booking && (
        <TrackerHandoverModal
          jobCardId={booking.jobCardId}
          invoice={invoice}
          deliveryType={m.handover.deliveryType}
          onClose={() => { m.setHandover(null); m.loadData(); }}
          onDelivered={() => { m.setHandover(null); m.loadData(); }}
        />
      )}
    </div>
  );
};
