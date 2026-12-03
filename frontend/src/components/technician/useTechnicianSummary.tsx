import { useCallback, useEffect, useState } from 'react';
import { TechnicianSummary } from '../../types';
import { reportError } from '../../services/apiClient';
import { TechnicianService } from '../../services/technicianService';

const TICK_MS = 60_000;

/**
 * The technician's own bay, shift and performance. Loads when one of the tabs that shows it opens,
 * and keeps a clock ticking each minute for the shift timer.
 */
export function useTechnicianSummary(active: boolean) {
  const [summary, setSummary] = useState<TechnicianSummary | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  const load = useCallback(async () => {
    try {
      setSummary(await TechnicianService.mySummary());
      setError(false);
    } catch (err) {
      setError(true);
      reportError(err);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    load();
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [active, load]);

  return { summary, error, now, reload: load };
}

export type TechnicianSummaryModel = ReturnType<typeof useTechnicianSummary>;
