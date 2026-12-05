import { m as motion } from 'motion/react';
import { XCircle } from 'lucide-react';
import { PayInvoicePanel } from '../payment/PayInvoicePanel';
import { type ServiceTrackerModel } from './useServiceTracker';

export const TrackerPaymentModal = ({ m }: { m: ServiceTrackerModel }) => {
  const { booking, invoice, setShowPaymentModal, paymentDialogRef, showPaymentModal, handleInvoicePaid } = m;
  if (!(showPaymentModal && invoice)) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div ref={paymentDialogRef} role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title" tabIndex={-1}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[#141416] border border-white/15 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl relative"
      >
        <div className="flex justify-between items-start border-b border-white/10 pb-4">
          <div>
            <h3 id="payment-dialog-title" className="text-xl font-bold text-white">Payment info: {invoice.invoiceNumber}</h3>
            <p className="text-xs text-neutral-400">GST invoice for {booking.vehicleBrand} {booking.vehicleModel}</p>
          </div>
          <button aria-label="Close" onClick={() => setShowPaymentModal(false)} className="text-neutral-500 hover:text-white p-1">
            <XCircle aria-hidden="true" className="w-6 h-6" />
          </button>
        </div>
        <PayInvoicePanel invoice={invoice} onPaid={handleInvoicePaid} />
      </motion.div>
    </div>
  );
};
