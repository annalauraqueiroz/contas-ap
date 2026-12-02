export type BudgetZone = 'safe' | 'attention' | 'warning' | 'critical' | 'over';

export interface BudgetZoneThresholds {
  attentionAt: number;
  warningAt: number;
  criticalAt: number;
}

/**
 * Calcula automaticamente os 3 cortes das faixas de alerta a partir de um único valor X:
 * - Amarelo (Atenção): <= 1,5 × X
 * - Laranja (Dar uma segurada): <= 1 × X
 * - Vermelho (Crítico): <= 0,5 × X
 */
export function getBudgetZoneThresholds(warningThreshold: number): BudgetZoneThresholds {
  const base = Math.max(0, warningThreshold);
  return {
    attentionAt: base * 1.5,
    warningAt: base,
    criticalAt: base * 0.5,
  };
}

/**
 * Determina a faixa atual do orçamento livre (usando o limite em R$ quando configurado,
 * ou fallback percentual 50% / 80% / 95% quando o alerta em R$ está desativado).
 */
export function resolveBudgetZone(
  remainingBudget: number,
  freeBudgetUsedPct: number,
  warningThreshold: number
): BudgetZone {
  if (remainingBudget < 0) return 'over';

  if (warningThreshold > 0) {
    const { attentionAt, warningAt, criticalAt } = getBudgetZoneThresholds(warningThreshold);
    if (remainingBudget <= criticalAt) return 'critical';
    if (remainingBudget <= warningAt) return 'warning';
    if (remainingBudget <= attentionAt) return 'attention';
    return 'safe';
  }

  if (freeBudgetUsedPct >= 95) return 'critical';
  if (freeBudgetUsedPct >= 80) return 'warning';
  if (freeBudgetUsedPct >= 50) return 'attention';
  return 'safe';
}

/**
 * Retorna a posição percentual (0..100) do tracinho indicador de warningThreshold na barra do orçamento livre.
 */
export function getWarningMarkerPercent(
  freeBudgetTotal: number,
  warningThreshold: number
): number | null {
  if (warningThreshold <= 0 || freeBudgetTotal <= 0 || warningThreshold >= freeBudgetTotal) {
    return null;
  }
  return ((freeBudgetTotal - warningThreshold) / freeBudgetTotal) * 100;
}
