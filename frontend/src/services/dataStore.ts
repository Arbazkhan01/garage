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
  UserProfile,
  ContactMessage,
  TeamDriver
} from '../types';
import { Api } from './apiClient';
import { can, VIEW_BOOKINGS, VIEW_JOB_CARDS, VIEW_PARTS, VIEW_PICKUPS, VIEW_WORKSHOP } from './permissions';

/**
 * In-memory cache of the signed-in user's data, filled from the backend.
 * Services read it synchronously (so components keep their simple render logic) and
 * every mutation awaits `DataStore.refresh()` so the next read is up to date.
 * What gets loaded depends on the role and, for office staff, their permissions; the server enforces access either way.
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
  drivers: TeamDriver[] = [];

  private user: UserProfile | null = null;
  private listeners = new Set<() => void>();
  private inflight: Promise<void> | null = null;

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  setUser(user: UserProfile | null) {
    this.user = user;
  }

  clear() {
    this.user = null;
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
    this.drivers = [];
    this.emit();
  }

  /** Reload everything the current role can see. Concurrent calls share one request. */
  refresh(): Promise<void> {
    if (!this.user || this.user.mustChangePassword || !Api.getToken()) return Promise.resolve();
    if (this.inflight) return this.inflight;
    this.inflight = this.load(this.user).finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  private async load(user: UserProfile) {
    if (user.role === 'driver') {
      // Drivers only use their trip list (driverService, loaded by the portal) and notifications.
      this.notifications = await Api.get('/api/notifications').catch(() => this.notifications);
      this.emit();
      return;
    }
    const jobs: Record<string, Promise<any>> = {
      notifications: Api.get('/api/notifications'),
      serviceHistory: Api.get('/api/service-history'),
      coupons: Api.get('/api/coupons') // coupons.manage gets every coupon, everyone else only valid ones
    };
    if (user.role === 'customer') {
      jobs.vehicles = Api.get('/api/vehicles');
      jobs.bookings = Api.get('/api/bookings');
      jobs.jobCards = Api.get('/api/job-cards');
      jobs.invoices = Api.get('/api/invoices');
      jobs.pickupRequests = Api.get('/api/pickup-drop');
    } else if (user.role === 'technician') {
      jobs.bookings = Api.get('/api/bookings');
      jobs.jobCards = Api.get('/api/job-cards');
      jobs.inventory = Api.get('/api/inventory/parts');
      jobs.partRequests = Api.get('/api/inventory/part-requests');
      jobs.technicians = Api.get('/api/technicians');
      jobs.bays = Api.get('/api/bays');
    } else {
      // Owner and office staff: only what their permissions open up (the owner passes every check).
      const add = (key: string, allowed: boolean, load: () => Promise<any>) => {
        if (allowed) jobs[key] = load();
      };
      add('vehicles', can(user, 'bookings.manage'), () => Api.get('/api/vehicles'));
      add('bookings', can(user, ...VIEW_BOOKINGS), () => Api.get('/api/bookings'));
      add('jobCards', can(user, ...VIEW_JOB_CARDS), () => Api.get('/api/job-cards'));
      add('invoices', can(user, 'invoices.view'), () => Api.get('/api/invoices'));
      add('pickupRequests', can(user, ...VIEW_PICKUPS), () => Api.get('/api/pickup-drop'));
      add('drivers', can(user, 'pickup.manage'), () => Api.get('/api/drivers'));
      add('inventory', can(user, ...VIEW_PARTS), () => Api.get('/api/inventory/parts'));
      add('partRequests', can(user, ...VIEW_PARTS), () => Api.get('/api/inventory/part-requests'));
      add('technicians', can(user, ...VIEW_WORKSHOP), () => Api.get('/api/technicians'));
      add('bays', can(user, ...VIEW_WORKSHOP), () => Api.get('/api/bays'));
      add('auditLogs', can(user, 'audit.view'), () => Api.get('/api/audit-logs', { limit: 200 }));
      add('reviews', can(user, 'reviews.manage'), () => Api.get('/api/reviews', { include_pending: true }));
      add('contactMessages', can(user, 'enquiries.manage'), () => Api.get('/api/contact'));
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
