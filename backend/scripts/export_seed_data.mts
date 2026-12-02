/**
 * Exports the frontend's TypeScript demo/catalogue data to backend/seed_data/seed.json
 * so the Python seed script can load it into MySQL (single source of truth, no copy-paste).
 *
 * Usage (from the repo root, after `npm install` inside frontend/):
 *   cd frontend && npx tsx ../backend/scripts/export_seed_data.ts
 *
 * Optional: pass a different src dir as the first argument.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const srcDir = path.resolve(process.argv[2] ?? path.join(process.cwd(), 'src'));
const outDir = path.resolve(import.meta.dirname, '..', 'seed_data');

const load = (file: string) => import(pathToFileURL(path.join(srcDir, 'data', file)).href);

const [demo, pricing, vehicles, tech, inventory, jobCards, pickup, audit, packages, auto] = await Promise.all([
  load('demoData.ts'),
  load('pricingData.ts'),
  load('vehicleData.ts'),
  load('technicianData.ts'),
  load('inventoryData.ts'),
  load('jobCardData.ts'),
  load('pickupDropData.ts'),
  load('auditLogData.ts'),
  load('packageData.ts'),
  load('automotiveData.ts'),
]);

const seed = {
  users: demo.DEMO_CUSTOMERS,
  vehicles: demo.DEMO_VEHICLES,
  bookings: demo.DEMO_BOOKINGS,
  inspections: demo.DEMO_INSPECTIONS, // keyed by bookingId
  quotations: demo.DEMO_QUOTATIONS, // keyed by bookingId
  invoices: demo.DEMO_INVOICES,
  notifications: demo.DEMO_NOTIFICATIONS,
  serviceHistory: demo.DEMO_SERVICE_HISTORY,
  activeOffers: demo.ACTIVE_OFFERS,
  services: pricing.COMPREHENSIVE_SERVICES,
  addons: pricing.ADDON_OPTIONS,
  coupons: pricing.INITIAL_COUPONS,
  pickupDropPrices: pricing.PICKUP_DROP_PRICES,
  vehicleBrands: vehicles.VEHICLE_DATABASE,
  technicians: tech.INITIAL_TECHNICIANS,
  serviceBays: tech.INITIAL_SERVICE_BAYS,
  inventoryParts: inventory.INITIAL_INVENTORY_PARTS,
  jobCards: jobCards.INITIAL_JOB_CARDS,
  pickupDropRequests: pickup.INITIAL_PICKUP_DROP_REQUESTS,
  auditLogs: audit.INITIAL_AUDIT_LOGS,
  servicePackages: packages.INITIAL_SERVICE_PACKAGES,
  testimonials: auto.TESTIMONIALS_DATA,
  brandInfo: auto.BRAND_INFO,
};

fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'seed.json');
fs.writeFileSync(outFile, JSON.stringify(seed, null, 2), 'utf-8');

for (const [key, value] of Object.entries(seed)) {
  const n = Array.isArray(value) ? value.length : Object.keys(value as object).length;
  console.log(`${key.padEnd(20)} ${n}`);
}
console.log(`\nWrote ${outFile}`);
