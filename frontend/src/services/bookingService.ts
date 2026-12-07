import { Booking, InspectionReport, Invoice, Quotation, ServiceStatus, Technician, JobCard } from '../types';
import { Api, saveFile } from './apiClient';
import { DataStore } from './dataStore';

export interface TrackingData {
  booking: Booking;
  inspection?: InspectionReport;
  quotation?: Quotation;
  technician?: Technician;
  invoice?: Invoice;
  allowedTransitions: string[];
  /** True when the viewer is not the owner or staff: only progress is returned, personal details are hidden. */
  restricted?: boolean;
}

export type CreateBookingParams = {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleVariant?: string;
  vehicleRegNumber?: string;
  fuelType?: any;
  serviceId: string;
  addonIds?: string[];
  serviceDate: string;
  serviceTime: string;
  pickupDrop?: 'garage_drop' | 'pickup_only' | 'pickup_and_drop';
  pickupAddress?: string;
  additionalNotes?: string;
  couponCode?: string;
  /** Ignored: the server links the booking to the signed-in customer. */
  userId?: string;
};

/**
 * Bookings. Reads come from the DataStore cache (the signed-in user's bookings);
 * writes go to the API and refresh the cache before resolving.
 */
export class BookingService {
  public static getAllBookings(): Booking[] {
    return DataStore.bookings;
  }

  public static getUserBookings(userId: string): Booking[] {
    return DataStore.bookings.filter((b) => b.userId === userId);
  }

  public static getBookingById(id: string): Booking | undefined {
    return DataStore.bookings.find((b) => b.id.toLowerCase() === id.toLowerCase());
  }

  /** Public live-tracker payload (works for guests; invoice only for the owner / staff). */
  public static fetchTracking(bookingId: string): Promise<TrackingData> {
    return Api.get<TrackingData>(`/api/bookings/${encodeURIComponent(bookingId)}/tracking`);
  }

  /** Free bays per time slot for a date. */
  public static getSlotAvailabilityForDate(
    date: string,
    timeSlots: string[]
  ): Promise<Record<string, { availableCount: number; isFull: boolean }>> {
    return Api.get('/api/bookings/availability', { date, slots: timeSlots.join(',') });
  }

  /** Price is computed server-side; guests may book. */
  public static async createBooking(params: CreateBookingParams): Promise<Booking> {
    const { userId: _ignored, ...body } = params;
    const booking = await Api.post<Booking>('/api/bookings', body);
    await DataStore.refresh();
    return booking;
  }

  /** Admin: vehicle check-in. Creates the job card, occupies the bay, assigns the technician. */
  public static async markVehicleReceived(
    bookingId: string,
    options?: { technicianId?: string; bayNumber?: string }
  ): Promise<{ booking: Booking; jobCard: JobCard }> {
    const res = await Api.post<{ booking: Booking; jobCard: JobCard }>(`/api/bookings/${bookingId}/check-in`, {
      technicianId: options?.technicianId,
      bayNumber: options?.bayNumber
    });
    await DataStore.refresh();
    return res;
  }

  public static async updateBookingStatus(id: string, status: ServiceStatus, estimatedCompletion?: string): Promise<Booking> {
    const booking = await Api.patch<Booking>(`/api/bookings/${id}/status`, { status, estimatedCompletion });
    await DataStore.refresh();
    return booking;
  }

  /** Money taken at the counter before the bill is made; it is applied to the invoice automatically. */
  public static async recordAdvance(bookingId: string, method: string, amount: number, transactionId?: string): Promise<void> {
    await Api.post(`/api/bookings/${bookingId}/advance`, { method, amount, transactionId: transactionId || undefined });
    await DataStore.refresh();
  }

  public static async assignTechnician(bookingId: string, technicianId: string): Promise<void> {
    await Api.post(`/api/bookings/${bookingId}/assign`, { technicianId });
    await DataStore.refresh();
  }

  public static async assignBay(bookingId: string, bayNumber: string): Promise<void> {
    await Api.post(`/api/bookings/${bookingId}/assign`, { bayNumber });
    await DataStore.refresh();
  }

  public static async cancelBooking(bookingId: string, reason?: string): Promise<Booking> {
    const booking = await Api.post<Booking>(`/api/bookings/${bookingId}/cancel`, { reason });
    await DataStore.refresh();
    return booking;
  }

  public static async saveInspectionReport(report: InspectionReport): Promise<InspectionReport> {
    const saved = await Api.put<InspectionReport>(`/api/bookings/${report.bookingId}/inspection`, report as any);
    await DataStore.refresh();
    return saved;
  }

  /** Customer (or admin on their behalf) responds to the quotation; approval moves the job to WORK_IN_PROGRESS. */
  public static async updateQuotationStatus(
    bookingId: string,
    status: 'approved' | 'rejected' | 'changes_requested',
    customerNotes?: string
  ): Promise<Quotation> {
    const quote = await Api.post<Quotation>(`/api/bookings/${bookingId}/quotation/respond`, { status, customerNotes });
    await DataStore.refresh();
    return quote;
  }

  public static quotationPdf(bookingId: string, quotationNumber: string): Promise<File> {
    return Api.pdf(`/api/bookings/${bookingId}/quotation/pdf`, `${quotationNumber}.pdf`);
  }

  public static async downloadQuotation(bookingId: string, quotationNumber: string): Promise<void> {
    saveFile(await this.quotationPdf(bookingId, quotationNumber));
  }

  /** The public link to the quotation PDF (opens without logging in). */
  public static async quotationLink(bookingId: string): Promise<string> {
    const { token } = await Api.post<{ token: string }>(`/api/bookings/${bookingId}/quotation/share-link`);
    return `${Api.baseUrl}/api/quotations/${token}`;
  }

  /** bookings.manage: a fresh link; the old one stops working. */
  public static async renewQuotationLink(bookingId: string): Promise<string> {
    const { token } = await Api.post<{ token: string }>(`/api/bookings/${bookingId}/quotation/share-link/renew`);
    return `${Api.baseUrl}/api/quotations/${token}`;
  }
}
