import { KeyRound, Pencil, UserPlus, UserCheck, UserX } from 'lucide-react';
import { StaffAccount } from '../../types';
import { type StaffModel, useStaffManagement } from './useStaffManagement';
import { AdminStaffEditorModal } from './AdminStaffEditorModal';
import { AdminStaffPasswordModal, AdminIssuedPasswordNotice } from './AdminStaffPasswordModal';
import { ROLE_INFO } from './staffRoles';


const lastSeen = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Never';

const StaffRow = ({ a, s }: { a: StaffAccount; s: StaffModel }) => {
  const info = ROLE_INFO[a.role as keyof typeof ROLE_INFO] ?? ROLE_INFO.staff;
  const labels = new Map(s.catalogue.permissions.map((p) => [p.key, p.label]));
  const isMe = a.id === s.me?.id;
  const btn = 'p-2 rounded-lg bg-white/[0.04] hover:bg-white/10 text-neutral-300 hover:text-white disabled:opacity-40 transition-colors';

  return (
    <li className={`p-4 rounded-lg border border-white/[0.06] bg-black/30 flex flex-col lg:flex-row lg:items-center gap-4 ${a.isActive ? '' : 'opacity-60'}`}>
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-white">{a.name}{isMe && <span className="text-neutral-500 font-normal"> (you)</span>}</h3>
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-tech ${info.tone}`}>
            <info.icon aria-hidden="true" className="w-3 h-3" /> {info.label}
          </span>
          {!a.isActive && <span className="px-2 py-0.5 rounded text-[11px] font-tech bg-red-500/15 text-red-300">Deactivated</span>}
          {a.isActive && a.mustChangePassword && (
            <span className="px-2 py-0.5 rounded text-[11px] font-tech bg-white/10 text-neutral-300">Waiting for first login</span>
          )}
        </div>
        <p className="text-xs text-neutral-400 break-all">{a.email} · {a.phone}</p>
        {a.role === 'staff' ? (
          <ul aria-label="Permissions" className="flex flex-wrap gap-1.5 pt-1">
            {a.grantedPermissions.length === 0 && <li className="text-xs text-red-300">No permissions yet: can't see anything</li>}
            {a.grantedPermissions.map((k) => (
              <li key={k} className="px-2 py-0.5 rounded bg-white/[0.06] text-[11px] text-neutral-200">{labels.get(k) ?? k}</li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-neutral-500">{info.summary}</p>
        )}
      </div>

      <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0">
        <span className="text-[11px] text-neutral-500">Last login<br /><span className="text-neutral-300">{lastSeen(a.lastLoginAt)}</span></span>
        <div className="flex gap-1.5">
          <button className={btn} disabled={s.saving} onClick={() => s.setEditor({ mode: 'edit', account: a })} aria-label={`Edit ${a.name}`} title="Edit">
            <Pencil aria-hidden="true" className="w-4 h-4" />
          </button>
          <button className={btn} disabled={s.saving || !a.isActive} onClick={() => s.setPasswordTarget(a)} aria-label={`Reset password for ${a.name}`} title="Reset password">
            <KeyRound aria-hidden="true" className="w-4 h-4" />
          </button>
          {!isMe && (
            <button
              className={btn}
              disabled={s.saving}
              onClick={() => s.setActive(a, !a.isActive)}
              aria-label={a.isActive ? `Deactivate ${a.name}` : `Reactivate ${a.name}`}
              title={a.isActive ? 'Deactivate' : 'Reactivate'}
            >
              {a.isActive ? <UserX aria-hidden="true" className="w-4 h-4 text-red-300" /> : <UserCheck aria-hidden="true" className="w-4 h-4 text-emerald-300" />}
            </button>
          )}
        </div>
      </div>
    </li>
  );
};

/** Owner-only: everyone who can sign in to the workshop side, and what each of them may do. */
export const AdminStaffTab = () => {
  const s = useStaffManagement();

  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-5">
      <h2 className="sr-only">Staff and access</h2>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-neutral-400 max-w-2xl">
          Give each person their own login. Office staff only see the areas you tick; technicians only see jobs assigned to them.
          New accounts get a temporary password and must choose their own on first login.
        </p>
        <button
          onClick={() => s.setEditor({ mode: 'create' })}
          className="shrink-0 px-4 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white text-sm font-semibold flex items-center gap-2"
        >
          <UserPlus aria-hidden="true" className="w-4 h-4" /> Add staff
        </button>
      </div>

      {s.issuedPassword && <AdminIssuedPasswordNotice s={s} />}

      {s.loading ? (
        <p className="text-sm text-neutral-500" role="status">Loading staff...</p>
      ) : (
        <ul className="space-y-3">
          {s.accounts.map((a) => <StaffRow key={a.id} a={a} s={s} />)}
        </ul>
      )}

      {s.inactiveCount > 0 && (
        <label htmlFor="staff-show-inactive" className="flex items-center gap-2 text-xs text-neutral-400">
          <input id="staff-show-inactive" type="checkbox" checked={s.showInactive} onChange={(e) => s.setShowInactive(e.target.checked)} className="accent-[#ff5500]" />
          Show {s.inactiveCount} deactivated account{s.inactiveCount === 1 ? '' : 's'}
        </label>
      )}

      {s.editor && <AdminStaffEditorModal s={s} />}
      {s.passwordTarget && <AdminStaffPasswordModal s={s} />}
    </div>
  );
};
