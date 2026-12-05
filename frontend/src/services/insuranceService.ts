import { InsuranceClaim, InsuranceReceivable } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

export interface InsuranceClaimInput {
  mode: 'cashless' | 'reimbursement';
  insurerName: string;
  policyNumber: string;
  claimNumber: string;
  surveyorName?: string;
  approvedAmount?: number | null;
  notes?: string;
}

/** Part 4: insurance claims and what insurers still owe. */
export class InsuranceService {
  static async save(bookingId: string, data: InsuranceClaimInput): Promise<InsuranceClaim> {
    const res = await Api.put<InsuranceClaim>(`/api/bookings/${bookingId}/insurance-claim`, { ...data, approvedAmount: data.approvedAmount ?? undefined });
    await DataStore.refresh();
    return res;
  }

  static async remove(bookingId: string): Promise<void> {
    await Api.delete(`/api/bookings/${bookingId}/insurance-claim`);
    await DataStore.refresh();
  }

  static receivables(status?: string): Promise<InsuranceReceivable[]> {
    return Api.get<InsuranceReceivable[]>('/api/insurance-claims', status ? { status } : undefined);
  }

  /** Money received from the insurer. The same requestId is recorded once. */
  static async pay(claimId: string, amount: number, reference: string | undefined, requestId: string): Promise<InsuranceClaim> {
    const res = await Api.post<InsuranceClaim>(`/api/insurance-claims/${claimId}/payments`, { amount, reference, requestId });
    await DataStore.refresh();
    return res;
  }

  /** Owner: the insurer paid less than its share and won't pay more. */
  static async closeShort(claimId: string, action: 'customer_pays' | 'waive', reason: string): Promise<InsuranceClaim> {
    const res = await Api.post<InsuranceClaim>(`/api/insurance-claims/${claimId}/close-short`, { action, reason });
    await DataStore.refresh();
    return res;
  }
}
