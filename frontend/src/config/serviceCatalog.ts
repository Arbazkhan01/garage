import { ServiceItem } from '../types';

/**
 * The marketing site shows 8 broad services (SERVICES_DATA in automotiveData.ts); bookings and prices
 * use the finer catalogue in the DB (pricingData.ts is its seed). This map links the two, so the
 * "From ₹..." shown on the site is the real catalogue price and a quick booking gets the right service.
 * A marketing service with no close catalogue match is booked as an inspection and keeps its own text price.
 */
const MARKETING_TO_CATALOG: Record<string, string> = {
  'periodic-service': 'periodic-service',
  'brake-service': 'brake-service',
  'wheel-alignment': 'wheel-alignment',
  'computer-diagnostics': 'computer-diagnostics',
  'ac-climate': 'ac-service',
  detailing: 'interior-detailing',
};

/** Booked when the visitor's choice has no exact catalogue service: the workshop checks the car first. */
export const INSPECTION_SERVICE_ID = 'full-vehicle-inspection';

export const formatRupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Catalogue service id for a marketing service id, or null when there is no close match. */
export function catalogIdFor(marketingId: string): string | null {
  return MARKETING_TO_CATALOG[marketingId] ?? null;
}

/** "From ₹2,999" from the live catalogue (lowest car class), falling back to the marketing text. */
export function startingPriceLabel(service: ServiceItem, catalog: ServiceItem[]): string {
  const id = catalogIdFor(service.id);
  const price = id ? catalog.find((s) => s.id === id)?.basePriceEconomy : undefined;
  return price ? `From ${formatRupees(price)}` : service.priceEstimate;
}
