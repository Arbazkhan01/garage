import type { BillShow } from '../../types';

type Doc = keyof BillShow;
const GROUPS: { doc: Doc; title: string; items: { key: string; label: string }[] }[] = [
  { doc: 'bill', title: 'Bill', items: [
    { key: 'qtyRate', label: 'Qty and Rate columns' },
    { key: 'payments', label: 'Payments received' },
    { key: 'upi', label: 'Pay by UPI line' },
    { key: 'warranty', label: 'Warranty line' },
    { key: 'signature', label: 'Signature and stamp' },
  ] },
  { doc: 'jobCard', title: 'Job card', items: [
    { key: 'complaint', label: "Customer's complaint" },
    { key: 'findings', label: 'Our findings' },
    { key: 'estimate', label: 'Estimated cost' },
    { key: 'signatures', label: 'Signature section' },
  ] },
  { doc: 'quotation', title: 'Quotation', items: [
    { key: 'typeColumn', label: 'Type column (Parts / Labour)' },
    { key: 'notes', label: 'Notes' },
    { key: 'howToApprove', label: 'How to approve' },
    { key: 'estimateNote', label: '"This is an estimate" line' },
    { key: 'signature', label: 'Signature and stamp' },
  ] },
];

/** Owner's on/off switches for the parts of each printed document. */
export const AdminPdfSwitches = ({ show, onChange }: { show: BillShow; onChange: (show: BillShow) => void }) => {
  const flip = (doc: Doc, key: string, on: boolean) =>
    onChange({ ...show, [doc]: { ...show[doc], [key]: on } } as BillShow);
  return (
    <fieldset className="space-y-2">
      <legend className="font-tech text-xs font-semibold text-white">What the PDFs show</legend>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        {GROUPS.map((g) => (
          <div key={g.doc} className="rounded-lg border border-white/[0.06] p-3 space-y-2">
            <p className="font-tech text-neutral-300">{g.title}</p>
            {g.items.map((item) => {
              const id = `pdf-show-${g.doc}-${item.key}`;
              const on = (show[g.doc] as Record<string, boolean>)[item.key];
              return (
                <div key={item.key} className="flex items-center gap-2">
                  <input id={id} type="checkbox" checked={on} onChange={(e) => flip(g.doc, item.key, e.target.checked)}
                    className="accent-[#ff5500] w-4 h-4" />
                  <label htmlFor={id} className="text-neutral-300">{item.label}</label>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </fieldset>
  );
};
