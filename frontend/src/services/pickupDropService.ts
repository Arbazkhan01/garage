import { PickupDropRequest, PickupDropStatus, TeamDriver } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

export class PickupDropService {
  public static getAllRequests(): PickupDropRequest[] {
    return DataStore.pickupRequests;
  }

  public static getRequestById(id: string): PickupDropRequest | null {
    return DataStore.pickupRequests.find((r) => r.id === id || r.bookingId === id) || null;
  }

  public static getRequestByBooking(bookingId: string): PickupDropRequest | null {
    return DataStore.pickupRequests.find((r) => r.bookingId === bookingId) || null;
  }

  public static async createRequest(data: {
    bookingId: string;
    pickupAddress: string;
    dropAddress: string;
    date: string;
    time: string;
    notes?: string;
  }): Promise<PickupDropRequest> {
    const req = await Api.post<PickupDropRequest>('/api/pickup-drop', data);
    await DataStore.refresh();
    return req;
  }

  /** Active driver accounts (for the assign dropdown). */
  public static getTeamDrivers(): TeamDriver[] {
    return DataStore.drivers;
  }

  /** Assign a driver from the team (`driverUserId`), or an outside driver by name and phone. */
  public static async assignDriver(
    requestId: string,
    driver: { driverUserId: string } | { driverName: string; driverPhone: string }
  ): Promise<PickupDropRequest> {
    const req = await Api.post<PickupDropRequest>(`/api/pickup-drop/${requestId}/assign-driver`, driver);
    await DataStore.refresh();
    return req;
  }

  public static async updateStatus(requestId: string, status: PickupDropStatus, notes?: string): Promise<PickupDropRequest> {
    const req = await Api.post<PickupDropRequest>(`/api/pickup-drop/${requestId}/status`, { status, notes });
    await DataStore.refresh();
    return req;
  }
}
