import { useCallback, useEffect, useState } from 'react';
import { StaffAccount } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { AuthService } from '../../services/authService';
import { PermissionCatalogue, StaffCreateInput, StaffService, StaffUpdateInput } from '../../services/staffService';
import { useDialogA11y } from '../a11y';

export type StaffEditor = { mode: 'create' } | { mode: 'edit'; account: StaffAccount };

/** State and handlers for the owner's "Staff & access" tab. Panels receive the returned model. */
export function useStaffManagement() {
  const me = AuthService.getCurrentUser();
  const [accounts, setAccounts] = useState<StaffAccount[]>([]);
  const [catalogue, setCatalogue] = useState<PermissionCatalogue>({ permissions: [], presets: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showInactive, setShowInactive] = useState(false);

  const [editor, setEditor] = useState<StaffEditor | null>(null);
  const editorRef = useDialogA11y<HTMLDivElement>(editor !== null, () => setEditor(null));

  const [passwordTarget, setPasswordTarget] = useState<StaffAccount | null>(null);
  const passwordRef = useDialogA11y<HTMLDivElement>(passwordTarget !== null, () => setPasswordTarget(null));
  /** The temporary password just set, shown once so the owner can pass it on. */
  const [issuedPassword, setIssuedPassword] = useState<{ email: string; password: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, cat] = await Promise.all([StaffService.list(), StaffService.catalogue()]);
      setAccounts(list);
      setCatalogue(cat);
    } catch (err) {
      reportError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (work: () => Promise<unknown>, done: string) => {
    setSaving(true);
    try {
      await work();
      await load();
      showToast(done);
      return true;
    } catch (err) {
      reportError(err);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const createAccount = async (input: StaffCreateInput) => {
    const ok = await run(() => StaffService.create(input), `Account created for ${input.name}`);
    if (ok) {
      setEditor(null);
      setIssuedPassword({ email: input.email, password: input.password });
    }
  };

  const updateAccount = async (account: StaffAccount, input: StaffUpdateInput) => {
    const ok = await run(() => StaffService.update(account.id, input), `${account.name} updated`);
    if (ok) setEditor(null);
  };

  const setActive = (account: StaffAccount, isActive: boolean) => {
    if (!isActive && !window.confirm(`Deactivate ${account.name}? They are signed out at once and can't log in until reactivated.`)) return;
    run(() => StaffService.update(account.id, { isActive }), isActive ? `${account.name} reactivated` : `${account.name} deactivated`);
  };

  const resetPassword = async (account: StaffAccount, password: string) => {
    const ok = await run(() => StaffService.resetPassword(account.id, password), `Password reset for ${account.name}`);
    if (ok) {
      setPasswordTarget(null);
      setIssuedPassword({ email: account.email, password });
    }
  };

  const visible = accounts.filter((a) => showInactive || a.isActive);
  const inactiveCount = accounts.filter((a) => !a.isActive).length;

  return {
    me, accounts: visible, inactiveCount, catalogue, loading, saving, showInactive, setShowInactive,
    editor, setEditor, editorRef, passwordTarget, setPasswordTarget, passwordRef, issuedPassword, setIssuedPassword,
    createAccount, updateAccount, setActive, resetPassword,
  };
}

export type StaffModel = ReturnType<typeof useStaffManagement>;
