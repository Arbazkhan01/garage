import { useState } from 'react';
import { Technician } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { formatClock, TechnicianService } from '../../services/technicianService';

const DEFAULT_START = '09:00';
const DEFAULT_END = '18:30';

/** Shift times on a technician card; editable for staff with workshop.manage. */
export const AdminTechnicianShift = ({ tech, canEdit }: { tech: Technician; canEdit: boolean }) => {
  const savedStart = tech.shiftStart ?? DEFAULT_START;
  const savedEnd = tech.shiftEnd ?? DEFAULT_END;
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState(savedStart);
  const [end, setEnd] = useState(savedEnd);
  const [saving, setSaving] = useState(false);
  const invalid = start >= end;

  const save = async () => {
    setSaving(true);
    try {
      await TechnicianService.setShift(tech.id, start, end);
      showToast(`Shift updated for ${tech.name}`);
      setEditing(false);
    } catch (err) {
      reportError(err);
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="flex items-center justify-between text-xs">
        <span className="text-neutral-400">Shift <strong className="text-white font-normal">{formatClock(savedStart)} - {formatClock(savedEnd)}</strong></span>
        {canEdit && (
          <button type="button" onClick={() => { setStart(savedStart); setEnd(savedEnd); setEditing(true); }}
            className="text-[#ff7a33] hover:text-[#ff5500] font-semibold" aria-label={`Change shift for ${tech.name}`}>
            Change
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2 text-xs">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor={`shift-start-${tech.id}`} className="block text-neutral-400">Starts</label>
          <input id={`shift-start-${tech.id}`} type="time" value={start} onChange={(e) => setStart(e.target.value)}
            className="w-full mt-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-white [color-scheme:dark]" />
        </div>
        <div>
          <label htmlFor={`shift-end-${tech.id}`} className="block text-neutral-400">Ends</label>
          <input id={`shift-end-${tech.id}`} type="time" value={end} onChange={(e) => setEnd(e.target.value)}
            className="w-full mt-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-white [color-scheme:dark]" />
        </div>
      </div>
      {invalid && <p role="alert" className="text-red-400">The shift must end after it starts.</p>}
      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={saving || invalid}
          className="px-3 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold disabled:opacity-50">
          {saving ? 'Saving...' : 'Save shift'}
        </button>
        <button type="button" onClick={() => setEditing(false)} className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white">
          Cancel
        </button>
      </div>
    </div>
  );
};
