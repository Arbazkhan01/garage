import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DriverTask, PickupDropStatus } from '../../types';
import { reportError, showToast } from '../../services/apiClient';
import { DriverService, STEP_ACTION } from '../../services/driverService';

const POLL_MS = 60_000;
/** Faster while a driver waits at the door for the owner's credit decision. */
const WAITING_POLL_MS = 10_000;

/** Local YYYY-MM-DD (trip dates are plain dates in the garage's time zone). */
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** State and handlers for the driver portal. Panels receive the returned model. */
export function useDriverDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'trips' | 'done'>('trips');
  const [tasks, setTasks] = useState<DriverTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Blocks a second tap before React re-renders the disabled button (money must not be recorded twice).
  const inFlight = useRef(false);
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
  }, [load]);

  // New trips can be assigned while the driver is on the road; a credit decision is awaited more often.
  const waiting = tasks.some((t) => t.dueApproval?.status === 'pending');
  useEffect(() => {
    const timer = window.setInterval(() => load(true), waiting ? WAITING_POLL_MS : POLL_MS);
    return () => window.clearInterval(timer);
  }, [load, waiting]);

  const advance = async (task: DriverTask, status: PickupDropStatus, note?: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusyId(task.id);
    try {
      const updated = await DriverService.advance(task.id, status, note);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast(`${STEP_ACTION[status] ?? 'Updated'}: ${task.customerName}`);
    } catch (err) {
      reportError(err);
      load(true); // someone else may have changed it; show the real state
    } finally {
      inFlight.current = false;
      setBusyId(null);
    }
  };

  const collect = async (task: DriverTask, method: 'Cash' | 'UPI', amount: number, reference?: string, requestId?: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusyId(task.id);
    try {
      const updated = await DriverService.collect(task.id, method, amount, reference, requestId);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast(`Payment recorded: ₹${amount.toLocaleString('en-IN')} ${method} from ${task.customerName}`);
    } catch (err) {
      reportError(err);
      load(true);
    } finally {
      inFlight.current = false;
      setBusyId(null);
    }
  };

  const requestCredit = async (task: DriverTask, reason: string, promiseDate: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusyId(task.id);
    try {
      const updated = await DriverService.requestCredit(task.id, reason, promiseDate);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast('Asked the owner. Wait here for the answer.');
    } catch (err) {
      reportError(err);
      load(true);
    } finally {
      inFlight.current = false;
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

  return { navigate, activeTab, setActiveTab, tasks, open, done, openByDay, today, loading, busyId, advance, collect, requestCredit, reload: load };
}

export type DriverModel = ReturnType<typeof useDriverDashboard>;
