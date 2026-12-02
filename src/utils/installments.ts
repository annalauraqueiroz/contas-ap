import { CreditCard, ProfileSettings, Transaction } from '../types/finance';
import { addMonths, diffMonths } from './date';

export function getTransactionPaymentLabel(
  tx: Transaction,
  cards: CreditCard[],
  partnerName: string
): string {
  if (tx.paidBy === 'owner') {
    if (tx.paymentMethod === 'card') {
      return cards.find((c) => c.id === tx.cardId)?.name ?? 'Cartão';
    }
    return 'Pix / Débito';
  }
  if (tx.paymentMethod === 'card') {
    return tx.externalCardName?.trim() || `Cartão de ${partnerName}`;
  }
  return `Pix / Débito ${partnerName}`;
}

export interface InstallmentPlanItem {
  tx: Transaction;
  endMonth: string;
  monthsSinceEnd: number;
  isActive: boolean;
  isFinished: boolean;
  isFuture: boolean;
  currentParcel: number;
  remainingCount: number;
  monthlyFull: number;
  monthlyOwner: number;
  monthlyPartner: number;
  remainingAfterThisMonthOwner: number;
  remainingIncludingThisMonthOwner: number;
  isShared: boolean;
  ownerPct: number;
  partnerPct: number;
  cardLabel: string;
}

export function buildInstallmentPlans(params: {
  transactions: Transaction[];
  cards: CreditCard[];
  monthKey: string;
  profile: ProfileSettings;
  mode: 'owner' | 'shared';
}): InstallmentPlanItem[] {
  const { transactions, cards, monthKey, profile, mode } = params;
  const hasPartner = profile.hasPartner;
  const partnerName = profile.partnerName || 'Parceiro(a)';

  return transactions
    .filter((tx) => {
      if (tx.isRecurring || tx.installments <= 1) return false;
      if (mode === 'shared') {
        return tx.splitType !== 'personal';
      }
      const ownerPct = hasPartner ? 100 - tx.partnerSharePct : 100;
      return ownerPct > 0;
    })
    .map((tx): InstallmentPlanItem => {
      const endMonth = addMonths(tx.startMonth, tx.installments - 1);
      const offset = diffMonths(tx.startMonth, monthKey);
      const monthsSinceEnd = diffMonths(endMonth, monthKey);
      const isActive = offset >= 0 && offset < tx.installments;
      const isFinished = offset >= tx.installments;
      const isFuture = offset < 0;
      const currentParcel = isActive ? offset + 1 : isFinished ? tx.installments : 0;
      const remainingCount = isActive
        ? tx.installments - currentParcel
        : isFinished
        ? 0
        : tx.installments;

      const isShared = hasPartner && tx.splitType !== 'personal';
      const partnerPct = isShared ? tx.partnerSharePct : 0;
      const ownerPct = 100 - partnerPct;
      const monthlyFull = tx.totalAmount / tx.installments;
      const monthlyOwner = monthlyFull * (ownerPct / 100);
      const monthlyPartner = monthlyFull * (partnerPct / 100);
      const remainingAfterThisMonthOwner = remainingCount * monthlyOwner;
      const remainingIncludingThisMonthOwner =
        (isActive ? remainingCount + 1 : remainingCount) * monthlyOwner;

      return {
        tx,
        endMonth,
        monthsSinceEnd,
        isActive,
        isFinished,
        isFuture,
        currentParcel,
        remainingCount,
        monthlyFull,
        monthlyOwner,
        monthlyPartner,
        remainingAfterThisMonthOwner,
        remainingIncludingThisMonthOwner,
        isShared,
        ownerPct,
        partnerPct,
        cardLabel: getTransactionPaymentLabel(tx, cards, partnerName),
      };
    })
    .sort((a, b) => {
      const rank = (p: InstallmentPlanItem) => (p.isActive ? 0 : p.isFuture ? 1 : 2);
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;

      if (ra <= 1) {
        if (a.remainingCount !== b.remainingCount) return a.remainingCount - b.remainingCount;
        const byEnd = a.endMonth.localeCompare(b.endMonth);
        if (byEnd !== 0) return byEnd;
        return mode === 'shared'
          ? b.monthlyFull - a.monthlyFull
          : b.monthlyOwner - a.monthlyOwner;
      }

      return b.endMonth.localeCompare(a.endMonth);
    });
}
