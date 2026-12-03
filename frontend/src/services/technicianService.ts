import { TechnicianPerformance, TechnicianSummary } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

/** Technician bay, shift and performance numbers. Not cached in DataStore: each screen loads what it shows. */
export class TechnicianService {
  /** The logged-in technician's own summary. */
  public static mySummary(): Promise<TechnicianSummary> {
    return Api.get<TechnicianSummary>('/api/technician/me/summary');
  }

  public static summary(technicianId: string): Promise<TechnicianSummary> {
    return Api.get<TechnicianSummary>(`/api/technicians/${technicianId}/summary`);
  }

  /** One row per technician, for the admin Technicians tab. */
  public static performanceAll(): Promise<TechnicianPerformance[]> {
    return Api.get<TechnicianPerformance[]>('/api/technicians/performance');
  }

  public static async setShift(technicianId: string, shiftStart: string, shiftEnd: string): Promise<void> {
    await Api.patch(`/api/technicians/${technicianId}`, { shiftStart, shiftEnd });
    await DataStore.refresh();
  }
}

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** "09:00" -> "9:00 AM". */
export const formatClock = (hhmm: string) => {
  const total = minutesOf(hhmm);
  const h = Math.floor(total / 60);
  return `${h % 12 || 12}:${String(total % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** 125 -> "2 hrs 5 mins"; two days or more -> "3 days 4 hrs". */
export const formatDuration = (minutes: number) => {
  if (minutes >= 48 * 60) {
    const days = Math.floor(minutes / 1440);
    const hrs = Math.floor((minutes % 1440) / 60);
    return `${days} days${hrs ? ` ${hrs} hr${hrs === 1 ? '' : 's'}` : ''}`;
  }
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return [h && `${h} hr${h === 1 ? '' : 's'}`, (m || !h) && `${m} min${m === 1 ? '' : 's'}`].filter(Boolean).join(' ');
};

/** Where "now" falls in today's shift. */
export const shiftProgress = (start: string, end: string, now: Date) => {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const s = minutesOf(start);
  const e = minutesOf(end);
  if (nowMin < s) return { state: 'before' as const, minutes: s - nowMin, percent: 0 };
  if (nowMin >= e) return { state: 'after' as const, minutes: e - s, percent: 100 };
  return { state: 'during' as const, minutes: nowMin - s, percent: Math.round(((nowMin - s) * 100) / (e - s)) };
};
