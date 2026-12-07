import { useEffect, useState } from 'react';
import { AddonOption, ServiceItem, VehicleBrand } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { CatalogStore, useCatalog } from '../../services/catalogStore';
import { AddonEdit, CatalogAdminService, NewAddon, NewService, ServiceEdit } from '../../services/catalogAdminService';

export type CatalogSection = 'cars' | 'services' | 'addons';
type Editing<T> = T | 'new' | null;

/** State and actions for the owner's Catalogue tab (catalog.manage). */
export function useCatalogManagement() {
  const catalog = useCatalog(); // re-renders when the live catalogue reloads after a save
  const [section, setSection] = useState<CatalogSection>('cars');
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [addons, setAddons] = useState<AddonOption[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [brandEditor, setBrandEditor] = useState<Editing<VehicleBrand>>(null);
  const [serviceEditor, setServiceEditor] = useState<Editing<ServiceItem>>(null);
  const [addonEditor, setAddonEditor] = useState<Editing<AddonOption>>(null);

  const reload = async () => {
    const [s, a] = await Promise.all([CatalogAdminService.allServices(), CatalogAdminService.allAddons()]);
    setServices(s);
    setAddons(a);
    setLoaded(true);
  };

  useEffect(() => {
    reload().catch(reportError);
  }, []);

  /** Runs a save; returns true when it worked (editors close only then). */
  const run = async (key: string, action: () => Promise<unknown>, done: string): Promise<boolean> => {
    setBusy(key);
    try {
      await action();
      await reload();
      showToast(done);
      return true;
    } catch (err) {
      reportError(err);
      return false;
    } finally {
      setBusy(null);
    }
  };

  // All brands, hidden ones too (CatalogStore.brands); the booking form only offers the visible ones.
  const brands = catalog.live ? CatalogStore.brands : [];

  const saveBrand = (brand: VehicleBrand, isNew: boolean) => {
    const { name, ...rest } = brand;
    return run(`brand:${name}`, () => (isNew ? CatalogAdminService.addBrand(brand) : CatalogAdminService.updateBrand(name, rest)),
      isNew ? `${name} added` : `${name} saved`);
  };

  const toggleBrand = (brand: VehicleBrand) => {
    const { name, ...rest } = brand;
    const show = brand.active === false;
    return run(`brand:${name}`, () => CatalogAdminService.updateBrand(name, { ...rest, active: show }), `${name} ${show ? 'shown' : 'hidden'}`);
  };

  const saveService = (id: string | null, data: NewService | ServiceEdit) =>
    run(`service:${id ?? 'new'}`, () => (id ? CatalogAdminService.updateService(id, data) : CatalogAdminService.addService(data as NewService)),
      id ? 'Service saved' : 'Service added');

  const toggleService = (s: ServiceItem) =>
    run(`service:${s.id}`, () => CatalogAdminService.updateService(s.id, { active: s.active === false }),
      `${s.title} ${s.active === false ? 'shown' : 'hidden'}`);

  const saveAddon = (id: string | null, data: NewAddon | AddonEdit) =>
    run(`addon:${id ?? 'new'}`, () => (id ? CatalogAdminService.updateAddon(id, data) : CatalogAdminService.addAddon(data as NewAddon)),
      id ? 'Add-on saved' : 'Add-on added');

  const toggleAddon = (a: AddonOption) =>
    run(`addon:${a.id}`, () => CatalogAdminService.updateAddon(a.id, { active: a.active === false }),
      `${a.title} ${a.active === false ? 'shown' : 'hidden'}`);

  return {
    section, setSection, loaded: loaded && catalog.live, busy,
    brands, services, addons,
    brandEditor, setBrandEditor, saveBrand, toggleBrand,
    serviceEditor, setServiceEditor, saveService, toggleService,
    addonEditor, setAddonEditor, saveAddon, toggleAddon,
  };
}

export type CatalogModel = ReturnType<typeof useCatalogManagement>;
