import { Permission, PermissionInfo, PermissionPreset, StaffAccount } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

export type StaffRole = 'admin' | 'staff' | 'technician' | 'driver';

export interface StaffCreateInput {
  name: string;
  email: string;
  phone: string;
  role: StaffRole;
  permissions: Permission[];
  password: string;
  specialization?: string;
  experienceYears?: number;
}

export interface StaffUpdateInput {
  name?: string;
  phone?: string;
  role?: StaffRole;
  permissions?: Permission[];
  isActive?: boolean;
}

export interface PermissionCatalogue {
  permissions: PermissionInfo[];
  presets: PermissionPreset[];
}

/**
 * Owner-only staff accounts (/api/admin/staff). Not cached in DataStore: the Staff tab loads it on demand.
 * Creating or changing a technician also changes the technician roster, so those calls refresh DataStore.
 */
export class StaffService {
  public static list(): Promise<StaffAccount[]> {
    return Api.get<StaffAccount[]>('/api/admin/staff');
  }

  public static catalogue(): Promise<PermissionCatalogue> {
    return Api.get<PermissionCatalogue>('/api/admin/permissions');
  }

  public static async create(input: StaffCreateInput): Promise<StaffAccount> {
    const created = await Api.post<StaffAccount>('/api/admin/staff', input as any);
    await DataStore.refresh();
    return created;
  }

  public static async update(id: string, input: StaffUpdateInput): Promise<StaffAccount> {
    const updated = await Api.patch<StaffAccount>(`/api/admin/staff/${id}`, input as any);
    await DataStore.refresh();
    return updated;
  }

  public static resetPassword(id: string, password: string): Promise<{ message: string; user: StaffAccount }> {
    return Api.post(`/api/admin/staff/${id}/reset-password`, { password });
  }

  /** A readable temporary password, e.g. "Garage-4821-tqxm": easy to read out over the phone. */
  public static generatePassword(): string {
    const letters = 'abcdefghjkmnpqrstuvwxyz';
    const pick = (n: number) =>
      Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => letters[v % letters.length]).join('');
    const digits = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');
    return `Garage-${digits}-${pick(4)}`;
  }
}
