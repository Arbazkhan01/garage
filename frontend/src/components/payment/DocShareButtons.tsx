import { useRef, useState } from 'react';
import { Download, Link2, MessageCircle, Share2 } from 'lucide-react';
import { reportError, showToast } from '../../services/apiClient';
import { ShareRenewLinkModal } from './ShareRenewLinkModal';

const btn = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white text-xs transition-colors disabled:opacity-50';

/** WhatsApp wants the country code: Indian 10-digit numbers get 91 in front. */
export const whatsappNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
};

/** A document the backend makes as a PDF and can share by a secret link (a bill, a job card receipt). */
export type ShareableDoc = {
  /** e.g. "Bill INV-2026-00002": share sheet title and the "New link" pop-up. */
  name: string;
  /** Label of the download button when "Download PDF" alone would be unclear (e.g. "Job card PDF"). */
  downloadLabel?: string;
  customerPhone?: string;
  /** The WhatsApp / share text that goes with the link. */
  message: (url: string) => string;
  pdf: () => Promise<File>;
  download: () => Promise<void>;
  link: () => Promise<string>;
  renew: () => Promise<string>;
};

type Prepared = { url: string; file: File | null };
type Props = { doc: ShareableDoc; staff?: boolean; canRenew?: boolean };

/** Download PDF, Share (phones: the PDF file + link; computers: copy the link), staff: Send on WhatsApp, New link. */
export const DocShareButtons = ({ doc, staff = false, canRenew = false }: Props) => {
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
    const text = doc.message(url);
    // Phones that can share files get the PDF itself (straight into WhatsApp etc.), plus the link in the text.
    if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: doc.name, text });
    else await navigator.share({ title: doc.name, text, url });
  };

  const share = () => run('share', async () => {
    if (prepared.current) {
      // Second tap after the browser refused the first one: everything is ready, so the sheet opens at once.
      const ready = prepared.current;
      prepared.current = null;
      await openShareSheet(ready);
      return;
    }
    const url = await doc.link();
    if (!navigator.share) {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        showToast('Link copied. Paste it in WhatsApp, SMS or email.');
      } else {
        window.prompt('Copy this link:', url);
      }
      return;
    }
    const ready: Prepared = { url, file: await doc.pdf().catch(() => null) };
    try {
      await openShareSheet(ready);
    } catch (err) {
      // Some phones (iPhone Safari) only open the share sheet straight after a tap, and fetching took too long.
      if ((err as { name?: string })?.name !== 'NotAllowedError') throw err;
      prepared.current = ready;
      showToast('It is ready. Tap Share again.');
    }
  });

  const sendOnWhatsApp = () => run('whatsapp', async () => {
    // Open the tab first (inside the click) so pop-up blockers allow it, then point it at WhatsApp.
    const tab = window.open('', '_blank');
    try {
      const url = await doc.link();
      const target = `https://wa.me/${whatsappNumber(doc.customerPhone ?? '')}?text=${encodeURIComponent(doc.message(url))}`;
      if (tab) tab.location.href = target;
      else window.location.href = target;
    } catch (err) {
      tab?.close();
      throw err;
    }
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={btn} disabled={busy !== null} onClick={() => run('download', doc.download)}>
        <Download aria-hidden="true" className="w-3.5 h-3.5" /> {busy === 'download' ? 'Making PDF...' : doc.downloadLabel ?? 'Download PDF'}
      </button>
      <button type="button" className={btn} disabled={busy !== null} onClick={share}>
        <Share2 aria-hidden="true" className="w-3.5 h-3.5" /> {busy === 'share' ? 'Getting link...' : 'Share'}
      </button>
      {staff && doc.customerPhone && (
        <button type="button" className={`${btn} bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300`} disabled={busy !== null} onClick={sendOnWhatsApp}>
          <MessageCircle aria-hidden="true" className="w-3.5 h-3.5" /> {busy === 'whatsapp' ? 'Opening...' : 'Send on WhatsApp'}
        </button>
      )}
      {canRenew && (
        <button type="button" className={btn} disabled={busy !== null} onClick={() => setRenewing(true)}>
          <Link2 aria-hidden="true" className="w-3.5 h-3.5" /> New link
        </button>
      )}
      {renewing && <ShareRenewLinkModal name={doc.name} renew={doc.renew} onClose={() => setRenewing(false)} />}
    </div>
  );
};
