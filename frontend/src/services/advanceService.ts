import { AdvanceRequirement, AdvanceRules } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

/** Part 3: advance before work starts. */
export class AdvanceService {
  static rules(): Promise<AdvanceRules> {
    return Api.get<AdvanceRules>('/api/advance-rules');
  }

  /** pricing.manage */
  static saveRules(rules: AdvanceRules): Promise<AdvanceRules> {
    return Api.put<AdvanceRules>('/api/advance-rules', rules);
  }

  /** Owner (credit.approve): let work start without the advance. */
  static async override(bookingId: string, reason: string): Promise<AdvanceRequirement> {
    const res = await Api.post<AdvanceRequirement>(`/api/bookings/${bookingId}/advance-override`, { reason });
    await DataStore.refresh();
    return res;
  }

  static async requirement(bookingId: string): Promise<AdvanceRequirement | undefined> {
    return (await Api.get<{ advanceRequirement?: AdvanceRequirement }>(`/api/bookings/${bookingId}`)).advanceRequirement;
  }
}

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
