import { DueApproval, DueApprovalStatus, DueCustomer, HandoverStatus, Invoice } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

/** Credit: asking the owner to let a car go with money owed, the owner's decisions, and the Dues list. */
export class DueService {
  /** Counter staff: ask the owner for credit on this bill. */
  static requestForInvoice(invoiceId: string, reason: string, promiseDate: string): Promise<DueApproval> {
    return Api.post<DueApproval>(`/api/invoices/${invoiceId}/due-approval`, { reason, promiseDate });
  }

  /** One request: the owner, or the person who asked (to wait for the decision). */
  static get(id: string): Promise<DueApproval> {
    return Api.get<DueApproval>(`/api/due-approvals/${id}`);
  }

  /** Counter: the latest (not cancelled) request on a bill, or null. Lets a reopened handover dialog resume. */
  static latestForInvoice(invoiceId: string): Promise<DueApproval | null> {
    return Api.get<DueApproval | null>(`/api/invoices/${invoiceId}/due-approval`);
  }

  /** Owner (credit.approve). */
  static list(status?: DueApprovalStatus): Promise<DueApproval[]> {
    return Api.get<DueApproval[]>('/api/due-approvals', status ? { status } : undefined);
  }

  static async approve(id: string, note?: string): Promise<DueApproval> {
    const res = await Api.post<DueApproval>(`/api/due-approvals/${id}/approve`, { note: note || undefined });
    await DataStore.refresh();
    return res;
  }

  static async reject(id: string, reason: string): Promise<DueApproval> {
    const res = await Api.post<DueApproval>(`/api/due-approvals/${id}/reject`, { reason });
    await DataStore.refresh();
    return res;
  }

  /** Owner: let part of a bill's balance go (settlement). The same requestId is recorded once. */
  static async waive(invoiceId: string, amount: number, reason: string, requestId: string): Promise<Invoice> {
    const res = await Api.post<Invoice>(`/api/invoices/${invoiceId}/waive`, { amount, reason, requestId });
    await DataStore.refresh();
    return res;
  }

  static async undoWaiver(invoiceId: string, waiverId: string): Promise<Invoice> {
    const res = await Api.post<Invoice>(`/api/invoices/${invoiceId}/waivers/${waiverId}/undo`);
    await DataStore.refresh();
    return res;
  }

  /** Counter: this bill + the customer's old dues + the latest credit request, before taking any money. */
  static handoverStatus(invoiceId: string): Promise<HandoverStatus> {
    return Api.get<HandoverStatus>(`/api/invoices/${invoiceId}/handover-status`);
  }

  /** One invoice with its waiver history. */
  static invoice(invoiceId: string): Promise<Invoice> {
    return Api.get<Invoice>(`/api/invoices/${invoiceId}`);
  }

  /** Who owes what on approved credit (invoices.view). */
  static customers(): Promise<DueCustomer[]> {
    return Api.get<DueCustomer[]>('/api/dues');
  }
}

/** YYYY-MM-DD, `days` from today in local time (promise date defaults). */
export function dayFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
