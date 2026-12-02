import { PiggyBankEntry, PiggyBankGoal } from '../types/finance';

export interface PiggyBankProgress {
  balance: number;
  totalDeposited: number;
  totalWithdrawn: number;
  target: number | null;
  remaining: number | null;
  pct: number | null;
  isCompleted: boolean;
}

export interface PiggyEvolutionPoint {
  id: string;
  date: string;
  label: string;
  balance: number;
  delta: number;
  type: 'deposit' | 'withdraw';
}

export function sortPiggyEntriesChronological(entries: PiggyBankEntry[]): PiggyBankEntry[] {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date));
}

export function sortPiggyEntriesNewestFirst(entries: PiggyBankEntry[]): PiggyBankEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}

export function getPiggyBankProgress(goal: PiggyBankGoal): PiggyBankProgress {
  let totalDeposited = 0;
  let totalWithdrawn = 0;

  for (const e of goal.entries) {
    if (e.type === 'deposit') totalDeposited += e.amount;
    else totalWithdrawn += e.amount;
  }

  const balance = Math.max(0, Number((totalDeposited - totalWithdrawn).toFixed(2)));
  const target =
    goal.mode === 'target' && goal.targetAmount && goal.targetAmount > 0
      ? goal.targetAmount
      : null;

  if (target === null) {
    return {
      balance,
      totalDeposited,
      totalWithdrawn,
      target: null,
      remaining: null,
      pct: null,
      isCompleted: false,
    };
  }

  const remaining = Math.max(0, Number((target - balance).toFixed(2)));
  const pct = Math.min(100, (balance / target) * 100);
  const isCompleted = balance >= target - 0.005;

  return {
    balance,
    totalDeposited,
    totalWithdrawn,
    target,
    remaining,
    pct,
    isCompleted,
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

export function buildPiggyEvolutionSeries(goal: PiggyBankGoal): PiggyEvolutionPoint[] {
  const ordered = sortPiggyEntriesChronological(goal.entries);
  let running = 0;
  return ordered.map((e) => {
    const delta = e.type === 'deposit' ? e.amount : -e.amount;
    running = Math.max(0, Number((running + delta).toFixed(2)));
    return {
      id: e.id,
      date: e.date,
      label: formatShortBrDate(e.date),
      balance: running,
      delta,
      type: e.type,
    };
  });
}
