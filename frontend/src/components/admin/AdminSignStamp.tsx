import { useState } from 'react';
import type { BillSettings } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { InvoiceService } from '../../services/invoiceService';
import { ghostBtn } from './catalogUi';

type Kind = 'signature' | 'stamp';
const MAX_BYTES = 500 * 1024;

const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

/** Upload or remove the company's signature and stamp; they print above the signatory line on the PDFs. */
export const AdminSignStamp = ({ s, onSaved }: { s: BillSettings; onSaved: (saved: BillSettings) => void }) => {
  const [busy, setBusy] = useState<Kind | null>(null);
  const [problem, setProblem] = useState('');

  const upload = async (kind: Kind, file: File | undefined) => {
    if (!file) return;
    setProblem('');
    if (!['image/png', 'image/jpeg'].includes(file.type)) return setProblem('Choose a PNG or JPG image.');
    if (file.size > MAX_BYTES) return setProblem('The image is too big: keep it under 500 KB.');
    setBusy(kind);
    try {
      onSaved(await InvoiceService.uploadBillImage(kind, await readAsDataUrl(file)));
      showToast(kind === 'signature' ? 'Signature saved' : 'Stamp saved');
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (kind: Kind) => {
    setBusy(kind);
    try {
      onSaved(await InvoiceService.removeBillImage(kind));
      showToast(kind === 'signature' ? 'Signature removed' : 'Stamp removed');
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <fieldset className="space-y-2">
      <legend className="font-tech text-xs font-semibold text-white">Company signature and stamp</legend>
      <p className="text-xs text-neutral-500">
        PNG or JPG, up to 500 KB. A clear photo or scan on white paper works; a PNG with a see-through background looks best.
        Saved at once; printed on bills, job cards and quotations where the signature switch is on.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {(['signature', 'stamp'] as Kind[]).map((kind) => {
          const image = kind === 'signature' ? s.signatureImage : s.stampImage;
          const id = `bill-${kind}-file`;
          return (
            <div key={kind} className="rounded-lg border border-white/[0.06] p-3 space-y-2">
              <label htmlFor={id} className="block font-tech text-neutral-300">{kind === 'signature' ? 'Signature' : 'Stamp'}</label>
              <div className="h-20 rounded bg-white flex items-center justify-center">
                {image ? <img src={image} alt={`Company ${kind}`} className="max-h-[72px] max-w-full object-contain" />
                  : <span className="text-neutral-400">Not uploaded</span>}
              </div>
              <div className="flex flex-wrap gap-2">
                <input id={id} type="file" accept="image/png,image/jpeg" disabled={busy !== null}
                  onChange={(e) => { void upload(kind, e.target.files?.[0]); e.target.value = ''; }}
                  className="text-neutral-400 file:mr-2 file:rounded file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-neutral-200" />
                {image && (
                  <button type="button" className={ghostBtn} disabled={busy !== null} onClick={() => remove(kind)}>
                    {busy === kind ? 'Working...' : 'Remove'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {problem && <p role="alert" className="text-xs text-amber-400">{problem}</p>}
    </fieldset>
  );
};
