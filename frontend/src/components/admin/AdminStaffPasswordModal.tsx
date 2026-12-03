import React, { useState } from 'react';
import { Copy, KeyRound, RefreshCw } from 'lucide-react';
import { StaffService } from '../../services/staffService';
import { showToast } from '../../services/apiClient';
import { type StaffModel } from './useStaffManagement';

/** Owner sets a new temporary password; the person is signed out everywhere and must pick their own at next login. */
export const AdminStaffPasswordModal = ({ s }: { s: StaffModel }) => {
  const [password, setPassword] = useState(() => StaffService.generatePassword());
  const target = s.passwordTarget;
  if (!target) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    s.resetPassword(target, password);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={s.passwordRef} role="dialog" aria-modal="true" aria-labelledby="staff-password-title" tabIndex={-1}
        className="bg-[#141416] border border-white/15 rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound aria-hidden="true" className="w-5 h-5 text-[#ff5500]" />
            <h3 id="staff-password-title" className="font-bold text-lg text-white">Reset password</h3>
          </div>
          <button aria-label="Close" onClick={() => s.setPasswordTarget(null)} className="text-neutral-400 hover:text-white">✕</button>
        </div>
        <form onSubmit={submit} className="space-y-4 text-sm">
          <p className="text-neutral-300">
            <strong className="text-white">{target.name}</strong> will be signed out on every device and must choose a new password
            the next time they log in with this one.
          </p>
          <div>
            <label htmlFor="staff-reset-password" className="block text-xs font-tech text-neutral-400 mb-1">New temporary password</label>
            <div className="flex gap-2">
              <input id="staff-reset-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-[#ff5500]/60" />
              <button type="button" onClick={() => setPassword(StaffService.generatePassword())} aria-label="Generate a new password"
                className="px-3 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white"><RefreshCw aria-hidden="true" className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
            <button type="button" onClick={() => s.setPasswordTarget(null)} className="px-4 py-2 rounded-xl bg-white/5 text-neutral-300">Cancel</button>
            <button type="submit" disabled={s.saving} className="px-5 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] disabled:opacity-60 text-white font-semibold">
              {s.saving ? 'Saving...' : 'Reset password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/** Shown once after creating an account or resetting a password, so the owner can pass the login on. */
export const AdminIssuedPasswordNotice = ({ s }: { s: StaffModel }) => {
  const issued = s.issuedPassword;
  if (!issued) return null;
  const text = `Login: ${issued.email}\nTemporary password: ${issued.password}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Login details copied');
    } catch {
      showToast('Could not copy; please note the password down');
    }
  };
  return (
    <div role="status" className="p-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
      <div className="text-sm">
        <p className="text-emerald-300 font-semibold">Share these login details with them. The password won't be shown again.</p>
        <p className="text-white font-mono mt-1 break-all">{issued.email} · {issued.password}</p>
      </div>
      <div className="flex gap-2 shrink-0">
        <button onClick={copy} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs flex items-center gap-1.5">
          <Copy aria-hidden="true" className="w-3.5 h-3.5" /> Copy
        </button>
        <button onClick={() => s.setIssuedPassword(null)} className="px-3 py-1.5 rounded-lg text-neutral-300 hover:text-white text-xs">Done</button>
      </div>
    </div>
  );
};
