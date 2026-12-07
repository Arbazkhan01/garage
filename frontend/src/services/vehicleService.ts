import { CustomerVehicle, VehicleBrand, VehicleModel, VehicleVariant } from '../types';
import { CatalogStore } from './catalogStore';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

export class VehicleService {
  // Brands / models / variants come from the live catalogue (CatalogStore); hidden ones are left out.
  public static getAllBrands(): VehicleBrand[] {
    return CatalogStore.pickableBrands;
  }

  public static getModelsForBrand(brandName: string): VehicleModel[] {
    const brand = CatalogStore.pickableBrands.find((b) => b.name.toLowerCase() === brandName.toLowerCase());
    return brand ? brand.models : [];
  }

  public static getVariantsForModel(brandName: string, modelName: string): VehicleVariant[] {
    const model = this.getModelsForBrand(brandName).find((m) => m.name.toLowerCase() === modelName.toLowerCase());
    return model ? model.variants : [];
  }

  // Customer vehicles live in the backend.
  public static getUserVehicles(userId: string): CustomerVehicle[] {
    return DataStore.vehicles.filter((v) => v.userId === userId);
  }

  public static getAllVehicles(): CustomerVehicle[] {
    return DataStore.vehicles;
  }

  public static async addVehicle(vehicle: Omit<CustomerVehicle, 'id' | 'createdAt' | 'userId'> & { userId?: string }): Promise<CustomerVehicle> {
    const { userId: _ignored, ...body } = vehicle;
    const created = await Api.post<CustomerVehicle>('/api/vehicles', body);
    await DataStore.refresh();
    return created;
  }

  public static async updateVehicle(updatedOrId: CustomerVehicle | string, partial?: Partial<CustomerVehicle>): Promise<void> {
    const current = typeof updatedOrId === 'string' ? DataStore.vehicles.find((v) => v.id === updatedOrId) : updatedOrId;
    if (!current) return;
    const merged = typeof updatedOrId === 'string' ? { ...current, ...partial } : current;
    await Api.put(`/api/vehicles/${merged.id}`, merged as any);
    await DataStore.refresh();
  }

  public static async deleteVehicle(id: string): Promise<void> {
    await Api.delete(`/api/vehicles/${id}`);
    await DataStore.refresh();
  }
}
