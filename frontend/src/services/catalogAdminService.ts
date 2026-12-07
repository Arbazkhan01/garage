import { AddonOption, ServiceItem, VehicleBrand } from '../types';
import { Api } from './apiClient';
import { CatalogStore } from './catalogStore';

/** Fields the owner sets when adding a service (prices only on add; later changes go through the Pricing tab). */
export type NewService = Pick<ServiceItem, 'title' | 'category' | 'shortDesc' | 'detailedDesc' | 'duration' | 'features'> & {
  isInspectionDependent: boolean;
  basePriceEconomy: number;
  basePricePremium: number;
  basePriceLuxury: number;
};
export type ServiceEdit = Partial<Omit<NewService, 'basePriceEconomy' | 'basePricePremium' | 'basePriceLuxury'>> & { active?: boolean };

export type NewAddon = Pick<AddonOption, 'title' | 'description' | 'category' | 'priceEconomy' | 'pricePremium' | 'priceLuxury'> & { duration?: string };
export type AddonEdit = Partial<Pick<AddonOption, 'title' | 'description' | 'category' | 'duration' | 'active'>>;

/**
 * Catalogue management (needs catalog.manage): car brands/models/variants, services and add-ons.
 * Nothing is deleted, only hidden. Every save reloads the live catalogue so the booking form follows.
 */
export class CatalogAdminService {
  /** Every service, hidden ones too. */
  static allServices(): Promise<ServiceItem[]> {
    return Api.get<ServiceItem[]>('/api/catalog/manage/services');
  }

  /** Every add-on, hidden ones too. */
  static allAddons(): Promise<AddonOption[]> {
    return Api.get<AddonOption[]>('/api/catalog/manage/addons');
  }

  static async addBrand(brand: VehicleBrand): Promise<void> {
    await Api.post('/api/catalog/brands', brand as any);
    await CatalogStore.load(true);
  }

  /** Saves the whole brand. Models and variants can be added or hidden, never left out. */
  static async updateBrand(name: string, brand: Omit<VehicleBrand, 'name'>): Promise<void> {
    await Api.put(`/api/catalog/brands/${encodeURIComponent(name)}`, brand as any);
    await CatalogStore.load(true);
  }

  static async addService(service: NewService): Promise<ServiceItem> {
    const created = await Api.post<ServiceItem>('/api/catalog/services', service as any);
    await CatalogStore.load(true);
    return created;
  }

  static async updateService(id: string, changes: ServiceEdit): Promise<void> {
    await Api.put(`/api/catalog/services/${encodeURIComponent(id)}`, changes as any);
    await CatalogStore.load(true);
  }

  static async addAddon(addon: NewAddon): Promise<AddonOption> {
    const created = await Api.post<AddonOption>('/api/catalog/addons', addon as any);
    await CatalogStore.load(true);
    return created;
  }

  static async updateAddon(id: string, changes: AddonEdit): Promise<void> {
    await Api.put(`/api/catalog/addons/${encodeURIComponent(id)}`, changes as any);
    await CatalogStore.load(true);
  }
}
