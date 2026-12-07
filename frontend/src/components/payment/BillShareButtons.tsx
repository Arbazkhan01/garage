import type { Invoice } from '../../types';
import { InvoiceService } from '../../services/invoiceService';
import { BRAND_INFO } from '../../data/automotiveData';
import { DocShareButtons, type ShareableDoc } from './DocShareButtons';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** The ready-made message that goes with the bill link. */
export const billMessage = (invoice: Invoice, url: string) => {
  if (invoice.paymentStatus === 'void') {
    return `Hello ${invoice.customerName}, your bill ${invoice.invoiceNumber} from ${BRAND_INFO.name} was cancelled. View: ${url}`;
  }
  const balance = invoice.remainingAmount ?? 0;
  return `Hello ${invoice.customerName}, your bill ${invoice.invoiceNumber} from ${BRAND_INFO.name} is ${inr(invoice.total)}. `
    + `${balance > 0 ? `Balance due ${inr(balance)}.` : 'Paid in full.'} View or download: ${url}`;
};

/** A bill's PDF: download, share, and for staff send on WhatsApp / New link (invoices.manage). */
export const BillShareButtons = ({ invoice, staff = false, canRenew = false }: { invoice: Invoice; staff?: boolean; canRenew?: boolean }) => {
  const doc: ShareableDoc = {
    name: `Bill ${invoice.invoiceNumber}`,
    customerPhone: invoice.customerPhone,
    message: (url) => billMessage(invoice, url),
    pdf: () => InvoiceService.pdfFile(invoice),
    download: () => InvoiceService.downloadPdf(invoice),
    link: () => InvoiceService.shareLink(invoice.id),
    renew: () => InvoiceService.renewShareLink(invoice.id),
  };
  return <DocShareButtons doc={doc} staff={staff} canRenew={canRenew} />;
};
