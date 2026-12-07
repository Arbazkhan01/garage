// Shared classes for the Catalogue tab and its editors.
export const fieldCls = 'w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60';
export const labelCls = 'block font-tech text-neutral-400 mb-1';
export const cardCls = 'bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4';
export const primaryBtn = 'px-4 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-xs disabled:opacity-50 transition-colors';
export const ghostBtn = 'px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-neutral-200 text-xs disabled:opacity-50 transition-colors';
export const overlayCls = 'fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4';
export const dialogCls = 'bg-[#141416] border border-white/10 rounded-xl w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto';

export const SEGMENTS = [
  { id: 'economy', label: 'Economy' },
  { id: 'premium', label: 'Premium' },
  { id: 'luxury', label: 'Luxury' },
] as const;

/** Whole rupees from 0 to ₹1 crore (the server's limit), or null. */
export function rupees(value: string): number | null {
  const n = Number(value);
  return value.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 10_000_000 ? n : null;
}

export const HiddenBadge = 'text-[10px] font-tech uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-neutral-400';
