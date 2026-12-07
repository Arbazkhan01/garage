import { useState } from 'react';
import { ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { TeamMember } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { SiteContentStore } from '../../services/siteContentStore';
import { cardCls, fieldCls, ghostBtn, labelCls, primaryBtn } from './catalogUi';

/** "Meet the team" on the home page. Empty list = the section is hidden. Initials are shown instead of photos. */
export const AdminTeamEditor = ({ initial }: { initial: TeamMember[] }) => {
  const [team, setTeam] = useState<TeamMember[]>(initial);
  const [busy, setBusy] = useState(false);
  const setMember = (i: number, part: Partial<TeamMember>) => setTeam(team.map((x, j) => (j === i ? { ...x, ...part } : x)));
  const moveUp = (i: number) => setTeam(team.map((x, j) => (j === i - 1 ? team[i] : j === i ? team[i - 1] : x)));
  const issue = team.some((p) => !p.name.trim() || !p.role.trim()) ? 'Every person needs a name and a role.' : null;

  const save = async () => {
    if (issue) return;
    setBusy(true);
    try {
      await SiteContentStore.saveTeam(team.map((p) => ({
        name: p.name.trim(), role: p.role.trim(), note: p.note?.trim() || undefined,
        yearsExperience: p.yearsExperience || undefined,
      })));
      showToast(team.length ? 'Team saved' : 'Team section hidden');
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="site-team" className={cardCls}>
      <h3 id="site-team" className="font-tech text-sm font-semibold text-white">Meet the team (home page)</h3>
      <p className="text-xs text-neutral-400">The section stays hidden while nobody is listed. Each person shows with their initials.</p>
      <div className="space-y-2 text-xs">
        {team.map((p, i) => (
          <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_6rem_1fr_auto] gap-2 items-end p-2 rounded bg-white/[0.02]">
            <div>
              <label htmlFor={`team-${i}-name`} className={labelCls}>Name</label>
              <input id={`team-${i}-name`} value={p.name} maxLength={80} onChange={(e) => setMember(i, { name: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label htmlFor={`team-${i}-role`} className={labelCls}>Role</label>
              <input id={`team-${i}-role`} value={p.role} maxLength={80} placeholder="e.g. Head mechanic" onChange={(e) => setMember(i, { role: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label htmlFor={`team-${i}-years`} className={labelCls}>Years</label>
              <input id={`team-${i}-years`} type="number" min={0} max={60} step={1} value={p.yearsExperience ?? ''}
                onChange={(e) => setMember(i, { yearsExperience: e.target.value === '' ? undefined : Number(e.target.value) })}
                className={`${fieldCls} font-mono text-right`} />
            </div>
            <div>
              <label htmlFor={`team-${i}-note`} className={labelCls}>One line (optional)</label>
              <input id={`team-${i}-note`} value={p.note ?? ''} maxLength={120} placeholder="e.g. Maruti & Hyundai specialist"
                onChange={(e) => setMember(i, { note: e.target.value })} className={fieldCls} />
            </div>
            <div className="flex gap-1.5">
              {i > 0 && (
                <button type="button" onClick={() => moveUp(i)} className={`${ghostBtn} py-2`} aria-label={`Move ${p.name || 'this person'} up`}>
                  <ArrowUp aria-hidden="true" className="w-3.5 h-3.5" />
                </button>
              )}
              <button type="button" onClick={() => setTeam(team.filter((_, j) => j !== i))} className={`${ghostBtn} py-2`} aria-label={`Remove ${p.name || 'this person'}`}>
                <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {team.length < 24 && (
          <button type="button" onClick={() => setTeam([...team, { name: '', role: '' }])} className={`${ghostBtn} flex items-center gap-1.5 mr-auto`}>
            <Plus aria-hidden="true" className="w-3.5 h-3.5" /> Add person
          </button>
        )}
        {issue && <p role="status" className="text-xs text-amber-400">{issue}</p>}
        <button type="button" onClick={save} disabled={!!issue || busy} className={primaryBtn}>{busy ? 'Saving...' : 'Save team'}</button>
      </div>
    </section>
  );
};
