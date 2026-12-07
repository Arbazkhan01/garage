import { X } from 'lucide-react';
import type { Invoice } from '../../types';
import { useDialogA11y } from '../a11y';
import { dialogCls, overlayCls } from '../admin/catalogUi';
import { BillShareButtons } from './BillShareButtons';

/** Staff: one bill's PDF download, share, WhatsApp and "New link", from the Invoices table. */
export const BillShareModal = ({ invoice, canRenew, onClose }: { invoice: Invoice; canRenew: boolean; onClose: () => void }) => {
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  return (
    <div className={overlayCls}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="bill-share-title" tabIndex={-1} className={`${dialogCls} max-w-lg text-xs`}>
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="bill-share-title" className="font-bold text-lg text-white">Bill {invoice.invoiceNumber}</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="text-neutral-400 hover:text-white"><X aria-hidden="true" className="w-5 h-5" /></button>
        </div>
        <p className="text-neutral-300">
          {invoice.customerName} · ₹{invoice.total.toLocaleString('en-IN')}
          {invoice.customerPhone ? ` · ${invoice.customerPhone}` : ''}
        </p>
        <BillShareButtons invoice={invoice} staff canRenew={canRenew} />
        <p className="text-neutral-500">
          The link opens the bill PDF without logging in. Anyone who has the link can see this bill, so send it only to the customer.
        </p>
      </div>
    </div>
  );
};
