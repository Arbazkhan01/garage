import { FileCheck, CreditCard, QrCode, Check, Building, Copy } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { type ServiceTrackerModel } from './useServiceTracker';
import { Invoice } from '../../types';

/** Amount choice, UPI / card / net-banking form and pay button. */
export const TrackerPaymentForm = ({ m, invoice }: { m: ServiceTrackerModel; invoice: Invoice }) => {
  const { setShowPaymentModal, paymentMethod, setPaymentMethod, paymentMode, setPaymentMode, customPayAmount, cardNumber, setCardNumber, cardExpiry, setCardExpiry, cardCvv, setCardCvv, selectedBank, setSelectedBank, isProcessingPayment, upiCopied, handleExecutePayment, copyUpiId, remainingBalance } = m;
  return (
    <>
      {/* Amount Options */}
      <div className="space-y-2">
        <span className="text-xs font-tech text-neutral-400 block">Payment Amount</span>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setPaymentMode('full')}
            className={`p-3 rounded-xl border text-left transition-all ${
              paymentMode === 'full'
                ? 'bg-[#ff5500]/15 border-[#ff5500] text-white'
                : 'bg-black/30 border-white/10 text-neutral-400'
            }`}
          >
            <span className="text-[11px] font-tech block">Pay Full Balance</span>
            <strong className="text-base font-mono font-bold text-white">₹{remainingBalance.toLocaleString('en-IN')}</strong>
          </button>

          <button
            type="button"
            onClick={() => setPaymentMode('partial')}
            className={`p-3 rounded-xl border text-left transition-all ${
              paymentMode === 'partial'
                ? 'bg-[#ff5500]/15 border-[#ff5500] text-white'
                : 'bg-black/30 border-white/10 text-neutral-400'
            }`}
          >
            <span className="text-[11px] font-tech block">Partial Advance</span>
            <strong className="text-base font-mono font-bold text-white">
              ₹{Math.min(5000, remainingBalance).toLocaleString('en-IN')}
            </strong>
          </button>
        </div>
      </div>

      {/* Payment Method Selector */}
      <div className="space-y-2">
        <span className="text-xs font-tech text-neutral-400 block">Select Method</span>
        <div className="grid grid-cols-4 gap-2">
          {[
            { id: 'UPI', label: 'UPI QR', icon: QrCode },
            { id: 'Card', label: 'Card', icon: CreditCard },
            { id: 'Net Banking', label: 'NetBank', icon: Building },
            { id: 'Cash at Counter', label: 'Counter', icon: FileCheck }
          ].map((m) => {
            const Icon = m.icon;
            const isSel = paymentMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id as any)}
                className={`p-2.5 rounded-xl border text-center font-tech text-xs transition-all flex flex-col items-center gap-1.5 ${
                  isSel
                    ? 'bg-[#ff5500] text-white border-[#ff5500] font-bold shadow'
                    : 'bg-black/40 border-white/10 text-neutral-400 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[11px]">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Method Details */}
      {paymentMethod === 'UPI' && (
        <div className="p-4 rounded-xl bg-black/40 border border-white/10 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
          <div className="w-28 h-28 bg-white p-2 rounded-xl shrink-0 flex items-center justify-center">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`upi://pay?pa=${BRAND_INFO.upiId}&pn=${BRAND_INFO.name}&am=${paymentMode === 'full' ? remainingBalance : customPayAmount}`)}`}
              alt="UPI QR Code"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="space-y-1.5 text-xs">
            <span className="text-[11px] font-tech text-neutral-400 block">Scan with GPay, PhonePe, Paytm</span>
            <div className="flex items-center gap-2 justify-center sm:justify-start">
              <code className="text-white font-mono bg-white/10 px-2 py-0.5 rounded text-xs">{BRAND_INFO.upiId}</code>
              <button
                type="button"
                onClick={copyUpiId}
                aria-label={upiCopied ? 'UPI ID copied' : 'Copy UPI ID'}
                className="text-neutral-400 hover:text-white"
              >
                {upiCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-[11px] text-neutral-400">
              Auto-verified within 5 seconds of confirmation in your UPI app.
            </p>
          </div>
        </div>
      )}

      {paymentMethod === 'Card' && (
        <div className="space-y-3">
          <div>
            <label htmlFor="servicetracker-card-number" className="text-[11px] font-tech text-neutral-400 block mb-1">Card Number</label>
            <input id="servicetracker-card-number"
              type="text"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white font-mono focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="servicetracker-expiry-mm-yy" className="text-[11px] font-tech text-neutral-400 block mb-1">Expiry MM/YY</label>
              <input id="servicetracker-expiry-mm-yy"
                type="text"
                value={cardExpiry}
                onChange={(e) => setCardExpiry(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white font-mono focus:border-white/40 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="servicetracker-cvv" className="text-[11px] font-tech text-neutral-400 block mb-1">CVV</label>
              <input id="servicetracker-cvv"
                type="password"
                value={cardCvv}
                onChange={(e) => setCardCvv(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white font-mono focus:border-white/40 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {paymentMethod === 'Net Banking' && (
        <div className="space-y-2">
          <label htmlFor="servicetracker-select-banking-institution" className="text-[11px] font-tech text-neutral-400 block">Select Banking Institution</label>
          <select id="servicetracker-select-banking-institution"
            value={selectedBank}
            onChange={(e) => setSelectedBank(e.target.value)}
            className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white focus:border-white/40 focus:outline-none"
          >
            <option value="HDFC Bank">HDFC Bank</option>
            <option value="ICICI Bank">ICICI Bank</option>
            <option value="State Bank of India">State Bank of India</option>
            <option value="Axis Bank">Axis Bank</option>
            <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
          </select>
        </div>
      )}

      {paymentMethod === 'Cash at Counter' && (
        <div className="p-4 rounded-xl bg-black/40 border border-white/10 text-xs text-neutral-300 space-y-1">
          <strong className="text-white block">Pay at Workshop Cash Counter</strong>
          <p>You can pay via cash, POS card swipe, or UPI at the {BRAND_INFO.shortName} reception desk when collecting your vehicle.</p>
        </div>
      )}

      {/* Submit Button */}
      <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowPaymentModal(false)}
          className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white font-tech text-xs"
        >
          Cancel
        </button>

        <button
          type="button"
          disabled={isProcessingPayment}
          onClick={handleExecutePayment}
          className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-tech font-bold text-xs flex items-center gap-2"
        >
          {isProcessingPayment ? (
            <>
              <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Verifying with Bank...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>Confirm Payment ₹{(paymentMode === 'full' ? remainingBalance : customPayAmount).toLocaleString('en-IN')}</span>
            </>
          )}
        </button>
      </div>
    </>
  );
};
