import type { Permission, UserProfile } from '../types';

/**
 * Client-side mirror of backend/app/permissions.py, used only to decide what to show.
 * The server enforces every rule on its own; hiding a button here is a convenience, not security.
 */

/** True when the user holds at least one of the keys (owners hold all of them). */
export function can(user: UserProfile | null | undefined, ...keys: Permission[]): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return keys.some((k) => user.permissions?.includes(k));
}

export const isOwner = (user: UserProfile | null | undefined) => user?.role === 'admin';
export const isBackOffice = (user: UserProfile | null | undefined) => user?.role === 'admin' || user?.role === 'staff';

// Which permissions let a staff member see an area (same lists as VIEW_* in the backend).
export const VIEW_BOOKINGS: Permission[] = ['bookings.manage', 'jobcards.manage', 'pickup.manage', 'invoices.view'];
export const VIEW_JOB_CARDS: Permission[] = ['jobcards.manage', 'bookings.manage'];
export const VIEW_PARTS: Permission[] = ['inventory.view', 'jobcards.manage'];
export const VIEW_PICKUPS: Permission[] = ['pickup.manage', 'bookings.manage'];
export const VIEW_SERVICE_HISTORY: Permission[] = ['reports.view', 'bookings.manage'];
export const VIEW_WORKSHOP: Permission[] = ['bookings.manage', 'jobcards.manage', 'workshop.manage', 'reports.view'];

/** Where a signed-in user belongs. */
export function homePath(user: UserProfile): string {
  if (user.mustChangePassword) return '/set-password';
  if (isBackOffice(user)) return '/admin';
  if (user.role === 'technician') return '/technician';
  if (user.role === 'driver') return '/driver';
  return '/dashboard';
}
