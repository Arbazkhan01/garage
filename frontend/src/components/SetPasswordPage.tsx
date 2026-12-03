import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Lock, AlertCircle, KeyRound, LogOut } from 'lucide-react';
import { AuthService } from '../services/authService';
import { homePath } from '../services/permissions';
import { UserProfile } from '../types';

const MIN_LENGTH = 8;

/**
 * First login for accounts the owner created (or after the owner reset the password): the user must replace
 * the temporary password before any portal opens. Also reachable as a normal "change password" screen.
 */
export const SetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<UserProfile | null>(AuthService.getCurrentUser());
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => AuthService.subscribe(setUser), []);

  if (!user) return <Navigate to="/login" replace />;
  const firstLogin = Boolean(user.mustChangePassword);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (next.length < MIN_LENGTH) return setError(`Use at least ${MIN_LENGTH} characters.`);
    if (next !== confirm) return setError('The two new passwords do not match.');
    if (next === current) return setError('Choose a password different from the temporary one.');
    setSaving(true);
    const res = await AuthService.changePassword(current, next);
    setSaving(false);
    if (!res.success || !res.user) return setError(res.error || 'Could not change the password.');
    navigate(homePath(res.user), { replace: true });
  };

  const field = (id: string, label: string, value: string, set: (v: string) => void, autoComplete: string) => (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block font-tech uppercase tracking-wider text-neutral-400 text-xs">{label}</label>
      <div className="relative">
        <Lock aria-hidden="true" className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          id={id}
          type="password"
          required
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => set(e.target.value)}
          className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-[#ff5500]"
        />
      </div>
    </div>
  );

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <KeyRound aria-hidden="true" className="w-8 h-8 text-[#ff5500] mx-auto" />
          <h1 className="text-3xl text-white">{firstLogin ? 'Set your password' : 'Change password'}</h1>
          <p className="text-sm text-neutral-400">
            {firstLogin
              ? `Hi ${user.name.split(' ')[0]}, you signed in with a temporary password. Choose your own to continue.`
              : 'You will stay signed in here; other devices will be signed out.'}
          </p>
        </div>

        <form onSubmit={submit} className="bg-[#141416] border border-white/10 rounded-2xl p-7 sm:p-10 space-y-5 text-sm">
          {error && (
            <div role="alert" className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-start gap-2.5">
              <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {field('setpw-current', firstLogin ? 'Temporary password' : 'Current password', current, setCurrent, 'current-password')}
          {field('setpw-new', `New password (min ${MIN_LENGTH} characters)`, next, setNext, 'new-password')}
          {field('setpw-confirm', 'Repeat new password', confirm, setConfirm, 'new-password')}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3.5 rounded-xl bg-[#ff5500] hover:bg-[#ff6611] disabled:opacity-60 text-white font-tech font-bold uppercase tracking-wider"
          >
            {saving ? 'Saving...' : 'Save password'}
          </button>

          <button
            type="button"
            onClick={() => {
              AuthService.logout();
              navigate('/login', { replace: true });
            }}
            className="w-full py-2 text-neutral-400 hover:text-white flex items-center justify-center gap-2"
          >
            <LogOut aria-hidden="true" className="w-4 h-4" /> Sign out
          </button>
        </form>
      </div>
    </div>
  );
};
