import { X } from 'lucide-react';
import { PayInvoicePanel } from '../payment/PayInvoicePanel';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerPayInvoiceModal = ({ m }: { m: CustomerDashboardModel }) => {
  const { payingInvoice, setPayingInvoice, payInvoiceDialogRef, handleInvoicePaid } = m;
  if (!payingInvoice) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={payInvoiceDialogRef} role="dialog" aria-modal="true" aria-labelledby="payInvoice-dialog-title" tabIndex={-1}
        className="bg-[#141416] border border-white/10 rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="payInvoice-dialog-title" className="font-bold text-lg text-white">Payment info</h3>
          <button aria-label="Close" onClick={() => setPayingInvoice(null)} className="text-neutral-400 hover:text-white">
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>
        <PayInvoicePanel invoice={payingInvoice} onPaid={handleInvoicePaid} />
      </div>
    </div>
  );
};
