import { type TechnicianDashboardModel } from './useTechnicianDashboard';
import { JobCard } from '../../types';

/** Diagnosis notes and labour hours. */
export const TechnicianJobWorkLog = ({ m, job: selectedJob }: { m: TechnicianDashboardModel; job: JobCard }) => {
  const { diagText, setDiagText, labourDesc, setLabourDesc, labourHours, setLabourHours, labourRate, setLabourRate, handleSaveDiagnosis, handleAddLabour } = m;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Diagnosis & Notes */}
      <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-base">Technician Diagnostics & Fault Log</h3>
          <span className="text-[11px] font-tech text-[#ff5500]">OBD-II live linked</span>
        </div>

        <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 space-y-1 text-xs">
          <span className="text-neutral-400 text-[11px] font-tech">Current Diagnosis Finding</span>
          <p className="text-white font-mono">{selectedJob.technicianDiagnosis || 'Pending evaluation...'}</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="technician-update-technical-diagnosis-not" className="text-[11px] font-tech text-neutral-400 block">
            Update Technical Diagnosis Note
          </label>
          <textarea id="technician-update-technical-diagnosis-not"
            rows={3}
            value={diagText}
            onChange={(e) => setDiagText(e.target.value)}
            placeholder="Record observed play in suspension arm, rotor thickness measurement, ECU error code..."
            className="w-full rounded-xl bg-black/40 border border-white/10 p-3 text-xs text-white focus:outline-none focus:border-white/40"
          />
          <button
            type="button"
            onClick={handleSaveDiagnosis}
            className="px-4 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors text-xs"
          >
            Save Diagnosis to Job Card
          </button>
        </div>

        {/* Internal Notes History */}
        <div className="pt-3 border-t border-white/10 space-y-2">
          <span className="text-[11px] font-tech text-neutral-400 block">
            Internal Workshop Audit Notes ({selectedJob.notes?.length || 0})
          </span>
          <div className="space-y-1 max-h-32 overflow-y-auto pr-2 text-[11px] font-mono text-neutral-300">
            {(selectedJob.notes || []).map((n, i) => (
              <div key={i} className="p-2 rounded bg-black/20 border border-white/5">
                {n}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Labour Hours Tracker */}
      <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-base">Labour & Workshop Operations</h3>
          <span className="text-[11px] font-tech text-emerald-400">BILLABLE LABOUR</span>
        </div>

        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {(selectedJob.labour || []).map((l) => (
            <div key={l.id} className="p-3 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between text-xs">
              <div>
                <strong className="text-white block">{l.description}</strong>
                <span className="text-neutral-400 text-[11px]">{l.hours} hrs @ ₹{l.ratePerHour}/hr</span>
              </div>
              <strong className="font-mono text-white text-sm">₹{l.total.toLocaleString('en-IN')}</strong>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-xl bg-black/30 border border-white/5 space-y-3">
          <span className="text-[11px] font-tech text-neutral-300 block">Add Workshop Operation</span>
          <input
            type="text"
            value={labourDesc}
            onChange={(e) => setLabourDesc(e.target.value)}
            placeholder="e.g. Brake Caliper Ultrasonic Cleaning & Lube"
            className="w-full rounded-xl bg-black/40 border border-white/10 p-2.5 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="technician-hours" className="text-[11px] text-neutral-400 block mb-1">Hours</label>
              <input id="technician-hours"
                type="number"
                step="0.5"
                value={labourHours}
                onChange={(e) => setLabourHours(Number(e.target.value))}
                className="w-full rounded-xl bg-black/40 border border-white/10 p-2 text-xs text-white font-mono"
              />
            </div>
            <div>
              <label htmlFor="technician-rate-hr" className="text-[11px] text-neutral-400 block mb-1">Rate/Hr (₹)</label>
              <input id="technician-rate-hr"
                type="number"
                value={labourRate}
                onChange={(e) => setLabourRate(Number(e.target.value))}
                className="w-full rounded-xl bg-black/40 border border-white/10 p-2 text-xs text-white font-mono"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddLabour}
            className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-tech font-bold text-xs"
          >
            Append Labour Operation
          </button>
        </div>
      </div>
    </div>
  );
};
