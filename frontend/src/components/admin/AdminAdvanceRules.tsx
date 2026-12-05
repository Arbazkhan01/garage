import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AdvanceRules } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { AdvanceService } from '../../services/advanceService';

/** Pricing tab: when work needs an advance before it starts (big quotations; customers who owe money). */
export const AdminAdvanceRules = () => {
  const [rules, setRules] = useState<AdvanceRules | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    AdvanceService.rules().then(setRules).catch(reportError);
  }, []);

  if (!rules) return null;
  const valid = rules.quoteThreshold >= 0 && rules.percent >= 0 && rules.percent <= 100;

  const save = async () => {
    setSaving(true);
    try {
      setRules(await AdvanceService.saveRules(rules));
      showToast('Advance rules saved');
    } catch (err) {
      reportError(err);
    } finally {
      setSaving(false);
    }
  };

  const num = (v: string) => Number(v.replace(/\D/g, '') || 0);
  return (
    <section aria-labelledby="advance-rules-title" className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4 text-sm">
      <h2 id="advance-rules-title" className="font-bold text-white flex items-center gap-2">
        <ShieldCheck aria-hidden="true" className="w-4 h-4 text-[#ff5500]" />Advance before work starts
      </h2>
      <p className="text-xs text-neutral-400">
        Work can't start until the advance is paid. It applies to quotations at or above the amount below, and to customers who
        still owe money or had money waived before (their old dues must be cleared too). The owner can start a job without it.
      </p>
      <label htmlFor="adv-enabled" className="flex items-center gap-2 text-white">
        <input id="adv-enabled" type="checkbox" checked={rules.enabled} onChange={(e) => setRules({ ...rules, enabled: e.target.checked })} className="accent-[#ff5500]" />
        Ask for an advance before work starts
      </label>
      <div className="grid grid-cols-2 gap-3 max-w-md">
        <div>
          <label htmlFor="adv-threshold" className="block text-xs text-neutral-400 mb-1">Quotation of at least (₹)</label>
          <input id="adv-threshold" inputMode="numeric" value={rules.quoteThreshold} disabled={!rules.enabled}
            onChange={(e) => setRules({ ...rules, quoteThreshold: num(e.target.value) })}
            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white font-mono disabled:opacity-50" />
        </div>
        <div>
          <label htmlFor="adv-percent" className="block text-xs text-neutral-400 mb-1">Advance (% of the quotation)</label>
          <input id="adv-percent" inputMode="numeric" value={rules.percent} disabled={!rules.enabled}
            onChange={(e) => setRules({ ...rules, percent: Math.min(100, num(e.target.value)) })}
            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white font-mono disabled:opacity-50" />
        </div>
      </div>
      <button type="button" onClick={save} disabled={!valid || saving}
        className="px-4 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-bold disabled:opacity-50">
        {saving ? 'Saving…' : 'Save'}
      </button>
    </section>
  );
};
