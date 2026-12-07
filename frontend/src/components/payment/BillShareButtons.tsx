import { useRef, useState } from 'react';
import { Download, Link2, MessageCircle, Share2 } from 'lucide-react';
import type { Invoice } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { InvoiceService } from '../../services/invoiceService';
import { BRAND_INFO } from '../../data/automotiveData';
import { BillRenewLinkModal } from './BillRenewLinkModal';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const btn = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white text-xs transition-colors disabled:opacity-50';

/** WhatsApp wants the country code: Indian 10-digit numbers get 91 in front. */
export const whatsappNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
};

/** The ready-made message that goes with the bill link. */
export const billMessage = (invoice: Invoice, url: string) => {
  if (invoice.paymentStatus === 'void') {
    return `Hello ${invoice.customerName}, your bill ${invoice.invoiceNumber} from ${BRAND_INFO.name} was cancelled. View: ${url}`;
  }
  const balance = invoice.remainingAmount ?? 0;
  return `Hello ${invoice.customerName}, your bill ${invoice.invoiceNumber} from ${BRAND_INFO.name} is ${inr(invoice.total)}. `
    + `${balance > 0 ? `Balance due ${inr(balance)}.` : 'Paid in full.'} View or download: ${url}`;
};

type Prepared = { url: string; file: File | null };

type Props = {
  invoice: Invoice;
  /** Staff see "Send on WhatsApp" (to the customer's number). */
  staff?: boolean;
  /** invoices.manage: "New link" (the old link stops working). */
  canRenew?: boolean;
};

/** Download the bill PDF, share it (file + link), and for staff send it to the customer on WhatsApp. */
export const BillShareButtons = ({ invoice, staff = false, canRenew = false }: Props) => {
  const [busy, setBusy] = useState<null | 'download' | 'share' | 'whatsapp'>(null);
  const [renewing, setRenewing] = useState(false);
  const prepared = useRef<Prepared | null>(null);

  const run = async (kind: 'download' | 'share' | 'whatsapp', work: () => Promise<void>) => {
    setBusy(kind);
    try {
      await work();
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') reportError(err); // AbortError: share sheet closed
    } finally {
      setBusy(null);
    }
  };

  const openShareSheet = async ({ url, file }: Prepared) => {
    const title = `Bill ${invoice.invoiceNumber}`;
    const text = billMessage(invoice, url);
    // Phones that can share files get the PDF itself (straight into WhatsApp etc.), plus the link in the text.
    if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title, text });
    else await navigator.share({ title, text, url });
  };

  const share = () => run('share', async () => {
    if (prepared.current) {
      // Second tap after the browser refused the first one: everything is ready, so the sheet opens at once.
      const ready = prepared.current;
      prepared.current = null;
      await openShareSheet(ready);
      return;
    }
    const url = await InvoiceService.shareLink(invoice.id);
    if (!navigator.share) {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        showToast('Link copied. Paste it in WhatsApp, SMS or email.');
      } else {
        window.prompt('Copy this link to the bill:', url);
      }
      return;
    }
    const ready: Prepared = { url, file: await InvoiceService.pdfFile(invoice).catch(() => null) };
    try {
      await openShareSheet(ready);
    } catch (err) {
      // Some phones (iPhone Safari) only open the share sheet straight after a tap, and fetching took too long.
      if ((err as { name?: string })?.name !== 'NotAllowedError') throw err;
      prepared.current = ready;
      showToast('The bill is ready. Tap Share again.');
    }
  });

  const sendOnWhatsApp = () => run('whatsapp', async () => {
    // Open the tab first (inside the click) so pop-up blockers allow it, then point it at WhatsApp.
    const tab = window.open('', '_blank');
    try {
      const url = await InvoiceService.shareLink(invoice.id);
      const target = `https://wa.me/${whatsappNumber(invoice.customerPhone)}?text=${encodeURIComponent(billMessage(invoice, url))}`;
      if (tab) tab.location.href = target;
      else window.location.href = target;
    } catch (err) {
      tab?.close();
      throw err;
    }
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={btn} disabled={busy !== null} onClick={() => run('download', () => InvoiceService.downloadPdf(invoice))}>
        <Download aria-hidden="true" className="w-3.5 h-3.5" /> {busy === 'download' ? 'Making PDF...' : 'Download PDF'}
      </button>
      <button type="button" className={btn} disabled={busy !== null} onClick={share}>
        <Share2 aria-hidden="true" className="w-3.5 h-3.5" /> {busy === 'share' ? 'Getting link...' : 'Share'}
      </button>
      {staff && invoice.customerPhone && (
        <button type="button" className={`${btn} bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300`} disabled={busy !== null} onClick={sendOnWhatsApp}>
          <MessageCircle aria-hidden="true" className="w-3.5 h-3.5" /> {busy === 'whatsapp' ? 'Opening...' : 'Send on WhatsApp'}
        </button>
      )}
      {canRenew && (
        <button type="button" className={btn} disabled={busy !== null} onClick={() => setRenewing(true)}>
          <Link2 aria-hidden="true" className="w-3.5 h-3.5" /> New link
        </button>
      )}
      {renewing && <BillRenewLinkModal invoice={invoice} onClose={() => setRenewing(false)} />}
    </div>
  );
};
