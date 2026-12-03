import { CreditCard, QrCode, ShieldCheck, Check } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerPayInvoiceModal = ({ m }: { m: CustomerDashboardModel }) => {
  const { payingInvoice, setPayingInvoice, payInvoiceDialogRef, paymentMethod, setPaymentMethod, paymentProcessing, paymentSuccess, handleExecutePayment } = m;
  if (!payingInvoice) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={payInvoiceDialogRef} role="dialog" aria-modal="true" aria-labelledby="payInvoice-dialog-title" tabIndex={-1} className="bg-[#141416] border border-white/10 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="payInvoice-dialog-title" className="font-bold text-lg text-white">Instant Payment Checkout</h3>
          <button aria-label="Close"
            onClick={() => setPayingInvoice(null)}
            className="text-neutral-400 hover:text-white"
          >
            ✕
          </button>
        </div>

        {paymentSuccess ? (
          <div className="text-center py-6 space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6" />
            </div>
            <h4 className="text-lg font-bold text-white">Payment Successful!</h4>
            <p className="text-xs text-neutral-300">
              Invoice {payingInvoice.invoiceNumber} has been marked as PAID.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 flex justify-between items-center">
              <div>
                <span className="text-neutral-400 block font-tech">Amount Payable</span>
                <strong className="text-xl font-semibold text-white font-mono">
                  ₹{payingInvoice.total.toLocaleString('en-IN')}
                </strong>
              </div>
              <span className="text-xs font-mono text-neutral-400">
                {payingInvoice.invoiceNumber}
              </span>
            </div>

            <div>
              <span id="pay-method-label" className="block font-tech text-neutral-400 mb-2">Select Payment Method</span>
              <div role="group" aria-labelledby="pay-method-label" className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('UPI')} aria-pressed={paymentMethod === 'UPI'}
                  className={`p-3 rounded-xl border text-center font-tech flex items-center justify-center gap-2 ${
                    paymentMethod === 'UPI'
                      ? 'bg-[#ff5500]/15 border-[#ff5500] text-white font-bold'
                      : 'bg-black/30 border-white/10 text-neutral-400'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>UPI / QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Card')} aria-pressed={paymentMethod === 'Card'}
                  className={`p-3 rounded-xl border text-center font-tech flex items-center justify-center gap-2 ${
                    paymentMethod === 'Card'
                      ? 'bg-[#ff5500]/15 border-[#ff5500] text-white font-bold'
                      : 'bg-black/30 border-white/10 text-neutral-400'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Debit / Credit</span>
                </button>
              </div>
            </div>

            {paymentMethod === 'UPI' && (
              <div className="p-4 rounded-xl bg-black/50 border border-white/5 text-center space-y-2">
                <div className="w-24 h-24 bg-white p-2 rounded-lg mx-auto flex items-center justify-center">
                  <QrCode className="w-20 h-20 text-black" />
                </div>
                <span className="text-neutral-300 font-mono block">VPA: {BRAND_INFO.upiId}</span>
                <p className="text-[11px] text-neutral-400">Scan using Google Pay, PhonePe, or Paytm</p>
              </div>
            )}

            <button
              type="button"
              disabled={paymentProcessing}
              onClick={handleExecutePayment}
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-tech font-bold text-xs transition-all flex items-center justify-center gap-2"
            >
              {paymentProcessing ? (
                <span>Processing Payment...</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Authorize & Pay ₹{payingInvoice.total.toLocaleString('en-IN')}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
