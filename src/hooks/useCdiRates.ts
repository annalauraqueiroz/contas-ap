import { useCallback, useEffect, useMemo, useState } from 'react';
import { PiggyBankGoal } from '../types/finance';
import {
  CdiRatesCache,
  loadCdiCache,
  refreshCdiCache,
} from '../services/cdiService';

export type CdiSyncStatus = 'idle' | 'loading' | 'ready' | 'offline';

export interface UseCdiRatesResult {
  cdiCache: CdiRatesCache | null;
  status: CdiSyncStatus;
  error: string | null;
  refreshNow: () => Promise<void>;
}

function getEarliestYieldDate(goals: PiggyBankGoal[]): string | undefined {
  let earliest: string | undefined;

  for (const goal of goals) {
    if (!goal.yieldConfig?.enabled) continue;
    const startOverride = goal.yieldConfig.startDate;
    if (startOverride && (!earliest || startOverride < earliest)) {
      earliest = startOverride;
    }
    for (const entry of goal.entries) {
      if (entry.type !== 'deposit') continue;
      const effectiveDate =
        startOverride && entry.date < startOverride ? startOverride : entry.date;
      if (!earliest || effectiveDate < earliest) {
        earliest = effectiveDate;
      }
    }
  }

  return earliest;
}

/**
 * Carrega o cache local do CDI imediatamente (localStorage) e atualiza em segundo plano
 * junto ao Banco Central / BrasilAPI sempre que necessário.
 */
export function useCdiRates(
  goals: PiggyBankGoal[],
  fetchEvenWithoutYield = false
): UseCdiRatesResult {
  const [cdiCache, setCdiCache] = useState<CdiRatesCache | null>(() => loadCdiCache());
  const [status, setStatus] = useState<CdiSyncStatus>(() =>
    loadCdiCache() ? 'ready' : 'idle'
  );
  const [error, setError] = useState<string | null>(null);

  const hasYieldGoal = useMemo(
    () => goals.some((g) => Boolean(g.yieldConfig?.enabled)),
    [goals]
  );

  const earliestNeededDate = useMemo(() => getEarliestYieldDate(goals), [goals]);

  const runRefresh = useCallback(
    async (force: boolean) => {
      setStatus('loading');
      setError(null);
      const res = await refreshCdiCache({
        earliestNeededDate,
        force,
      });

      if (res.cache) {
        setCdiCache(res.cache);
        setStatus(res.error ? 'offline' : 'ready');
        setError(res.error ?? null);
      } else {
        setStatus('offline');
        setError(res.error ?? 'Sem conexão para buscar o CDI');
      }
    },
    [earliestNeededDate]
  );

  useEffect(() => {
    if (!hasYieldGoal && !fetchEvenWithoutYield) return;
    void runRefresh(false);
  }, [hasYieldGoal, fetchEvenWithoutYield, runRefresh]);

  const refreshNow = useCallback(async () => {
    await runRefresh(true);
  }, [runRefresh]);

  return {
    cdiCache,
    status,
    error,
    refreshNow,
  };
}
