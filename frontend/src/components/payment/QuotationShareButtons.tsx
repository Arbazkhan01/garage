import { BookingService } from '../../services/bookingService';
import { BRAND_INFO } from '../../data/automotiveData';
import { DocShareButtons, type ShareableDoc } from './DocShareButtons';

type Props = {
  bookingId: string;
  quotationNumber: string;
  total: number;
  customerName: string;
  customerPhone?: string;
  /** Staff see "Send on WhatsApp". */
  staff?: boolean;
  /** bookings.manage: "New link". */
  canRenew?: boolean;
};

/** The quotation as a PDF: download, share, and for staff send on WhatsApp. */
export const QuotationShareButtons = ({ bookingId, quotationNumber, total, customerName, customerPhone, staff = false, canRenew = false }: Props) => {
  const doc: ShareableDoc = {
    name: `Quotation ${quotationNumber}`,
    downloadLabel: 'Quotation PDF',
    customerPhone,
    message: (url) => `Hello ${customerName}, your quotation ${quotationNumber} from ${BRAND_INFO.name} comes to `
      + `₹${total.toLocaleString('en-IN')} (GST included). Please have a look and approve it: ${url}`,
    pdf: () => BookingService.quotationPdf(bookingId, quotationNumber),
    download: () => BookingService.downloadQuotation(bookingId, quotationNumber),
    link: () => BookingService.quotationLink(bookingId),
    renew: () => BookingService.renewQuotationLink(bookingId),
  };
  return <DocShareButtons doc={doc} staff={staff} canRenew={canRenew} />;
};
