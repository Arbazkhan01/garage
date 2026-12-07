import { useEffect, useState } from 'react';
import { AddonOption, ServiceItem, VehicleBrand } from '../types';
import { ADDON_OPTIONS, COMPREHENSIVE_SERVICES, PICKUP_DROP_PRICES } from '../data/pricingData';
import { VEHICLE_DATABASE } from '../data/vehicleData';
import { Api } from './apiClient';

export type PickupDropPrices = typeof PICKUP_DROP_PRICES;

/** Brands, models and variants a customer may pick: hidden ones (active false / hidden true) removed. */
export function visibleBrands(brands: VehicleBrand[]): VehicleBrand[] {
  return brands
    .filter((b) => b.active !== false)
    .map((b) => ({
      ...b,
      models: b.models
        .filter((m) => !m.hidden)
        .map((m) => ({ ...m, variants: m.variants.filter((v) => !v.hidden) }))
        .filter((m) => m.variants.length > 0),
    }))
    .filter((b) => b.models.length > 0);
}

/**
 * Live car brands/models and service, add-on and pickup/drop prices from the backend (the DB is the source of truth).
 * Starts with the bundled data so prerendered pages and an offline API still show prices;
 * `load()` swaps in the live catalogue and tells subscribers.
 */
export class CatalogStore {
  static services: ServiceItem[] = COMPREHENSIVE_SERVICES;
  static addons: AddonOption[] = ADDON_OPTIONS;
  static pickupDropPrices: PickupDropPrices = PICKUP_DROP_PRICES;
  /** Every brand, hidden ones too (old cars still price from them). Car pickers use `pickableBrands`. */
  static brands: VehicleBrand[] = VEHICLE_DATABASE;
  static pickableBrands: VehicleBrand[] = visibleBrands(VEHICLE_DATABASE);
  static live = false;

  private static pending: Promise<void> | null = null;
  private static listeners = new Set<() => void>();

  /** Fetch once per page load; `force` re-fetches (after an admin edits prices). */
  static load(force = false): Promise<void> {
    if (this.pending && !force) return this.pending;
    this.pending = (async () => {
      try {
        const [services, addons, settings, brands] = await Promise.all([
          Api.get<ServiceItem[]>('/api/services'),
          Api.get<AddonOption[]>('/api/addons'),
          Api.get<Record<string, unknown>>('/api/settings'),
          Api.get<VehicleBrand[]>('/api/vehicle-brands'),
        ]);
        if (services.length) this.services = services;
        this.addons = addons;
        if (brands.length) {
          this.brands = brands;
          this.pickableBrands = visibleBrands(brands);
        }
        const pd = settings.pickup_drop_prices as Partial<PickupDropPrices> | undefined;
        if (pd) this.pickupDropPrices = { ...PICKUP_DROP_PRICES, ...pd };
        this.live = true;
        this.listeners.forEach((fn) => fn());
      } catch {
        // Keep the bundled prices; the server still prices the booking itself.
        this.pending = null;
      }
    })();
    return this.pending;
  }

  static subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  static service(id: string): ServiceItem | undefined {
    return this.services.find((s) => s.id === id);
  }

  static addon(id: string): AddonOption | undefined {
    return this.addons.find((a) => a.id === id);
  }
}

export interface SegmentPrices {
  economy: number;
  premium: number;
  luxury: number;
}

/** Price editing (needs the pricing.manage permission). Each save reloads the live catalogue. */
export class PricingAdminService {
  static async setServicePrices(serviceId: string, prices: SegmentPrices): Promise<void> {
    await Api.put(`/api/catalog/services/${serviceId}/prices`, { ...prices });
    await CatalogStore.load(true);
  }

  static async setAddonPrices(addonId: string, prices: SegmentPrices): Promise<void> {
    await Api.put(`/api/catalog/addons/${addonId}/prices`, { ...prices });
    await CatalogStore.load(true);
  }

  static async setPickupDropPrices(pickupOnly: number, pickupAndDrop: number): Promise<void> {
    await Api.put('/api/catalog/pickup-drop-prices', { pickupOnly, pickupAndDrop });
    await CatalogStore.load(true);
  }
}

/**
 * Re-renders with live prices once they arrive. The first render always uses the bundled data,
 * so server-rendered (prerendered) HTML and hydration match; live data comes in from useEffect.
 */
const BUNDLED_BRANDS = visibleBrands(VEHICLE_DATABASE);

export function useCatalog() {
  const [, setVersion] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    const off = CatalogStore.subscribe(() => setVersion((v) => v + 1));
    CatalogStore.load();
    return off;
  }, []);
  return ready
    ? { services: CatalogStore.services, addons: CatalogStore.addons, pickupDropPrices: CatalogStore.pickupDropPrices, brands: CatalogStore.pickableBrands, live: CatalogStore.live }
    : { services: COMPREHENSIVE_SERVICES, addons: ADDON_OPTIONS, pickupDropPrices: PICKUP_DROP_PRICES, brands: BUNDLED_BRANDS, live: false };
}
