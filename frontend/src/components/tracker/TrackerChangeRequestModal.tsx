import { m as motion } from 'motion/react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { type ServiceTrackerModel } from './useServiceTracker';

export const TrackerChangeRequestModal = ({ m }: { m: ServiceTrackerModel }) => {
  const { setShowChangeModal, changeDialogRef, changeNotes, setChangeNotes, changeSubmitted, handleSubmitScopeRevision, showChangeModal } = m;
  if (!showChangeModal) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div ref={changeDialogRef} role="dialog" aria-modal="true" aria-labelledby="change-dialog-title" tabIndex={-1}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[#141416] border border-white/15 rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl"
      >
        <div className="flex justify-between items-start">
          <div>
            <h3 id="change-dialog-title" className="text-lg font-bold text-white">Request Quotation Changes</h3>
            <p className="text-xs text-neutral-400">Specify scopes you wish to remove or request advisor guidance.</p>
          </div>
          <button aria-label="Close" onClick={() => setShowChangeModal(false)} className="text-neutral-500 hover:text-white">
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {changeSubmitted ? (
          <div className="p-4 rounded-xl bg-emerald-500/20 text-emerald-400 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Revision request submitted. Service advisor will call you shortly.</span>
          </div>
        ) : (
          <form onSubmit={handleSubmitScopeRevision} className="space-y-4">
            <textarea
              rows={4}
              required
              value={changeNotes}
              onChange={(e) => setChangeNotes(e.target.value)}
              placeholder="e.g. Please defer the front brake pad replacement until the next service. Proceed with synthetic oil change and AC servicing only."
              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs text-white focus:border-white/40 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowChangeModal(false)}
                className="px-4 py-2 rounded-lg bg-white/5 text-neutral-400 text-xs font-tech"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white text-xs font-tech font-bold"
              >
                Submit Revision Request
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
};
