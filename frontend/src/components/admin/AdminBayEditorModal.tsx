import { useState } from 'react';
import type { ServiceBay } from '../../types';
import { AdminService } from '../../services/adminService';
import { reportError, showToast } from '../../services/apiClient';
import { useDialogA11y } from '../a11y';
import { dialogCls, fieldCls, ghostBtn, labelCls, overlayCls, primaryBtn } from './catalogUi';

const BAY_TYPES: ServiceBay['type'][] = ['Mechanical', 'Diagnostics', 'Detailing', 'Wheel Bay', 'Inspection Lift'];

/** Add a bay, or rename / change the type of one (open bookings in it move with the new name). */
export const AdminBayEditorModal = ({ bay, bays, onClose }: { bay: ServiceBay | null; bays: ServiceBay[]; onClose: () => void }) => {
  const [name, setName] = useState(bay?.name ?? `Bay ${String(bays.length + 1).padStart(2, '0')}`);
  const [type, setType] = useState<ServiceBay['type']>(bay?.type ?? 'Mechanical');
  const [saving, setSaving] = useState(false);
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);

  const clean = name.trim();
  const clash = bays.some((b) => b.id !== bay?.id && b.name.toLowerCase() === clean.toLowerCase());
  const issue = !clean ? 'Give the bay a name.' : clash ? `There is already a bay called ${clean}.` : null;

  const save = async () => {
    if (issue) return;
    setSaving(true);
    try {
      if (bay) {
        await AdminService.editBay(bay.id, { name: clean, type });
        showToast(`${clean} saved`);
      } else {
        await AdminService.addBay(clean, type);
        showToast(`${clean} added: one more booking fits in each time slot`);
      }
      onClose();
    } catch (err) {
      reportError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={overlayCls}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="bay-editor-title" tabIndex={-1} className={`${dialogCls} max-w-md`}>
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="bay-editor-title" className="font-bold text-lg text-white">{bay ? `Edit ${bay.name}` : 'Add a bay'}</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="text-neutral-400 hover:text-white">✕</button>
        </div>
        <div className="space-y-4 text-xs">
          <div>
            <label htmlFor="bay-name" className={labelCls}>Bay name</label>
            <input id="bay-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={64} className={fieldCls} />
          </div>
          <div>
            <label htmlFor="bay-type" className={labelCls}>Type</label>
            <select id="bay-type" value={type} onChange={(e) => setType(e.target.value as ServiceBay['type'])} className={fieldCls}>
              {BAY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <p className="text-neutral-500">
            {bay
              ? 'Renaming also renames the bay on its open bookings and job cards.'
              : 'Each bay lets one more booking into every time slot.'}
          </p>
        </div>
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-end gap-3">
          {issue && <p role="status" className="text-xs text-amber-400 mr-auto">{issue}</p>}
          <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
          <button type="button" onClick={save} disabled={!!issue || saving} className={primaryBtn}>
            {saving ? 'Saving...' : bay ? 'Save bay' : 'Add bay'}
          </button>
        </div>
      </div>
    </div>
  );
};
