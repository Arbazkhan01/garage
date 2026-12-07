import { Car, Puzzle, Wrench } from 'lucide-react';
import { useCatalogManagement, type CatalogSection } from './useCatalogManagement';
import { AdminCatalogCars } from './AdminCatalogCars';
import { AdminCatalogServices } from './AdminCatalogServices';
import { AdminCatalogAddons } from './AdminCatalogAddons';
import { AdminBrandEditorModal } from './AdminBrandEditorModal';
import { AdminServiceEditorModal } from './AdminServiceEditorModal';
import { AdminAddonEditorModal } from './AdminAddonEditorModal';

const SECTIONS: { id: CatalogSection; label: string; icon: typeof Car }[] = [
  { id: 'cars', label: 'Cars', icon: Car },
  { id: 'services', label: 'Services', icon: Wrench },
  { id: 'addons', label: 'Add-ons', icon: Puzzle },
];

/** Owner's catalogue: add, edit and hide car brands/models/variants, services and add-ons. */
export const AdminCatalogTab = () => {
  const m = useCatalogManagement();
  return (
    <div className="space-y-6">
      <h2 className="sr-only">Catalogue</h2>
      <p className="text-xs text-neutral-400 max-w-3xl">
        What customers can pick when they book. Nothing here is ever deleted: hide what you no longer offer. Hidden items disappear from
        the booking form straight away, while old bookings, invoices and customers' cars keep working.
      </p>

      <div role="tablist" aria-label="Catalogue sections" className="flex gap-2">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={m.section === id} onClick={() => m.setSection(id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              m.section === id ? 'bg-[#ff5500] text-white' : 'bg-white/[0.06] text-neutral-300 hover:bg-white/10'
            }`}>
            <Icon aria-hidden="true" className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {!m.loaded ? (
        <p role="status" className="text-sm text-neutral-500">Loading the catalogue...</p>
      ) : (
        <div role="tabpanel">
          {m.section === 'cars' && <AdminCatalogCars m={m} />}
          {m.section === 'services' && <AdminCatalogServices m={m} />}
          {m.section === 'addons' && <AdminCatalogAddons m={m} />}
        </div>
      )}

      {m.brandEditor && <AdminBrandEditorModal m={m} />}
      {m.serviceEditor && <AdminServiceEditorModal m={m} />}
      {m.addonEditor && <AdminAddonEditorModal m={m} />}
    </div>
  );
};
