import { InventoryPart, PartRequest } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

/** Parts catalogue and stock (staff only). Stock reservation happens server-side when a part is added to a job card. */
export class InventoryService {
  public static getAllParts(): InventoryPart[] {
    return DataStore.inventory;
  }

  public static getPartById(id: string): InventoryPart | null {
    return DataStore.inventory.find((p) => p.id === id) || null;
  }

  public static getAvailableStock(id: string): number {
    const part = this.getPartById(id);
    return part ? Math.max(0, part.stockQuantity - (part.reservedQuantity || 0)) : 0;
  }

  public static checkStockAvailability(id: string, quantity: number): { available: boolean; free: number } {
    const free = this.getAvailableStock(id);
    return { available: free >= quantity, free };
  }

  public static getLowStockParts(): InventoryPart[] {
    return DataStore.inventory.filter((p) => p.stockQuantity <= p.minStock && p.stockQuantity > 0);
  }

  public static getOutOfStockParts(): InventoryPart[] {
    return DataStore.inventory.filter((p) => p.stockQuantity === 0);
  }

  public static async addPart(
    part: Omit<InventoryPart, 'id' | 'createdAt' | 'reservedQuantity'>
  ): Promise<InventoryPart> {
    const created = await Api.post<InventoryPart>('/api/inventory/parts', part as any);
    await DataStore.refresh();
    return created;
  }

  public static async updatePart(id: string, updates: Partial<InventoryPart>): Promise<InventoryPart> {
    const updated = await Api.put<InventoryPart>(`/api/inventory/parts/${id}`, updates as any);
    await DataStore.refresh();
    return updated;
  }

  public static async deletePart(id: string): Promise<void> {
    await Api.delete(`/api/inventory/parts/${id}`);
    await DataStore.refresh();
  }

  public static async adjustStock(id: string, newQuantity: number, reason?: string): Promise<InventoryPart> {
    const part = await Api.post<InventoryPart>(`/api/inventory/parts/${id}/adjust`, { newQuantity, reason });
    await DataStore.refresh();
    return part;
  }

  // ---- part requests (technician -> warehouse)
  public static getAllPartRequests(): PartRequest[] {
    return DataStore.partRequests;
  }

  public static async createPartRequest(data: { jobCardId: string; partId: string; quantity: number; notes?: string }): Promise<PartRequest> {
    const req = await Api.post<PartRequest>('/api/inventory/part-requests', data);
    await DataStore.refresh();
    return req;
  }

  public static async approveAndReservePartRequest(requestId: string): Promise<PartRequest> {
    const req = await Api.post<PartRequest>(`/api/inventory/part-requests/${requestId}/approve`);
    await DataStore.refresh();
    return req;
  }

  public static async rejectPartRequest(requestId: string): Promise<PartRequest> {
    const req = await Api.post<PartRequest>(`/api/inventory/part-requests/${requestId}/reject`);
    await DataStore.refresh();
    return req;
  }
}
