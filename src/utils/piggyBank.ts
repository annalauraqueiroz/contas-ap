import { PiggyBankEntry, PiggyBankGoal, PiggyBankYieldTaxMode } from '../types/finance';
import {
  annualToDailyRatePct,
  CdiRatesCache,
  getLocalTodayIso,
  shiftIsoDateDays,
} from '../services/cdiService';

/**
 * Tabela oficial de IOF regressivo sobre rendimentos de renda fixa (Decreto 6.306/2007).
 * Índice = número de dias corridos desde o aporte (1 a 29). A partir do 30º dia é 0%.
 */
const IOF_PCT_BY_DAY = [
  0, // dia 0 (sem rendimento ainda)
  96, 93, 90, 86, 83, 80, 76, 73, 70, 66,
  63, 60, 56, 53, 50, 46, 43, 40, 36, 33,
  30, 26, 23, 20, 16, 13, 10, 6, 3,
] as const;

export function getIofRatePct(calendarDays: number): number {
  if (calendarDays <= 0 || calendarDays >= 30) return 0;
  return IOF_PCT_BY_DAY[calendarDays] ?? 0;
}

/**
 * Tabela regressiva de IR sobre renda fixa (CDB / RDB / Caixinhas).
 */
export function getIrRatePct(calendarDays: number): number {
  if (calendarDays <= 180) return 22.5;
  if (calendarDays <= 360) return 20.0;
  if (calendarDays <= 720) return 17.5;
  return 15.0;
}

export function diffCalendarDays(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 0;
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.max(0, Math.round((endUtc - startUtc) / 86400000));
}

function isWeekday(isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day !== 0 && day !== 6;
}

function round2(n: number): number {
  return Number((Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2));
}

export interface PiggyBankProgress {
  /** Saldo total atual da caixinha (principal + rendimento aplicado, conforme modo líquido/bruto) */
  balance: number;
  /** Saldo apenas dos depósitos menos retiradas (sem considerar rendimentos) */
  principalBalance: number;
  totalDeposited: number;
  totalWithdrawn: number;
  target: number | null;
  remaining: number | null;
  pct: number | null;
  isCompleted: boolean;
  /** Métricas de rendimento automático (CDI) */
  yieldEnabled: boolean;
  grossYield: number;
  estimatedIof: number;
  estimatedIr: number;
  estimatedTaxes: number;
  /** Rendimento efetivamente somado ao saldo (líquido se taxMode==='net', bruto se 'gross') */
  netYield: number;
  /** Estimativa de rendimento mensal (21 dias úteis) com base no saldo atual e CDI vigente */
  estimatedMonthlyYield: number;
  /** Última data útil aplicada no cálculo de rendimento (YYYY-MM-DD) */
  lastYieldDate: string | null;
}

export interface PiggyEvolutionPoint {
  id: string;
  date: string;
  label: string;
  balance: number;
  delta: number;
  type: 'deposit' | 'withdraw' | 'yield';
}

export function sortPiggyEntriesChronological(entries: PiggyBankEntry[]): PiggyBankEntry[] {
  return [...entries].sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    if (cmp !== 0) return cmp;
    // Na mesma data, processa depósitos antes de retiradas
    if (a.type === b.type) return 0;
    return a.type === 'deposit' ? -1 : 1;
  });
}

export function sortPiggyEntriesNewestFirst(entries: PiggyBankEntry[]): PiggyBankEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}

interface DepositLot {
  depositDate: string;
  principal: number;
  grossValue: number;
}

interface LotValuation {
  principal: number;
  grossValue: number;
  grossGain: number;
  iof: number;
  ir: number;
  netValue: number;
}

function evaluateLot(
  lot: DepositLot,
  evalDate: string,
  taxMode: PiggyBankYieldTaxMode
): LotValuation {
  const grossGain = Math.max(0, lot.grossValue - lot.principal);
  if (taxMode === 'gross' || grossGain <= 0) {
    return {
      principal: lot.principal,
      grossValue: lot.grossValue,
      grossGain,
      iof: 0,
      ir: 0,
      netValue: lot.grossValue,
    };
  }

  const days = diffCalendarDays(lot.depositDate, evalDate);
  const iof = grossGain * (getIofRatePct(days) / 100);
  const afterIof = Math.max(0, grossGain - iof);
  const ir = afterIof * (getIrRatePct(days) / 100);
  const netValue = lot.principal + grossGain - iof - ir;

  return {
    principal: lot.principal,
    grossValue: lot.grossValue,
    grossGain,
    iof,
    ir,
    netValue,
  };
}

function summarizeLots(
  lots: DepositLot[],
  evalDate: string,
  taxMode: PiggyBankYieldTaxMode
) {
  let principal = 0;
  let grossValue = 0;
  let grossYield = 0;
  let iof = 0;
  let ir = 0;
  let balance = 0;

  for (const lot of lots) {
    const v = evaluateLot(lot, evalDate, taxMode);
    principal += v.principal;
    grossValue += v.grossValue;
    grossYield += v.grossGain;
    iof += v.iof;
    ir += v.ir;
    balance += v.netValue;
  }

  return {
    principal,
    grossValue,
    grossYield,
    iof,
    ir,
    balance,
  };
}

function withdrawFifo(
  lots: DepositLot[],
  withdrawAmount: number,
  evalDate: string,
  taxMode: PiggyBankYieldTaxMode
): void {
  let remaining = withdrawAmount;

  while (remaining > 1e-6 && lots.length > 0) {
    const lot = lots[0];
    const valuation = evaluateLot(lot, evalDate, taxMode);
    const available = valuation.netValue;

    if (available <= remaining + 1e-6) {
      remaining -= available;
      lots.shift();
    } else {
      const fractionConsumed = remaining / available;
      const keepRatio = Math.max(0, 1 - fractionConsumed);
      lot.principal *= keepRatio;
      lot.grossValue *= keepRatio;
      remaining = 0;
    }
  }
}

/**
 * Monta o mapa ordenado de taxas diárias aplicáveis entre startIso (exclusivo) e endIso (inclusivo).
 * Dentro da janela coberta pelo BCB, usa estritamente os dias úteis oficiais da Série 12.
 * Fora dela (ex: fallback BrasilAPI ou período anterior offline), usa dias úteis seg-sex com a taxa conhecida.
 */
function buildApplicableDailyRates(
  firstEventDate: string,
  asOfDate: string,
  cdiCache?: CdiRatesCache | null
): Array<{ date: string; ratePct: number }> {
  if (!cdiCache || firstEventDate >= asOfDate) return [];

  const result: Array<{ date: string; ratePct: number }> = [];
  const hasBcbWindow =
    cdiCache.source === 'bcb' &&
    Boolean(cdiCache.earliestDateCovered) &&
    Boolean(cdiCache.latestRateDate) &&
    Object.keys(cdiCache.dailyRates).length > 0;

  const fallbackDaily =
    cdiCache.latestDailyRate > 0
      ? cdiCache.latestDailyRate
      : annualToDailyRatePct(cdiCache.annualRate);

  if (hasBcbWindow) {
    // 1. Se houver aportes anteriores à janela já baixada (ex: modo offline), preenche seg-sex com fallback
    if (firstEventDate < cdiCache.earliestDateCovered && fallbackDaily > 0) {
      let cursor = shiftIsoDateDays(firstEventDate, 1);
      while (cursor < cdiCache.earliestDateCovered && cursor <= asOfDate) {
        if (isWeekday(cursor)) {
          result.push({ date: cursor, ratePct: fallbackDaily });
        }
        cursor = shiftIsoDateDays(cursor, 1);
      }
    }

    // 2. Dentro da janela do BCB: usa estritamente as datas oficiais da Série 12 (exclui feriados automaticamente)
    const bcbDates = Object.keys(cdiCache.dailyRates).sort();
    for (const d of bcbDates) {
      if (d > firstEventDate && d <= asOfDate) {
        const rate = cdiCache.dailyRates[d];
        if (Number.isFinite(rate) && rate >= 0) {
          result.push({ date: d, ratePct: rate });
        }
      }
    }
    return result;
  }

  // Fallback quando só temos taxa anual (BrasilAPI sem série diária do BCB)
  if (fallbackDaily > 0) {
    let cursor = shiftIsoDateDays(firstEventDate, 1);
    while (cursor <= asOfDate) {
      if (isWeekday(cursor)) {
        result.push({ date: cursor, ratePct: fallbackDaily });
      }
      cursor = shiftIsoDateDays(cursor, 1);
    }
  }

  return result;
}

interface SimulationOutput {
  totalDeposited: number;
  totalWithdrawn: number;
  principalBalance: number;
  balance: number;
  grossYield: number;
  estimatedIof: number;
  estimatedIr: number;
  estimatedTaxes: number;
  netYield: number;
  estimatedMonthlyYield: number;
  lastYieldDate: string | null;
  series: PiggyEvolutionPoint[];
}

function simulatePiggyBank(
  goal: PiggyBankGoal,
  cdiCache?: CdiRatesCache | null,
  asOfDate: string = getLocalTodayIso()
): SimulationOutput {
  const ordered = sortPiggyEntriesChronological(goal.entries);

  let totalDeposited = 0;
  let totalWithdrawn = 0;
  for (const e of ordered) {
    if (e.type === 'deposit') totalDeposited += e.amount;
    else totalWithdrawn += e.amount;
  }

  const principalBalance = Math.max(0, round2(totalDeposited - totalWithdrawn));
  const yieldCfg = goal.yieldConfig;
  const yieldEnabled = Boolean(yieldCfg?.enabled && yieldCfg.cdiPercent > 0);

  // Sem rendimento ativo -> comportamento clássico determinístico
  if (!yieldEnabled || !yieldCfg) {
    let running = 0;
    const series: PiggyEvolutionPoint[] = ordered.map((e) => {
      const delta = e.type === 'deposit' ? e.amount : -e.amount;
      running = Math.max(0, round2(running + delta));
      return {
        id: e.id,
        date: e.date,
        label: formatShortBrDate(e.date),
        balance: running,
        delta,
        type: e.type,
      };
    });

    return {
      totalDeposited: round2(totalDeposited),
      totalWithdrawn: round2(totalWithdrawn),
      principalBalance,
      balance: principalBalance,
      grossYield: 0,
      estimatedIof: 0,
      estimatedIr: 0,
      estimatedTaxes: 0,
      netYield: 0,
      estimatedMonthlyYield: 0,
      lastYieldDate: null,
      series,
    };
  }

  const taxMode: PiggyBankYieldTaxMode = yieldCfg.taxMode === 'gross' ? 'gross' : 'net';
  const cdiFactorPct = yieldCfg.cdiPercent / 100;
  const startOverride =
    yieldCfg.startDate && /^\d{4}-\d{2}-\d{2}$/.test(yieldCfg.startDate)
      ? yieldCfg.startDate
      : undefined;

  // Determina a data mais antiga de onde os juros passam a incidir
  const firstEntryDate = ordered[0]?.date;
  const firstYieldBaseDate =
    firstEntryDate && startOverride
      ? startOverride > firstEntryDate
        ? startOverride
        : firstEntryDate
      : firstEntryDate;

  const dailyRates = firstYieldBaseDate
    ? buildApplicableDailyRates(firstYieldBaseDate, asOfDate, cdiCache)
    : [];

  // Mapa rápido de taxa diária por data
  const rateByDate = new Map<string, number>();
  for (const r of dailyRates) {
    rateByDate.set(r.date, r.ratePct);
  }

  // Agrupa entradas por data mantendo ordem original
  const entriesByDate = new Map<string, PiggyBankEntry[]>();
  for (const e of ordered) {
    const list = entriesByDate.get(e.date);
    if (list) list.push(e);
    else entriesByDate.set(e.date, [e]);
  }

  // Constrói timeline unificada de datas (entradas + startOverride + dias úteis do CDI)
  const timelineSet = new Set<string>();
  for (const e of ordered) timelineSet.add(e.date);
  for (const r of dailyRates) timelineSet.add(r.date);
  if (startOverride && firstEntryDate && startOverride <= asOfDate) {
    timelineSet.add(startOverride);
  }
  const timeline = Array.from(timelineSet).sort();

  const lots: DepositLot[] = [];
  const series: PiggyEvolutionPoint[] = [];
  let preStartBalance = 0;
  let consolidatedPreStart = !startOverride;
  let lastYieldDate: string | null = null;

  for (const currentDate of timeline) {
    // 1. Se chegamos em startOverride e ainda havia saldo pré-rendimento, consolida em 1 lote base
    if (!consolidatedPreStart && startOverride && currentDate >= startOverride) {
      consolidatedPreStart = true;
      if (preStartBalance > 1e-6) {
        lots.push({
          depositDate: startOverride,
          principal: preStartBalance,
          grossValue: preStartBalance,
        });
      }
    }

    // 2. Aplica o rendimento do dia útil aos lotes já existentes (D+1: depositDate < currentDate)
    const dayRatePct = rateByDate.get(currentDate);
    if (
      dayRatePct !== undefined &&
      consolidatedPreStart &&
      (!startOverride || currentDate > startOverride) &&
      lots.length > 0
    ) {
      const multiplier = 1 + (dayRatePct / 100) * cdiFactorPct;
      let appliedAny = false;
      for (const lot of lots) {
        if (lot.depositDate < currentDate) {
          lot.grossValue *= multiplier;
          appliedAny = true;
        }
      }
      if (appliedAny) {
        lastYieldDate = currentDate;
      }
    }

    // 3. Processa movimentações reais do usuário nesta data
    const dayEntries = entriesByDate.get(currentDate);
    if (dayEntries) {
      for (const entry of dayEntries) {
        if (!consolidatedPreStart && startOverride && currentDate < startOverride) {
          // Antes da data de início do rendimento, apenas soma/subtrai o saldo base
          const delta = entry.type === 'deposit' ? entry.amount : -entry.amount;
          preStartBalance = Math.max(0, preStartBalance + delta);
          series.push({
            id: entry.id,
            date: entry.date,
            label: formatShortBrDate(entry.date),
            balance: round2(preStartBalance),
            delta,
            type: entry.type,
          });
        } else {
          if (entry.type === 'deposit') {
            lots.push({
              depositDate: entry.date,
              principal: entry.amount,
              grossValue: entry.amount,
            });
          } else {
            withdrawFifo(lots, entry.amount, entry.date, taxMode);
          }

          const snap = summarizeLots(lots, entry.date, taxMode);
          series.push({
            id: entry.id,
            date: entry.date,
            label: formatShortBrDate(entry.date),
            balance: round2(Math.max(0, snap.balance)),
            delta: entry.type === 'deposit' ? entry.amount : -entry.amount,
            type: entry.type,
          });
        }
      }
    }
  }

  // Se startOverride está no futuro (ou depois de todos os eventos até asOfDate), ainda há saldo pré-start
  if (!consolidatedPreStart) {
    const bal = round2(Math.max(0, preStartBalance));
    return {
      totalDeposited: round2(totalDeposited),
      totalWithdrawn: round2(totalWithdrawn),
      principalBalance,
      balance: bal,
      grossYield: 0,
      estimatedIof: 0,
      estimatedIr: 0,
      estimatedTaxes: 0,
      netYield: 0,
      estimatedMonthlyYield: 0,
      lastYieldDate: null,
      series,
    };
  }

  const evalDate = lastYieldDate && lastYieldDate > asOfDate ? lastYieldDate : asOfDate;
  const finalSnap = summarizeLots(lots, evalDate, taxMode);
  const finalBalance = round2(Math.max(0, finalSnap.balance));
  const activePrincipal = round2(Math.max(0, finalSnap.principal));
  const grossYield = round2(Math.max(0, finalSnap.grossYield));
  const netYield = round2(Math.max(0, finalBalance - activePrincipal));
  const estimatedIof = round2(Math.max(0, finalSnap.iof));
  const estimatedTaxes =
    taxMode === 'gross' ? 0 : round2(Math.max(0, grossYield - netYield));
  const estimatedIr =
    taxMode === 'gross' ? 0 : round2(Math.max(0, estimatedTaxes - estimatedIof));

  // Adiciona ponto final de rendimento no gráfico se o saldo cresceu desde a última movimentação
  if (series.length > 0 && lastYieldDate) {
    const lastPoint = series[series.length - 1];
    const diff = round2(finalBalance - lastPoint.balance);
    if (lastYieldDate > lastPoint.date && Math.abs(diff) >= 0.01) {
      series.push({
        id: 'yield-latest',
        date: lastYieldDate,
        label: formatShortBrDate(lastYieldDate),
        balance: finalBalance,
        delta: diff,
        type: 'yield',
      });
    }
  }

  // Previsão de rendimento para os próximos 21 dias úteis (~1 mês) com o CDI atual
  let estimatedMonthlyYield = 0;
  const activeDailyRate =
    cdiCache && cdiCache.latestDailyRate > 0
      ? cdiCache.latestDailyRate
      : cdiCache && cdiCache.annualRate > 0
      ? annualToDailyRatePct(cdiCache.annualRate)
      : 0;

  if (finalBalance > 0 && activeDailyRate > 0) {
    const monthlyGross =
      finalBalance * (Math.pow(1 + (activeDailyRate / 100) * cdiFactorPct, 21) - 1);
    if (taxMode === 'gross') {
      estimatedMonthlyYield = round2(monthlyGross);
    } else {
      // Calcula alíquota média ponderada de IR dos lotes atuais (sem IOF na projeção mensal contínua)
      let weightedIrSum = 0;
      let totalWeight = 0;
      for (const lot of lots) {
        const daysInOneMonth = diffCalendarDays(lot.depositDate, evalDate) + 30;
        const irPct = getIrRatePct(daysInOneMonth);
        weightedIrSum += lot.grossValue * irPct;
        totalWeight += lot.grossValue;
      }
      const avgIrPct = totalWeight > 0 ? weightedIrSum / totalWeight : 22.5;
      estimatedMonthlyYield = round2(monthlyGross * (1 - avgIrPct / 100));
    }
  }

  return {
    totalDeposited: round2(totalDeposited),
    totalWithdrawn: round2(totalWithdrawn),
    principalBalance,
    balance: finalBalance,
    grossYield,
    estimatedIof,
    estimatedIr,
    estimatedTaxes,
    netYield,
    estimatedMonthlyYield,
    lastYieldDate,
    series,
  };
}

export function getEstimatedMonthlyNetRate(
  goal: PiggyBankGoal,
  cdiCache?: CdiRatesCache | null
): number {
  const cfg = goal.yieldConfig;
  if (!cfg?.enabled) return 0;

  const activeDailyRate =
    cdiCache && cdiCache.latestDailyRate > 0
      ? cdiCache.latestDailyRate
      : cdiCache && cdiCache.annualRate > 0
      ? annualToDailyRatePct(cdiCache.annualRate)
      : 0;
  if (activeDailyRate <= 0) return 0;

  const cdiFactorPct = Math.max(0, Number(cfg.cdiPercent) || 0) / 100;
  const monthlyGrossFactor = Math.pow(1 + (activeDailyRate / 100) * cdiFactorPct, 21) - 1;
  if (monthlyGrossFactor <= 0) return 0;

  return cfg.taxMode === 'gross' ? monthlyGrossFactor : monthlyGrossFactor * (1 - 0.225);
}

export function getPiggyBankProgress(
  goal: PiggyBankGoal,
  cdiCache?: CdiRatesCache | null,
  asOfDate?: string
): PiggyBankProgress {
  const sim = simulatePiggyBank(goal, cdiCache, asOfDate);
  const target =
    goal.mode === 'target' && goal.targetAmount && goal.targetAmount > 0
      ? goal.targetAmount
      : null;

  const yieldEnabled = Boolean(goal.yieldConfig?.enabled && goal.yieldConfig.cdiPercent > 0);

  if (target === null) {
    return {
      balance: sim.balance,
      principalBalance: sim.principalBalance,
      totalDeposited: sim.totalDeposited,
      totalWithdrawn: sim.totalWithdrawn,
      target: null,
      remaining: null,
      pct: null,
      isCompleted: false,
      yieldEnabled,
      grossYield: sim.grossYield,
      estimatedIof: sim.estimatedIof,
      estimatedIr: sim.estimatedIr,
      estimatedTaxes: sim.estimatedTaxes,
      netYield: sim.netYield,
      estimatedMonthlyYield: sim.estimatedMonthlyYield,
      lastYieldDate: sim.lastYieldDate,
    };
  }

  const remaining = Math.max(0, round2(target - sim.balance));
  const pct = Math.min(100, (sim.balance / target) * 100);
  const isCompleted = sim.balance >= target - 0.005;

  return {
    balance: sim.balance,
    principalBalance: sim.principalBalance,
    totalDeposited: sim.totalDeposited,
    totalWithdrawn: sim.totalWithdrawn,
    target,
    remaining,
    pct,
    isCompleted,
    yieldEnabled,
    grossYield: sim.grossYield,
    estimatedIof: sim.estimatedIof,
    estimatedIr: sim.estimatedIr,
    estimatedTaxes: sim.estimatedTaxes,
    netYield: sim.netYield,
    estimatedMonthlyYield: sim.estimatedMonthlyYield,
    lastYieldDate: sim.lastYieldDate,
  };
}

export function formatShortBrDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function formatFullBrDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0].slice(-2)}`;
}

export function buildPiggyEvolutionSeries(
  goal: PiggyBankGoal,
  cdiCache?: CdiRatesCache | null,
  asOfDate?: string
): PiggyEvolutionPoint[] {
  return simulatePiggyBank(goal, cdiCache, asOfDate).series;
}
