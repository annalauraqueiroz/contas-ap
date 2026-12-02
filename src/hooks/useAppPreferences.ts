import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppTheme, CyclePreferences } from '../types/finance';
import {
  applyThemeToDocument,
  DEFAULT_CYCLE_PREFS,
  loadCyclePreferences,
  loadTheme,
  saveCyclePreferences,
  saveTheme,
} from '../services/storage';
import { resolveCycleMonths } from '../utils/date';

/**
 * Gerencia preferências locais do aplicativo: tema visual e ciclo de virada do mês.
 */
export function useAppPreferences() {
  const [theme, setTheme] = useState<AppTheme>(() => loadTheme());
  const [cyclePrefs, setCyclePrefs] = useState<CyclePreferences>(() => loadCyclePreferences());

  useEffect(() => {
    applyThemeToDocument(theme);
    saveTheme(theme);
  }, [theme]);

  const cycle = useMemo(() => resolveCycleMonths(cyclePrefs), [cyclePrefs]);

  const updateCyclePrefs = useCallback((prefs: CyclePreferences) => {
    saveCyclePreferences(prefs);
    setCyclePrefs(prefs);
    return resolveCycleMonths(prefs);
  }, []);

  const resetCyclePrefs = useCallback(() => {
    const fresh = { ...DEFAULT_CYCLE_PREFS };
    setCyclePrefs(fresh);
    return resolveCycleMonths(fresh);
  }, []);

  return {
    theme,
    setTheme,
    cyclePrefs,
    cycle,
    updateCyclePrefs,
    resetCyclePrefs,
  };
}
