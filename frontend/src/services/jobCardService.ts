import { Invoice, JobCard, JobStatus, QualityCheckAudit } from '../types';
import { Api, saveFile } from './apiClient';
import { DataStore } from './dataStore';

type QCStatus = 'PASS' | 'FAIL' | 'NOT_CHECKED';

/**
 * Job cards. The workflow rules (state transitions, stock reservation, invoice generation, bay and
 * technician bookkeeping) are enforced by the backend; this class just calls it and refreshes the cache.
 * Mutations throw ApiError on failure (use reportError() in the UI).
 */
export class JobCardService {
  public static getAllJobCards(): JobCard[] {
    return DataStore.jobCards;
  }

  public static getJobCardById(id: string): JobCard | null {
    return DataStore.jobCards.find((j) => j.id === id || j.jobCardNumber === id || j.bookingId === id) || null;
  }

  public static getJobCardsByTechnician(technicianId: string): JobCard[] {
    return DataStore.jobCards.filter((j) => j.assignedTechnicianId === technicianId);
  }

  public static getJobCardsByCustomer(customerEmail: string): JobCard[] {
    return DataStore.jobCards.filter((j) => j.customerEmail.toLowerCase() === customerEmail.toLowerCase());
  }

  private static async call<T extends JobCard | { jobCard: JobCard }>(path: string, body?: Record<string, unknown>): Promise<T> {
    const res = await Api.post<T>(`/api/job-cards/${path}`, body ?? {});
    await DataStore.refresh();
    return res;
  }

  /** Admin check-in: creates the job card for a booking. */
  public static async createJobCardFromBooking(
    bookingId: string,
    technicianId?: string,
    bayNumber?: string
  ): Promise<JobCard> {
    const res = await Api.post<{ jobCard: JobCard }>(`/api/bookings/${bookingId}/check-in`, { technicianId, bayNumber });
    await DataStore.refresh();
    return res.jobCard;
  }

  public static updateJobStatus(jobCardId: string, status: JobStatus, note?: string): Promise<JobCard> {
    return this.call<JobCard>(`${jobCardId}/status`, { status, note });
  }

  public static updateJobCardStatus(jobCardId: string, status: JobStatus, note?: string): Promise<JobCard> {
    return this.updateJobStatus(jobCardId, status, note);
  }

  /** Technician finished the work: job becomes READY_FOR_DELIVERY and the invoice is generated. */
  public static async completeJob(jobCardId: string, notes?: string): Promise<{ success: boolean; jobCard: JobCard }> {
    const jobCard = await this.call<JobCard>(`${jobCardId}/complete`, { notes });
    return { success: true, jobCard };
  }

  /** Reserves stock server-side; throws when there is not enough free stock. */
  public static async addPartToJob(
    jobCardId: string,
    part: { inventoryPartId: string; quantity: number; unitPrice?: number }
  ): Promise<{ success: boolean; jobCard: JobCard; message: string }> {
    const jobCard = await this.call<JobCard>(`${jobCardId}/parts`, part);
    return { success: true, jobCard, message: 'Part reserved from warehouse stock' };
  }

  public static async removePartFromJob(jobCardId: string, partItemId: string): Promise<JobCard> {
    const res = await Api.delete<JobCard>(`/api/job-cards/${jobCardId}/parts/${partItemId}`);
    await DataStore.refresh();
    return res;
  }

  public static addLabourToJob(
    jobCardId: string,
    labour: { description: string; hours: number; ratePerHour: number }
  ): Promise<JobCard> {
    return this.call<JobCard>(`${jobCardId}/labour`, labour);
  }

  public static requestAdditionalWork(
    jobCardId: string,
    item: { description: string; partsCost: number; labourCost: number }
  ): Promise<JobCard> {
    return this.call<JobCard>(`${jobCardId}/additional-work`, item);
  }

  public static respondToAdditionalWork(
    jobCardId: string,
    additionalWorkId: string,
    decision: 'approved' | 'rejected'
  ): Promise<JobCard> {
    return this.call<JobCard>(`${jobCardId}/additional-work/${additionalWorkId}/respond`, { decision });
  }

  public static addTechnicianDiagnosis(jobCardId: string, diagnosis: string, notes?: string): Promise<JobCard> {
    return this.call<JobCard>(`${jobCardId}/diagnosis`, { diagnosis, notes });
  }

  public static addPhoto(jobCardId: string, url: string): Promise<JobCard> {
    return this.call<JobCard>(`${jobCardId}/photos`, { url });
  }

  public static submitQualityCheck(
    jobCardId: string,
    qc: { inspectorName: string; items: Record<string, QCStatus>; notes?: string }
  ): Promise<{ passed: boolean; jobCard: JobCard; invoice?: Invoice }> {
    return this.call(`${jobCardId}/quality-check`, qc);
  }

  public static async getQualityChecks(jobCardId: string): Promise<QualityCheckAudit[]> {
    return Api.get<QualityCheckAudit[]>(`/api/job-cards/${jobCardId}/quality-checks`);
  }

  /**
   * Dispatch (doorstep) or hand over the vehicle. Handing over records `payment` (money received now) and fails with
   * ApiError code 'DUE_NEEDS_APPROVAL' while money is owed without credit. `approveDue` works for the owner only.
   */
  public static async deliverVehicle(
    jobCardId: string,
    deliveryType: 'workshop_pickup' | 'doorstep_delivery',
    opts: { driverName?: string; payment?: { method: string; amount: number; transactionId?: string }; approveDue?: { reason: string; promiseDate: string } } = {}
  ): Promise<{ message: string; jobCard: JobCard }> {
    return this.call(`${jobCardId}/deliver`, { deliveryType, ...opts });
  }

  public static async cancelJob(jobCardId: string, reason?: string): Promise<JobCard> {
    return this.call<JobCard>(`${jobCardId}/cancel`, { reason });
  }

  /** The customer's vehicle receipt as a PDF. */
  public static receiptPdf(jobCardId: string, jobCardNumber: string): Promise<File> {
    return Api.pdf(`/api/job-cards/${jobCardId}/pdf`, `${jobCardNumber}.pdf`);
  }

  public static async downloadReceipt(jobCardId: string, jobCardNumber: string): Promise<void> {
    saveFile(await this.receiptPdf(jobCardId, jobCardNumber));
  }

  /** The public link to the receipt PDF (opens without logging in). */
  public static async receiptLink(jobCardId: string): Promise<string> {
    const { token } = await Api.post<{ token: string }>(`/api/job-cards/${jobCardId}/share-link`);
    return `${Api.baseUrl}/api/job-card-receipts/${token}`;
  }

  /** jobcards.manage: a fresh link; the old one stops working. */
  public static async renewReceiptLink(jobCardId: string): Promise<string> {
    const { token } = await Api.post<{ token: string }>(`/api/job-cards/${jobCardId}/share-link/renew`);
    return `${Api.baseUrl}/api/job-card-receipts/${token}`;
  }
}
