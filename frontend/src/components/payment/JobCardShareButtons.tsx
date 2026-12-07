import { JobCardService } from '../../services/jobCardService';
import { BRAND_INFO } from '../../data/automotiveData';
import { DocShareButtons, type ShareableDoc } from './DocShareButtons';

type Props = {
  jobCardId: string;
  jobCardNumber: string;
  customerName: string;
  customerPhone?: string;
  /** Staff see "Send on WhatsApp". */
  staff?: boolean;
  /** jobcards.manage: "New link". */
  canRenew?: boolean;
};

/** The job card as the customer's vehicle receipt: download, share, and for staff send on WhatsApp. */
export const JobCardShareButtons = ({ jobCardId, jobCardNumber, customerName, customerPhone, staff = false, canRenew = false }: Props) => {
  const doc: ShareableDoc = {
    name: `Job card ${jobCardNumber}`,
    downloadLabel: 'Job card PDF',
    customerPhone,
    message: (url) => `Hello ${customerName}, we have received your car at ${BRAND_INFO.name}. Your job card ${jobCardNumber} `
      + `(the work we will do and the estimate): ${url}`,
    pdf: () => JobCardService.receiptPdf(jobCardId, jobCardNumber),
    download: () => JobCardService.downloadReceipt(jobCardId, jobCardNumber),
    link: () => JobCardService.receiptLink(jobCardId),
    renew: () => JobCardService.renewReceiptLink(jobCardId),
  };
  return <DocShareButtons doc={doc} staff={staff} canRenew={canRenew} />;
};
