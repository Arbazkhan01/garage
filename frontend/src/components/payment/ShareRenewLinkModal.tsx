import { useState } from 'react';
import { X } from 'lucide-react';
import { reportError, showToast } from '../../services/apiClient';
import { useDialogA11y } from '../a11y';
import { dialogCls, ghostBtn, overlayCls, primaryBtn } from '../admin/catalogUi';

/** Staff: replace a document's share link (bill or job card receipt), e.g. it was sent to the wrong person. */
export const ShareRenewLinkModal = ({ name, renew, onClose }: { name: string; renew: () => Promise<string>; onClose: () => void }) => {
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const url = await renew();
      await navigator.clipboard?.writeText(url).catch(() => undefined);
      showToast('New link ready (copied). The old link no longer opens it.');
      onClose();
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={overlayCls}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="renew-link-title" tabIndex={-1} className={`${dialogCls} max-w-md text-xs`}>
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="renew-link-title" className="font-bold text-lg text-white">New link for {name}</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="text-neutral-400 hover:text-white"><X aria-hidden="true" className="w-5 h-5" /></button>
        </div>
        <p className="text-neutral-300">
          The old link will stop working for everyone who has it. Use this if it went to the wrong person.
          Send the new link to the customer again.
        </p>
        <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
          <button type="button" onClick={submit} disabled={busy} className={primaryBtn}>{busy ? 'Making link...' : 'Make a new link'}</button>
        </div>
      </div>
    </div>
  );
};
