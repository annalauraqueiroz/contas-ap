import { CyclePreferences } from '../types/finance';

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const MONTH_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function parseMonthKey(monthKey: string): { year: number; monthIndex: number } {
  const [y, m] = monthKey.split('-').map(Number);
  return { year: y, monthIndex: (m || 1) - 1 };
}

export function makeMonthKey(year: number, monthIndex: number): string {
  const date = new Date(year, monthIndex, 1);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function addMonths(monthKey: string, delta: number): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return makeMonthKey(year, monthIndex + delta);
}

export function diffMonths(startMonth: string, targetMonth: string): number {
  const s = parseMonthKey(startMonth);
  const t = parseMonthKey(targetMonth);
  return (t.year - s.year) * 12 + (t.monthIndex - s.monthIndex);
}

export function formatMonthLabel(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function formatMonthShort(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return `${MONTH_SHORT[monthIndex]}/${String(year).slice(-2)}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return makeMonthKey(now.getFullYear(), now.getMonth());
}

export interface ResolvedCycleMonths {
  calendarMonth: string;
  /** Mês das contas que estão vencendo / sendo pagas com o salário atual */
  paymentMonth: string;
  /** Mês da fatura aberta onde caem novas compras no cartão hoje */
  openCardMonth: string;
  /** Mês inicial escolhido nas preferências do usuário */
  defaultMonth: string;
}

export function resolveCycleMonths(
  prefs: CyclePreferences,
  referenceDate: Date = new Date()
): ResolvedCycleMonths {
  const day = referenceDate.getDate();
  const calendarMonth = makeMonthKey(referenceDate.getFullYear(), referenceDate.getMonth());

  let paymentMonth: string;
  let openCardMonth: string;

  if (prefs.billsDueNextMonth) {
    paymentMonth = day >= prefs.payday ? addMonths(calendarMonth, 1) : calendarMonth;
    openCardMonth =
      day >= prefs.cardClosingDay
        ? addMonths(calendarMonth, 2)
        : addMonths(calendarMonth, 1);
  } else {
    paymentMonth = calendarMonth;
    openCardMonth =
      day >= prefs.cardClosingDay ? addMonths(calendarMonth, 1) : calendarMonth;
  }

  const defaultMonth =
    prefs.defaultLandingMode === 'payment' ? paymentMonth : openCardMonth;

  return {
    calendarMonth,
    paymentMonth,
    openCardMonth,
    defaultMonth,
  };
}

export interface DailySpendingInfo {
  dailyAmount: number;
  daysCount: number;
  label: string;
}

export function getDailySpendingInfo(
  monthKey: string,
  remainingBudget: number,
  prefs: CyclePreferences,
  openCardMonth: string,
  referenceDate: Date = new Date()
): DailySpendingInfo | null {
  if (remainingBudget <= 0) return null;

  const monthDelta = diffMonths(openCardMonth, monthKey);
  if (monthDelta < 0) return null; // Mês passado / já fechado para novos gastos

  if (monthDelta === 0) {
    const today = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate()
    );
    const closingDay = Math.max(1, Math.min(28, prefs.cardClosingDay));
    const nextClosing =
      today.getDate() >= closingDay
        ? new Date(today.getFullYear(), today.getMonth() + 1, closingDay)
        : new Date(today.getFullYear(), today.getMonth(), closingDay);

    const msPerDay = 1000 * 60 * 60 * 24;
    const daysRemaining = Math.max(
      1,
      Math.round((nextClosing.getTime() - today.getTime()) / msPerDay)
    );
    return {
      dailyAmount: remainingBudget / daysRemaining,
      daysCount: daysRemaining,
      label: `até dia ${String(closingDay).padStart(2, '0')}`,
    };
  }

  const { year, monthIndex } = parseMonthKey(monthKey);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return {
    dailyAmount: remainingBudget / daysInMonth,
    daysCount: daysInMonth,
    label: `média para ${daysInMonth} dias`,
  };
}
