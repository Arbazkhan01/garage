import { useState } from 'react';
import { reportError, showToast } from '../../services/apiClient';
import { PricingAdminService, useCatalog } from '../../services/catalogStore';
import { AdminPriceRow } from './AdminPriceRow';
import { AdminPriceCalculator } from './AdminPriceCalculator';
import { AdminAdvanceRules } from './AdminAdvanceRules';

const Head = ({ first }: { first: string }) => (
  <thead>
    <tr className="border-b border-white/10 text-neutral-500 whitespace-nowrap text-left">
      <th scope="col" className="py-2 px-3 font-medium">{first}</th>
      <th scope="col" className="py-2 px-2 font-medium text-right">Economy</th>
      <th scope="col" className="py-2 px-2 font-medium text-right">Premium</th>
      <th scope="col" className="py-2 px-2 font-medium text-right">Luxury</th>
      <th scope="col" className="py-2 px-3"><span className="sr-only">Actions</span></th>
    </tr>
  </thead>
);

const card = 'bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4';

/** Live prices (stored in the DB): services and add-ons per car segment, plus pickup & drop. */
export const AdminPricingTab = () => {
  const catalog = useCatalog();
  const [pickupOnly, setPickupOnly] = useState<string | null>(null);
  const [roundTrip, setRoundTrip] = useState<string | null>(null);
  const [savingPd, setSavingPd] = useState(false);

  const pdOnly = pickupOnly ?? String(catalog.pickupDropPrices.pickup_only);
  const pdBoth = roundTrip ?? String(catalog.pickupDropPrices.pickup_and_drop);
  const pdValid = [pdOnly, pdBoth].every((v) => v.trim() !== '' && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 100_000);
  const pdDirty = Number(pdOnly) !== catalog.pickupDropPrices.pickup_only || Number(pdBoth) !== catalog.pickupDropPrices.pickup_and_drop;

  const savePickupDrop = async () => {
    setSavingPd(true);
    try {
      await PricingAdminService.setPickupDropPrices(Number(pdOnly), Number(pdBoth));
      setPickupOnly(null);
      setRoundTrip(null);
      showToast('Pickup & drop prices saved');
    } catch (err) {
      reportError(err);
    } finally {
      setSavingPd(false);
    }
  };

  if (!catalog.live) {
    return <p role="status" className="text-sm text-neutral-500">Loading the live price list...</p>;
  }

  return (
    <div className="space-y-6">
      <h2 className="sr-only">Pricing</h2>
      <AdminAdvanceRules />
      <p className="text-xs text-neutral-400 max-w-3xl">
        These are the prices customers see and pay. A change applies to new bookings straight away; existing bookings and invoices keep
        their price. Final price = segment base × trim multiplier + parts (35%) + labour (25%) + add-ons + pickup + 18% GST.
      </p>

      <section aria-labelledby="price-services" className={card}>
        <h3 id="price-services" className="font-tech text-sm font-semibold text-white">Services: base price by car segment</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <Head first="Service" />
            <tbody className="divide-y divide-white/5">
              {catalog.services.map((s) => (
                <AdminPriceRow key={s.id} id={s.id} title={s.title}
                  note={s.isInspectionDependent ? 'Starting price; final after inspection' : undefined}
                  prices={{ economy: s.basePriceEconomy ?? 0, premium: s.basePricePremium ?? 0, luxury: s.basePriceLuxury ?? 0 }}
                  onSave={(p) => PricingAdminService.setServicePrices(s.id, p)} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="price-addons" className={card}>
        <h3 id="price-addons" className="font-tech text-sm font-semibold text-white">Add-ons</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <Head first="Add-on" />
            <tbody className="divide-y divide-white/5">
              {catalog.addons.map((a) => (
                <AdminPriceRow key={a.id} id={a.id} title={a.title}
                  prices={{ economy: a.priceEconomy, premium: a.pricePremium, luxury: a.priceLuxury }}
                  onSave={(p) => PricingAdminService.setAddonPrices(a.id, p)} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="price-pickup" className={card}>
        <h3 id="price-pickup" className="font-tech text-sm font-semibold text-white">Pickup & drop</h3>
        <p className="text-xs text-neutral-400">Same price for every car. Dropping the car at the workshop is always free.</p>
        <div className="flex flex-wrap items-end gap-4 text-xs">
          <div>
            <label htmlFor="price-pickup-only" className="block text-neutral-400 mb-1">Pickup only (₹)</label>
            <input id="price-pickup-only" type="number" min={0} step={1} value={pdOnly} onChange={(e) => setPickupOnly(e.target.value)}
              className="w-32 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-right font-mono text-white focus:outline-none focus:border-[#ff5500]/60" />
          </div>
          <div>
            <label htmlFor="price-pickup-drop" className="block text-neutral-400 mb-1">Pickup and drop (₹)</label>
            <input id="price-pickup-drop" type="number" min={0} step={1} value={pdBoth} onChange={(e) => setRoundTrip(e.target.value)}
              className="w-32 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-right font-mono text-white focus:outline-none focus:border-[#ff5500]/60" />
          </div>
          {pdDirty && (
            <button type="button" onClick={savePickupDrop} disabled={!pdValid || savingPd}
              className="px-4 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold disabled:opacity-50">
              {savingPd ? 'Saving...' : 'Save pickup prices'}
            </button>
          )}
        </div>
      </section>

      <AdminPriceCalculator services={catalog.services} brands={catalog.brands} />
    </div>
  );
};
