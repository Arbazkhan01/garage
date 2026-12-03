import { motion } from 'motion/react';
import { XCircle, Check } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { type ServiceTrackerModel } from './useServiceTracker';
import { TrackerPaymentForm } from './TrackerPaymentForm';

export const TrackerPaymentModal = ({ m }: { m: ServiceTrackerModel }) => {
  const { booking, invoice, setShowPaymentModal, paymentSuccess, paymentTxnId, paymentDialogRef, showPaymentModal } = m;
  if (!(showPaymentModal && invoice)) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div ref={paymentDialogRef} role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title" tabIndex={-1}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[#141416] border border-white/15 rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl relative"
      >
        {/* Modal Header */}
        <div className="flex justify-between items-start border-b border-white/10 pb-4">
          <div>
            <span className="text-xs font-tech font-bold text-[#ff5500]">
              {BRAND_INFO.shortName} Secure Payment Gateway
            </span>
            <h3 id="payment-dialog-title" className="text-xl font-bold text-white mt-1">Settle Invoice {invoice.invoiceNumber}</h3>
            <p className="text-xs text-neutral-400">Official GST Invoice for {booking.vehicleBrand} {booking.vehicleModel}</p>
          </div>
          <button aria-label="Close"
            onClick={() => setShowPaymentModal(false)}
            className="text-neutral-500 hover:text-white p-1"
          >
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        {/* Payment Success View */}
        {paymentSuccess ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-400 mx-auto">
              <Check className="w-8 h-8 stroke-[3]" />
            </div>
            <div>
              <h4 className="text-xl font-bold text-white">Payment Confirmed!</h4>
              <p className="text-xs text-neutral-400 mt-1">Transaction Ref: <strong className="font-mono text-emerald-400">{paymentTxnId}</strong></p>
              <p className="text-xs text-neutral-400">An official GST tax receipt has been sent to {booking.customerEmail || 'your registered email'}.</p>
            </div>
          </div>
        ) : (
          <TrackerPaymentForm m={m} invoice={invoice} />
        )}
      </motion.div>
    </div>
  );
};
