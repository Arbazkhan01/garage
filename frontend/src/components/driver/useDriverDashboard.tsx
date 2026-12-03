import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DriverTask, PickupDropStatus } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { DriverService, STEP_ACTION } from '../../services/driverService';

const POLL_MS = 60_000;

/** Local YYYY-MM-DD (trip dates are plain dates in the garage's time zone). */
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** State and handlers for the driver portal. Panels receive the returned model. */
export function useDriverDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'trips' | 'done'>('trips');
  const [tasks, setTasks] = useState<DriverTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [today, setToday] = useState('');

  const load = useCallback(async (quiet = false) => {
    try {
      setTasks(await DriverService.getTasks());
    } catch (err) {
      if (!quiet) reportError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setToday(isoDay(new Date()));
    load();
    // New trips can be assigned while the driver is on the road.
    const timer = window.setInterval(() => load(true), POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const advance = async (task: DriverTask, status: PickupDropStatus, note?: string) => {
    setBusyId(task.id);
    try {
      const updated = await DriverService.advance(task.id, status, note);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast(`${STEP_ACTION[status] ?? 'Updated'}: ${task.customerName}`);
    } catch (err) {
      reportError(err);
      load(true); // someone else may have changed it; show the real state
    } finally {
      setBusyId(null);
    }
  };

  const open = useMemo(() => tasks.filter((t) => t.status !== 'DELIVERED'), [tasks]);
  const done = useMemo(() => tasks.filter((t) => t.status === 'DELIVERED').reverse(), [tasks]);

  /**
   * Open trips in the order a driver works them: cars ready to go back first, then pickups (overdue, today,
   * later days), and cars still being serviced last. Trip dates are pickup dates, so only pickups can be overdue.
   */
  const openByDay = useMemo(() => {
    const keyOf = (t: DriverTask) => {
      if (t.status === 'READY_FOR_DROP') return 'drop';
      if (t.status === 'AT_WORKSHOP') return 'workshop';
      if (!today) return t.date;
      return t.date < today ? 'overdue' : t.date === today ? 'today' : t.date;
    };
    const rank = (k: string) => ({ drop: '0', overdue: '1', today: '2', workshop: '9' } as Record<string, string>)[k] ?? `3${k}`;
    const groups = new Map<string, DriverTask[]>();
    for (const t of open) groups.set(keyOf(t), [...(groups.get(keyOf(t)) ?? []), t]);
    return [...groups.entries()].sort(([a], [b]) => rank(a).localeCompare(rank(b)));
  }, [open, today]);

  return { navigate, activeTab, setActiveTab, tasks, open, done, openByDay, today, loading, busyId, advance, reload: load };
}

export type DriverModel = ReturnType<typeof useDriverDashboard>;
