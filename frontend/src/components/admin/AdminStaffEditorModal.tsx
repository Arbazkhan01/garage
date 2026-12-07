import React, { useState } from 'react';
import { RefreshCw, UserCog } from 'lucide-react';
import { Permission } from '../../types';
import { StaffRole, StaffService } from '../../services/staffService';
import { type StaffModel } from './useStaffManagement';
import { ROLE_INFO } from './staffRoles';

const input = 'w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-[#ff5500]/60 disabled:opacity-50';
const labelCls = 'block text-xs font-tech text-neutral-400 mb-1';

/** Same as IMPLIES in backend/app/permissions.py: the edit right includes the view right. */
const IMPLIED_BY: Partial<Record<Permission, Permission>> = { 'inventory.view': 'inventory.manage', 'invoices.view': 'invoices.manage' };

/** Create a staff account, or edit name/phone/role/permissions of an existing one. */
export const AdminStaffEditorModal = ({ s }: { s: StaffModel }) => {
  const editing = s.editor?.mode === 'edit' ? s.editor.account : null;
  const isMe = editing?.id === s.me?.id;

  const [name, setName] = useState(editing?.name ?? '');
  const [email, setEmail] = useState(editing?.email ?? '');
  const [phone, setPhone] = useState(editing?.phone ?? '');
  const [role, setRole] = useState<StaffRole>((editing?.role as StaffRole) ?? 'staff');
  const [perms, setPerms] = useState<Set<Permission>>(new Set(editing?.grantedPermissions ?? []));
  const [password, setPassword] = useState(() => StaffService.generatePassword());
  const [specialization, setSpecialization] = useState('');
  const [experience, setExperience] = useState('');

  if (!s.editor) return null;

  const toggle = (key: Permission) =>
    setPerms((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const permissions = role === 'staff' ? [...perms] : [];
    if (editing) {
      s.updateAccount(editing, { name, phone, role, permissions });
    } else {
      s.createAccount({ name, email, phone, role, permissions, password, specialization: specialization || undefined, experienceYears: experience === '' ? undefined : Math.min(60, Math.max(0, Math.round(Number(experience)))) });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={s.editorRef} role="dialog" aria-modal="true" aria-labelledby="staff-editor-title" tabIndex={-1}
        className="bg-[#141416] border border-white/15 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <UserCog aria-hidden="true" className="w-5 h-5 text-[#ff5500]" />
            <h3 id="staff-editor-title" className="font-bold text-lg text-white">{editing ? `Edit ${editing.name}` : 'Add staff account'}</h3>
          </div>
          <button aria-label="Close" onClick={() => s.setEditor(null)} className="text-neutral-400 hover:text-white">✕</button>
        </div>

        <form onSubmit={submit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="staff-name" className={labelCls}>Full name</label>
              <input id="staff-name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} className={input} />
            </div>
            <div>
              <label htmlFor="staff-phone" className={labelCls}>Phone</label>
              <input id="staff-phone" required minLength={7} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98XXX XXXXX" className={input} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="staff-email" className={labelCls}>Email (used to log in)</label>
              <input id="staff-email" type="email" required disabled={!!editing} value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
            </div>
          </div>

          <fieldset disabled={isMe} className="space-y-2">
            <legend className={labelCls}>Role{isMe && ' (you can’t change your own role)'}</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(ROLE_INFO) as StaffRole[]).map((r) => (
                <label key={r} htmlFor={`staff-role-${r}`}
                  className={`p-3 rounded-lg border cursor-pointer text-xs space-y-1 ${role === r ? 'border-[#ff5500]/70 bg-[#ff5500]/10' : 'border-white/10 bg-black/30'}`}>
                  <span className="flex items-center gap-2 text-white font-semibold text-sm">
                    <input id={`staff-role-${r}`} type="radio" name="staff-role" checked={role === r} onChange={() => setRole(r)} className="accent-[#ff5500]" />
                    {ROLE_INFO[r].label}
                  </span>
                  <span className="block text-neutral-400">{r === 'staff' ? 'Only the areas ticked below' : ROLE_INFO[r].summary}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {role === 'staff' && (
            <fieldset className="space-y-3">
              <legend className={labelCls}>What can they do?</legend>
              <div className="flex flex-wrap gap-2" aria-label="Presets">
                {s.catalogue.presets.map((p) => (
                  <button key={p.id} type="button" title={p.description} onClick={() => setPerms(new Set(p.permissions))}
                    className="px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/10 text-xs text-white">
                    {p.label}
                  </button>
                ))}
                <button type="button" onClick={() => setPerms(new Set())} className="px-3 py-1.5 rounded-full text-xs text-neutral-400 hover:text-white">
                  Clear
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {s.catalogue.permissions.map((p) => {
                  const parent = IMPLIED_BY[p.key];
                  const included = !!parent && perms.has(parent);
                  return (
                    <label key={p.key} htmlFor={`perm-${p.key}`} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-black/30 border border-white/[0.06] cursor-pointer">
                      <input id={`perm-${p.key}`} type="checkbox" checked={included || perms.has(p.key)} disabled={included}
                        onChange={() => toggle(p.key)} className="mt-0.5 accent-[#ff5500]" />
                      <span className="text-xs">
                        <span className="block text-white font-semibold">{p.label}{included && <span className="text-neutral-500 font-normal"> (included)</span>}</span>
                        <span className="text-neutral-400">{p.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {!editing && role === 'technician' && (
            <div>
              <label htmlFor="staff-specialization" className={labelCls}>Specialization (optional)</label>
              <input id="staff-specialization" value={specialization} onChange={(e) => setSpecialization(e.target.value)} placeholder="e.g. Engine & diagnostics" className={input} />
              <label htmlFor="staff-experience" className={`${labelCls} mt-3`}>Experience in years (optional)</label>
              <input id="staff-experience" type="number" min={0} max={60} step={1} value={experience} onChange={(e) => setExperience(e.target.value)} className={input} />
            </div>
          )}

          {!editing && (
            <div>
              <label htmlFor="staff-temp-password" className={labelCls}>Temporary password (they must change it on first login)</label>
              <div className="flex gap-2">
                <input id="staff-temp-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} font-mono`} />
                <button type="button" onClick={() => setPassword(StaffService.generatePassword())} aria-label="Generate a new password"
                  className="px-3 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white"><RefreshCw aria-hidden="true" className="w-4 h-4" /></button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
            <button type="button" onClick={() => s.setEditor(null)} className="px-4 py-2 rounded-xl bg-white/5 text-neutral-300 text-sm">Cancel</button>
            <button type="submit" disabled={s.saving} className="px-5 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] disabled:opacity-60 text-white text-sm font-semibold">
              {s.saving ? 'Saving...' : editing ? 'Save changes' : 'Create account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
