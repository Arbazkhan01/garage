import {
  AuditLog,
  Booking,
  Coupon,
  CustomerVehicle,
  InventoryPart,
  Invoice,
  JobCard,
  NotificationItem,
  PartRequest,
  PickupDropRequest,
  ReviewItem,
  ServiceBay,
  ServiceHistoryRecord,
  Technician,
  UserRole,
  ContactMessage
} from '../types';
import { Api } from './apiClient';

/**
 * In-memory cache of the signed-in user's data, filled from the backend.
 * Services read it synchronously (so components keep their simple render logic) and
 * every mutation awaits `DataStore.refresh()` so the next read is up to date.
 * What gets loaded depends on the role; the server enforces access either way.
 */
class Store {
  bookings: Booking[] = [];
  jobCards: JobCard[] = [];
  invoices: Invoice[] = [];
  inventory: InventoryPart[] = [];
  partRequests: PartRequest[] = [];
  technicians: Technician[] = [];
  bays: ServiceBay[] = [];
  pickupRequests: PickupDropRequest[] = [];
  auditLogs: AuditLog[] = [];
  serviceHistory: ServiceHistoryRecord[] = [];
  notifications: NotificationItem[] = [];
  vehicles: CustomerVehicle[] = [];
  coupons: Coupon[] = [];
  reviews: ReviewItem[] = [];
  contactMessages: ContactMessage[] = [];

  private role: UserRole | null = null;
  private listeners = new Set<() => void>();
  private inflight: Promise<void> | null = null;

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  setRole(role: UserRole | null) {
    this.role = role;
  }

  clear() {
    this.role = null;
    this.bookings = [];
    this.jobCards = [];
    this.invoices = [];
    this.inventory = [];
    this.partRequests = [];
    this.technicians = [];
    this.bays = [];
    this.pickupRequests = [];
    this.auditLogs = [];
    this.serviceHistory = [];
    this.notifications = [];
    this.vehicles = [];
    this.coupons = [];
    this.reviews = [];
    this.contactMessages = [];
    this.emit();
  }

  /** Reload everything the current role can see. Concurrent calls share one request. */
  refresh(): Promise<void> {
    if (!this.role || !Api.getToken()) return Promise.resolve();
    if (this.inflight) return this.inflight;
    this.inflight = this.load(this.role).finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  private async load(role: UserRole) {
    const jobs: Record<string, Promise<any>> = {
      notifications: Api.get('/api/notifications'),
      serviceHistory: Api.get('/api/service-history'),
      coupons: Api.get('/api/coupons') // admins get every coupon, everyone else only valid ones
    };
    if (role === 'customer') {
      jobs.vehicles = Api.get('/api/vehicles');
      jobs.bookings = Api.get('/api/bookings');
      jobs.jobCards = Api.get('/api/job-cards');
      jobs.invoices = Api.get('/api/invoices');
      jobs.pickupRequests = Api.get('/api/pickup-drop');
    } else if (role === 'technician') {
      jobs.bookings = Api.get('/api/bookings');
      jobs.jobCards = Api.get('/api/job-cards');
      jobs.inventory = Api.get('/api/inventory/parts');
      jobs.partRequests = Api.get('/api/inventory/part-requests');
      jobs.technicians = Api.get('/api/technicians');
      jobs.bays = Api.get('/api/bays');
    } else {
      jobs.vehicles = Api.get('/api/vehicles');
      jobs.bookings = Api.get('/api/bookings');
      jobs.jobCards = Api.get('/api/job-cards');
      jobs.invoices = Api.get('/api/invoices');
      jobs.pickupRequests = Api.get('/api/pickup-drop');
      jobs.inventory = Api.get('/api/inventory/parts');
      jobs.partRequests = Api.get('/api/inventory/part-requests');
      jobs.technicians = Api.get('/api/technicians');
      jobs.bays = Api.get('/api/bays');
      jobs.auditLogs = Api.get('/api/audit-logs', { limit: 200 });
      jobs.reviews = Api.get('/api/reviews', { include_pending: true });
      jobs.contactMessages = Api.get('/api/contact');
    }

    const keys = Object.keys(jobs);
    const results = await Promise.allSettled(keys.map((k) => jobs[k]));
    results.forEach((res, i) => {
      if (res.status === 'fulfilled') {
        (this as any)[keys[i]] = res.value;
      } else {
        console.warn(`Could not load ${keys[i]}:`, res.reason?.message ?? res.reason);
      }
    });
    this.emit();
  }
}

export const DataStore = new Store();
