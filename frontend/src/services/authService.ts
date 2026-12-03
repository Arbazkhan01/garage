import { UserProfile, UserRole } from '../types';
import { Api, ApiError, errorMessage } from './apiClient';
import { DataStore } from './dataStore';

const USER_CACHE_KEY = 'torqx_current_user';

type AuthResult = { success: boolean; user?: UserProfile; error?: string };

// Demo accounts seeded by the backend (python -m scripts.seed). Only used by the dev role switcher.
const DEMO_LOGINS: Partial<Record<UserRole, string>> = {
  customer: 'vikram@torqx.com',
  admin: 'admin@torqx.com',
  technician: 'rahul@torqx.com',
  driver: 'ramesh@torqx.com',
  staff: 'priya@torqx.com' // manager preset; neha@ (front desk) and amit@ (accountant) also exist
};
const DEMO_PASSWORD = 'password123';

/**
 * Authentication against the backend (JWT bearer token).
 * The profile is cached in memory (and localStorage for a flash-free reload) while the token
 * in localStorage is the real credential; `initialize()` re-validates it on every page load.
 */
export class AuthService {
  private static listeners: ((user: UserProfile | null) => void)[] = [];
  private static user: UserProfile | null = null;

  public static subscribe(callback: (user: UserProfile | null) => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  private static notify(user: UserProfile | null): void {
    this.listeners.forEach((cb) => cb(user));
  }

  /** Call once at startup, before rendering routes. */
  public static async initialize(): Promise<void> {
    Api.onUnauthorized(() => this.clearSession());
    if (!Api.getToken()) {
      this.clearSession();
      return;
    }
    try {
      const profile = await Api.get<UserProfile>('/api/auth/me');
      await this.applySession(profile);
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) console.warn(err.message);
      this.clearSession();
    }
  }

  private static async applySession(profile: UserProfile): Promise<void> {
    this.user = profile;
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(profile));
    DataStore.setUser(profile);
    await DataStore.refresh();
    this.notify(profile);
  }

  private static clearSession(): void {
    Api.setToken(null);
    localStorage.removeItem(USER_CACHE_KEY);
    const hadUser = this.user !== null;
    this.user = null;
    DataStore.clear();
    if (hadUser) this.notify(null);
  }

  /** The signed-in user, or null when logged out. */
  public static getCurrentUser(): UserProfile | null {
    return this.user;
  }

  public static isAuthenticated(): boolean {
    return this.user !== null && Api.getToken() !== null;
  }

  public static getUserRole(): UserRole | null {
    return this.user ? this.user.role : null;
  }

  private static async signIn(path: string, body: Record<string, unknown>): Promise<AuthResult> {
    try {
      const res = await Api.post<{ accessToken: string; user: UserProfile }>(path, body);
      Api.setToken(res.accessToken);
      await this.applySession(res.user);
      return { success: true, user: res.user };
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  }

  public static authenticate(identifier: string, password: string): Promise<AuthResult> {
    return this.signIn('/api/auth/login', { identifier: identifier.trim(), password });
  }

  public static register(params: {
    name: string;
    email: string;
    phone: string;
    password: string;
    address?: string;
  }): Promise<AuthResult> {
    return this.signIn('/api/auth/register', params);
  }

  /**
   * Password reset. There is no email/SMS provider yet, so this only works while the backend runs with DEBUG=true
   * (it returns the reset token). Returns false when the account doesn't exist or no token was issued.
   */
  public static async resetPassword(identifier: string, newPassword: string): Promise<boolean> {
    try {
      const res = await Api.post<{ resetToken?: string }>('/api/auth/forgot-password', { identifier });
      if (!res.resetToken) return false;
      await Api.post('/api/auth/reset-password', { token: res.resetToken, newPassword });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Replace the password (also the first-login step for accounts the owner created). The server signs out
   * every other session and returns a fresh token for this one.
   */
  public static async changePassword(currentPassword: string, newPassword: string): Promise<AuthResult> {
    try {
      const res = await Api.post<{ accessToken: string; user: UserProfile }>('/api/auth/change-password', {
        currentPassword,
        newPassword
      });
      Api.setToken(res.accessToken);
      await this.applySession(res.user);
      return { success: true, user: res.user };
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  }

  public static logout(): void {
    this.clearSession();
  }

  // Development/Test helper only (rendered only when import.meta.env.DEV): signs in as a seeded demo account.
  public static async devSwitchUser(role: UserRole): Promise<UserProfile | null> {
    const email = DEMO_LOGINS[role];
    if (!email) return null;
    const res = await this.authenticate(email, DEMO_PASSWORD);
    return res.user ?? null;
  }

  public static switchRole(role: UserRole): Promise<UserProfile | null> {
    return this.devSwitchUser(role);
  }
}
