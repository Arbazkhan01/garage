import { Coupon, ReviewItem, ServiceBay, Technician } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

/** Admin-only workshop & catalogue management: technicians, bays, coupons, review moderation. */
export class AdminService {
  public static getTechnicians(): Technician[] {
    return DataStore.technicians;
  }

  public static getBays(): ServiceBay[] {
    return DataStore.bays;
  }

  public static getCoupons(): Coupon[] {
    return DataStore.coupons;
  }

  public static getReviews(): ReviewItem[] {
    return DataStore.reviews;
  }

  public static async setBayStatus(bayId: string, status: ServiceBay['status']): Promise<void> {
    await Api.patch(`/api/bays/${bayId}`, { status });
    await DataStore.refresh();
  }

  /** Workshop setup (workshop.setup): add, rename/retype, retire and bring back bays. */
  public static async addBay(name: string, type: ServiceBay['type']): Promise<void> {
    await Api.post('/api/bays', { name, type });
    await DataStore.refresh();
  }

  public static async editBay(bayId: string, changes: { name?: string; type?: ServiceBay['type'] }): Promise<void> {
    await Api.put(`/api/bays/${bayId}`, changes);
    await DataStore.refresh();
  }

  public static async retireBay(bayId: string): Promise<void> {
    await Api.post(`/api/bays/${bayId}/retire`);
    await DataStore.refresh();
  }

  public static async restoreBay(bayId: string): Promise<void> {
    await Api.post(`/api/bays/${bayId}/restore`);
    await DataStore.refresh();
  }

  public static async setTechnicianStatus(id: string, status: Technician['status']): Promise<void> {
    await Api.patch(`/api/technicians/${id}`, { status });
    await DataStore.refresh();
  }

  public static async createCoupon(coupon: Coupon): Promise<void> {
    await Api.post('/api/coupons', coupon as any);
    await DataStore.refresh();
  }

  public static async setReviewApproved(id: string, approved: boolean): Promise<void> {
    await Api.patch(`/api/reviews/${id}?approved=${approved}`);
    await DataStore.refresh();
  }
}
