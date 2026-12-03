import { Briefcase, ShieldCheck, Truck, Wrench } from 'lucide-react';

/** How each staff role is labelled in the Staff & access screens. */
export const ROLE_INFO = {
  admin: { label: 'Owner', icon: ShieldCheck, tone: 'text-amber-300 bg-amber-500/15', summary: 'Full access, including staff accounts and settings' },
  staff: { label: 'Office staff', icon: Briefcase, tone: 'text-sky-300 bg-sky-500/15', summary: '' },
  technician: { label: 'Technician', icon: Wrench, tone: 'text-cyan-300 bg-cyan-500/15', summary: 'Only the job cards assigned to them' },
  driver: { label: 'Driver', icon: Truck, tone: 'text-violet-300 bg-violet-500/15', summary: 'Only the pickups and drops assigned to them' },
} as const;
