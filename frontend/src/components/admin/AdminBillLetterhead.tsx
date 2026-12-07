import { useEffect, useState } from 'react';
import type { BillSettings } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { InvoiceService } from '../../services/invoiceService';
import { cardCls, fieldCls, labelCls, primaryBtn } from './catalogUi';
import { AdminPdfSwitches } from './AdminPdfSwitches';
import { AdminSignStamp } from './AdminSignStamp';

// Same check as the server (schemas.GSTIN_PATTERN).
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

type TextField = 'businessName' | 'tagline' | 'phone' | 'email' | 'website' | 'signatureText';
const FIELDS: { key: TextField; id: string; label: string; max: number; placeholder?: string }[] = [
  { key: 'businessName', id: 'bill-business-name', label: 'Business name', max: 120 },
  { key: 'tagline', id: 'bill-tagline', label: 'Tagline (optional)', max: 160, placeholder: 'e.g. Multi-brand car service & repair' },
  { key: 'phone', id: 'bill-phone', label: 'Phone', max: 40 },
  { key: 'email', id: 'bill-email', label: 'Email', max: 190 },
  { key: 'website', id: 'bill-website', label: 'Website', max: 190 },
  { key: 'signatureText', id: 'bill-signature', label: 'Signature line (optional)', max: 120, placeholder: 'e.g. For Car On Mechanic, Authorised signatory' },
];

/** Owner (bills.setup): letterhead, footer, GSTIN, sign and stamp, and what each PDF shows (bill, job card, quotation). */
export const AdminBillLetterhead = () => {
  const [s, setS] = useState<BillSettings | null>(null);
  const [footer, setFooter] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    InvoiceService.getBillSettings()
      .then((loaded) => { setS(loaded); setFooter(loaded.footerLines.join('\n')); })
      .catch(reportError);
  }, []);

  if (!s) return <p role="status" className="text-sm text-neutral-500">Loading the bill letterhead...</p>;
  const set = (part: Partial<BillSettings>) => setS({ ...s, ...part });
  const footerLines = footer.split('\n').map((l) => l.trim()).filter(Boolean);
  const issue = !s.businessName.trim() ? 'Add the business name.'
    : s.gstin && !GSTIN_RE.test(s.gstin) ? 'The GSTIN should be 15 characters, e.g. 27ABCDE1234F1Z5.'
    : footerLines.length > 6 ? 'Keep the footer to 6 lines.'
    : footerLines.some((l) => l.length > 160) ? 'Each footer line can be up to 160 characters.'
    : null;

  const save = async () => {
    if (issue) return;
    setBusy(true);
    try {
      const saved = await InvoiceService.saveBillSettings({ ...s, footerLines });
      setS(saved);
      setFooter(saved.footerLines.join('\n'));
      showToast('PDF settings saved');
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="bill-letterhead" className={cardCls}>
      <h3 id="bill-letterhead" className="font-tech text-sm font-semibold text-white">PDF letterhead, footer, signature & GSTIN</h3>
      <p className="text-xs text-neutral-400">Used on every bill, job card and quotation PDF (downloads and shared links). Each bill keeps the GSTIN it was made with.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={f.id} className={labelCls}>{f.label}</label>
            <input id={f.id} value={s[f.key]} maxLength={f.max} placeholder={f.placeholder} onChange={(e) => set({ [f.key]: e.target.value })} className={fieldCls} />
          </div>
        ))}
        <div className="sm:col-span-2">
          <label htmlFor="bill-address" className={labelCls}>Address</label>
          <textarea id="bill-address" rows={2} value={s.address} maxLength={400} onChange={(e) => set({ address: e.target.value })} className={fieldCls} />
        </div>
        <div>
          <label htmlFor="bill-gstin" className={labelCls}>GSTIN</label>
          <input id="bill-gstin" value={s.gstin} maxLength={15} onChange={(e) => set({ gstin: e.target.value.toUpperCase().replace(/\s/g, '') })}
            aria-describedby="bill-gstin-hint" className={`${fieldCls} font-mono`} />
          <p id="bill-gstin-hint" className="mt-1 text-neutral-500">15 characters, e.g. 27ABCDE1234F1Z5. Leave empty if the garage has no GSTIN (bills then say "Bill", not "Tax Invoice").</p>
        </div>
        <div>
          <label htmlFor="bill-footer" className={labelCls}>Footer (one line each, up to 6)</label>
          <textarea id="bill-footer" rows={4} value={footer} onChange={(e) => setFooter(e.target.value)}
            placeholder={'e.g. Bank: HDFC Bank, A/c 1234, IFSC HDFC0001234\nThank you for choosing us!'} className={fieldCls} />
        </div>
      </div>

      <div aria-label="Preview" className="rounded-lg bg-white text-neutral-900 p-4 text-[11px] space-y-1">
        <p className="text-base font-bold">{s.businessName || 'Business name'}</p>
        {s.tagline && <p className="text-neutral-500">{s.tagline}</p>}
        {s.address && <p className="text-neutral-500">{s.address}</p>}
        <p className="text-neutral-500">{[s.phone, s.email, s.website].filter(Boolean).join(' · ')}</p>
        {s.gstin && <p className="font-semibold">GSTIN: {s.gstin}</p>}
        <div className="border-t-2 border-[#ff5500] my-2" />
        <p className="text-neutral-400 italic">... bill items and totals ...</p>
        {footerLines.map((l, i) => <p key={i}>{l}</p>)}
        {(s.signatureImage || s.stampImage) && (
          <div className="flex justify-end items-end gap-2 pt-2">
            {s.stampImage && <img src={s.stampImage} alt="" className="h-12 object-contain" />}
            {s.signatureImage && <img src={s.signatureImage} alt="" className="h-9 object-contain" />}
          </div>
        )}
        {(s.signatureText || s.signatureImage || s.stampImage) && (
          <p className="text-right pt-1">{s.signatureText || 'Authorised signatory'}</p>
        )}
      </div>

      <AdminSignStamp s={s} onSaved={(saved) => setS({ ...s, signatureImage: saved.signatureImage, stampImage: saved.stampImage })} />
      <AdminPdfSwitches show={s.show} onChange={(show) => set({ show })} />

      <div className="flex flex-wrap items-center justify-end gap-3">
        {issue && <p role="status" className="text-xs text-amber-400 mr-auto">{issue}</p>}
        <button type="button" onClick={save} disabled={!!issue || busy} className={primaryBtn}>{busy ? 'Saving...' : 'Save letterhead and switches'}</button>
      </div>
    </section>
  );
};
