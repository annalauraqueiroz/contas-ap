import {
  CreditCard,
  FinanceState,
  FixedBill,
  IncomeEntry,
  IncomeSourceType,
  PiggyBankGoal,
  Transaction,
} from '../types/finance';
import { CdiRatesCache, getLocalTodayIso } from '../services/cdiService';
import { formatBRL } from './currency';
import { addMonths, diffMonths, formatMonthShort } from './date';
import { getTransactionPaymentLabel } from './installments';
import { getEstimatedMonthlyNetRate, getPiggyBankProgress } from './piggyBank';

export function getFixedBillFullAmount(bill: FixedBill, monthKey: string): number {
  if (Object.prototype.hasOwnProperty.call(bill.overridesByMonth, monthKey)) {
    return bill.overridesByMonth[monthKey];
  }
  return bill.defaultAmount;
}

export interface MonthlyTransactionInstance {
  transaction: Transaction;
  installmentIndex: number; // 1..installments
  installmentAmount: number;
  ownerPart: number;
  partnerPart: number;
}

export function getTransactionsForMonth(
  transactions: Transaction[],
  monthKey: string
): MonthlyTransactionInstance[] {
  const result: MonthlyTransactionInstance[] = [];
  for (const tx of transactions) {
    const offset = diffMonths(tx.startMonth, monthKey);

    if (tx.isRecurring) {
      const withinEnd = !tx.endMonth || diffMonths(monthKey, tx.endMonth) >= 0;
      if (offset >= 0 && withinEnd) {
        const installmentAmount = tx.totalAmount;
        const partnerPart = installmentAmount * (tx.partnerSharePct / 100);
        const ownerPart = installmentAmount - partnerPart;
        result.push({
          transaction: tx,
          installmentIndex: 1,
          installmentAmount,
          ownerPart,
          partnerPart,
        });
      }
      continue;
    }

    if (offset >= 0 && offset < tx.installments) {
      const installmentAmount = tx.totalAmount / tx.installments;
      const partnerPart = installmentAmount * (tx.partnerSharePct / 100);
      const ownerPart = installmentAmount - partnerPart;
      result.push({
        transaction: tx,
        installmentIndex: offset + 1,
        installmentAmount,
        ownerPart,
        partnerPart,
      });
    }
  }
  return result;
}

export interface CardFixedBillCharge {
  bill: FixedBill;
  sourceMonthKey: string;
  fullAmount: number;
  ownerPart: number;
  partnerPart: number;
}

export interface CardMonthSummary {
  card: CreditCard;
  baseAmount: number;
  includedInBaseTotal: number;
  effectiveBaseAmount: number;
  newPurchasesTotal: number;
  fixedBillsOnCardTotal: number;
  invoiceTotal: number;
  partnerShareInCard: number;
  ownerNetInCard: number;
  isPaid: boolean;
  items: MonthlyTransactionInstance[];
  fixedBillCharges: CardFixedBillCharge[];
}

export interface SplitLineItem {
  id: string;
  transactionId?: string;
  label: string;
  subtitle: string;
  fullAmount: number;
  shareAmount: number;
  sourceType: 'fixed' | 'card' | 'cash';
  isReserve?: boolean;
  isRecurring?: boolean;
  cardLabel?: string;
  installmentLabel?: string;
  endMonth?: string;
  remainingInstallments?: number;
}

export interface MonthlyIncomeInstance {
  income: IncomeEntry;
  installmentIndex: number; // 1..installments
  amount: number;
  endMonth?: string;
  isReceived: boolean;
}

export function getIncomesForMonth(
  incomes: IncomeEntry[],
  monthKey: string
): MonthlyIncomeInstance[] {
  const result: MonthlyIncomeInstance[] = [];
  for (const inc of incomes) {
    const offset = diffMonths(inc.startMonth, monthKey);
    const isReceived = Boolean(inc.receivedMonths?.[monthKey]);

    if (inc.isRecurring) {
      const withinEnd = !inc.endMonth || diffMonths(monthKey, inc.endMonth) >= 0;
      if (offset >= 0 && withinEnd) {
        result.push({
          income: inc,
          installmentIndex: 1,
          amount: inc.totalAmount,
          endMonth: inc.endMonth,
          isReceived,
        });
      }
      continue;
    }

    if (offset >= 0 && offset < inc.installments) {
      result.push({
        income: inc,
        installmentIndex: offset + 1,
        amount: inc.totalAmount / inc.installments,
        endMonth: addMonths(inc.startMonth, Math.max(0, inc.installments - 1)),
        isReceived,
      });
    }
  }
  return result;
}

export interface FixedBillMonthBreakdown {
  bill: FixedBill;
  fullAmount: number;
  ownerBudgetAmount: number;
  partnerShareAmount: number;
  isPaid: boolean;
  paidOnCardName?: string;
  targetInvoiceMonth?: string;
}

export interface MonthSummary {
  monthKey: string;
  incomeSource: IncomeSourceType;
  linkedPiggyBankName?: string;
  linkedPiggyBankCurrentBalance?: number;
  linkedPiggyBankEstimatedYield?: number;
  salary: number;
  extraIncome: number;
  monthlyIncomes: MonthlyIncomeInstance[];
  scheduledIncomesTotal: number;
  partnerOwesOwner: number;
  ownerOwesPartner: number;
  netOwnerToPartner: number;
  partnerOwesItems: SplitLineItem[];
  ownerOwesItems: SplitLineItem[];
  cardSummaries: CardMonthSummary[];
  totalCardsInvoice: number;
  ownerCashExpensesTotal: number;
  fixedBillsBreakdown: FixedBillMonthBreakdown[];
  fixedNonReserveTotal: number;
  reserveTotal: number;
  personalReserveTotal: number;
  sharedReserveTotal: number;
  totalOutflowsGross: number;
  totalInflowsGross: number;
  remainingBudget: number;
  committedPct: number;
  freeBudgetTotal: number;
  freeBudgetUsed: number;
  freeBudgetUsedPct: number;
  payableCount: number;
  paidCount: number;
  paidAmount: number;
  totalPayableAmount: number;
  remainingToPayAmount: number;
}

function sumAutoWithdrawnForMonth(goal: PiggyBankGoal, monthKey: string): number {
  let sum = 0;
  for (const entry of goal.entries) {
    if (entry.type === 'withdraw' && entry.linkedMonthKey === monthKey) {
      sum += entry.amount;
    }
  }
  return Number(sum.toFixed(2));
}

function calculateMonthSummaryCore(
  state: FinanceState,
  monthKey: string,
  salaryOverride?: number,
  extraIncomeOverride?: number
): MonthSummary {
  const ownerName = state.profile.ownerName || 'Você';
  const partnerName = state.profile.partnerName || 'Parceiro(a)';
  const hasPartner = state.profile.hasPartner;

  const salary =
    salaryOverride !== undefined
      ? salaryOverride
      : Object.prototype.hasOwnProperty.call(state.salaryByMonth, monthKey)
      ? state.salaryByMonth[monthKey]
      : state.defaultSalary;
  const extraIncome =
    extraIncomeOverride !== undefined
      ? extraIncomeOverride
      : state.extraIncomeByMonth[monthKey] ?? 0;

  const monthlyIncomes = getIncomesForMonth(state.incomes || [], monthKey);
  const scheduledIncomesTotal = monthlyIncomes.reduce((sum, i) => sum + i.amount, 0);

  const monthTxs = getTransactionsForMonth(state.transactions, monthKey);

  // 1. Contas fixas & Reserva
  const partnerOwesItems: SplitLineItem[] = [];
  const ownerOwesItems: SplitLineItem[] = [];

  let fixedNonReserveTotal = 0;
  let reserveTotal = 0;
  let personalReserveTotal = 0;
  let sharedReserveTotal = 0;

  const fixedBillsBreakdown: FixedBillMonthBreakdown[] = state.fixedBills.map((bill) => {
    const fullAmount = getFixedBillFullAmount(bill, monthKey);
    const isPaid = Boolean(bill.paidMonths[monthKey]);
    const isReserve = bill.kind === 'reserve';

    const linkedCard =
      (bill.paidBy === 'owner' || !hasPartner) &&
      bill.paymentMethod === 'card' &&
      bill.cardId
        ? state.cards.find((c) => c.id === bill.cardId)
        : undefined;

    const isPaidViaCard = Boolean(linkedCard);
    const cardOffset = bill.cardInvoiceOffset ?? 1;
    const targetInvoiceMonth = isPaidViaCard ? addMonths(monthKey, cardOffset) : undefined;

    let ownerBudgetAmount = 0;
    let partnerShareAmount = 0;

    if (isPaidViaCard) {
      ownerBudgetAmount = fullAmount;
      if (hasPartner && bill.splitType === 'shared' && fullAmount > 0) {
        partnerShareAmount = fullAmount * ((100 - bill.ownerSharePct) / 100);
      }
    } else if (bill.paidBy === 'owner' || !hasPartner) {
      ownerBudgetAmount = fullAmount;
      if (hasPartner && bill.splitType === 'shared' && fullAmount > 0) {
        const partnerPct = 100 - bill.ownerSharePct;
        partnerShareAmount = fullAmount * (partnerPct / 100);
        if (partnerShareAmount > 0) {
          partnerOwesItems.push({
            id: `fixed-${bill.id}`,
            label: bill.name,
            subtitle: `${isReserve ? 'Reserva' : 'Conta'} cheia ${formatBRL(fullAmount)} (${partnerPct}% ${partnerName})`,
            fullAmount,
            shareAmount: partnerShareAmount,
            sourceType: 'fixed',
            isReserve,
          });
        }
      }
    } else {
      ownerBudgetAmount =
        bill.splitType === 'shared' ? fullAmount * (bill.ownerSharePct / 100) : 0;
      if (ownerBudgetAmount > 0) {
        ownerOwesItems.push({
          id: `fixed-${bill.id}`,
          label: bill.name,
          subtitle: `${partnerName} ${isReserve ? 'guarda' : 'paga'} ${formatBRL(fullAmount)} (${bill.ownerSharePct}% ${ownerName})`,
          fullAmount,
          shareAmount: ownerBudgetAmount,
          sourceType: 'fixed',
          isReserve,
        });
      }
    }

    if (!isPaidViaCard) {
      if (isReserve) {
        reserveTotal += ownerBudgetAmount;
        if (hasPartner && bill.splitType === 'shared') {
          const ownerNetReserve =
            bill.paidBy === 'owner' ? fullAmount - partnerShareAmount : ownerBudgetAmount;
          sharedReserveTotal += ownerNetReserve;
        } else {
          personalReserveTotal += ownerBudgetAmount;
        }
      } else {
        fixedNonReserveTotal += ownerBudgetAmount;
      }
    }

    return {
      bill,
      fullAmount,
      ownerBudgetAmount,
      partnerShareAmount,
      isPaid,
      paidOnCardName: linkedCard?.name,
      targetInvoiceMonth,
    };
  });

  // 2. Cartões de Crédito do titular (incluindo contas fixas pagas no cartão)
  const cardSummaries: CardMonthSummary[] = state.cards.map((card) => {
    const baseAmount = card.baseStatementByMonth[monthKey] ?? 0;
    const cardItems = monthTxs.filter(
      (item) =>
        item.transaction.paymentMethod === 'card' &&
        item.transaction.cardId === card.id &&
        item.transaction.paidBy === 'owner'
    );

    const fixedBillCharges: CardFixedBillCharge[] = [];
    for (const bill of state.fixedBills) {
      if (
        (bill.paidBy === 'owner' || !hasPartner) &&
        bill.paymentMethod === 'card' &&
        bill.cardId === card.id
      ) {
        const offset = bill.cardInvoiceOffset ?? 1;
        const sourceMonthKey = addMonths(monthKey, -offset);
        const fullAmount = getFixedBillFullAmount(bill, sourceMonthKey);
        if (fullAmount > 0) {
          const partnerPct =
            hasPartner && bill.splitType === 'shared' ? 100 - bill.ownerSharePct : 0;
          const partnerPart = fullAmount * (partnerPct / 100);
          const ownerPart = fullAmount - partnerPart;
          fixedBillCharges.push({
            bill,
            sourceMonthKey,
            fullAmount,
            ownerPart,
            partnerPart,
          });

          if (hasPartner && partnerPart > 0) {
            partnerOwesItems.push({
              id: `fixed-${bill.id}`,
              label: bill.name,
              subtitle: `${card.name} · Conta fixa (ref. ${formatMonthShort(sourceMonthKey)}) · ${partnerPct}% ${partnerName}`,
              fullAmount,
              shareAmount: partnerPart,
              sourceType: 'card',
              isReserve: bill.kind === 'reserve',
              cardLabel: card.name,
            });
          }

          if (bill.kind === 'reserve') {
            if (hasPartner && bill.splitType === 'shared') {
              sharedReserveTotal += ownerPart;
            } else {
              personalReserveTotal += ownerPart;
            }
          }
        }
      }
    }

    const includedInBaseTotal = cardItems
      .filter((item) => item.transaction.includedInImportedStatement)
      .reduce((sum, item) => sum + item.installmentAmount, 0);

    const newPurchasesTotal = cardItems
      .filter((item) => !item.transaction.includedInImportedStatement)
      .reduce((sum, item) => sum + item.installmentAmount, 0);

    const fixedBillsOnCardTotal = fixedBillCharges.reduce((sum, c) => sum + c.fullAmount, 0);

    const effectiveBaseAmount = baseAmount > 0 ? baseAmount : includedInBaseTotal;
    const invoiceTotal = effectiveBaseAmount + newPurchasesTotal + fixedBillsOnCardTotal;
    const partnerShareInCard = hasPartner
      ? cardItems.reduce((sum, item) => sum + item.partnerPart, 0) +
        fixedBillCharges.reduce((sum, c) => sum + c.partnerPart, 0)
      : 0;
    const ownerNetInCard = Math.max(0, invoiceTotal - partnerShareInCard);
    const isPaid = Boolean(card.paidMonths?.[monthKey]);

    return {
      card,
      baseAmount,
      includedInBaseTotal,
      effectiveBaseAmount,
      newPurchasesTotal,
      fixedBillsOnCardTotal,
      invoiceTotal,
      partnerShareInCard,
      ownerNetInCard,
      isPaid,
      items: cardItems,
      fixedBillCharges,
    };
  });

  const totalCardsInvoice = cardSummaries.reduce((sum, c) => sum + c.invoiceTotal, 0);

  // 3. Compras avulsas e compras compartilhadas
  let ownerCashExpensesTotal = 0;

  for (const item of monthTxs) {
    const tx = item.transaction;
    const isRec = Boolean(tx.isRecurring);
    const endMonth = isRec
      ? tx.endMonth
      : addMonths(tx.startMonth, Math.max(0, tx.installments - 1));
    const remainingInstallments = isRec ? 0 : tx.installments - item.installmentIndex;
    const installmentLabel = isRec
      ? 'Assinatura mensal'
      : tx.installments > 1
      ? `Parcela ${item.installmentIndex}/${tx.installments}`
      : 'À vista';
    const untilSuffix =
      !isRec && tx.installments > 1 && endMonth
        ? ` · até ${formatMonthShort(endMonth)}`
        : isRec && tx.endMonth
        ? ` · até ${formatMonthShort(tx.endMonth)}`
        : '';

    const cardLabel = getTransactionPaymentLabel(tx, state.cards, partnerName);

    if (tx.paidBy === 'owner') {
      if (tx.paymentMethod === 'cash') {
        ownerCashExpensesTotal += item.installmentAmount;
      }
      if (hasPartner && item.partnerPart > 0) {
        partnerOwesItems.push({
          id: `tx-${tx.id}-${item.installmentIndex}`,
          transactionId: tx.id,
          label: tx.description,
          subtitle: `${cardLabel} · ${installmentLabel}${untilSuffix} (${tx.partnerSharePct}% ${partnerName})`,
          fullAmount: item.installmentAmount,
          shareAmount: item.partnerPart,
          sourceType: tx.paymentMethod,
          isRecurring: isRec,
          cardLabel,
          installmentLabel:
            !isRec && tx.installments > 1
              ? `${item.installmentIndex}/${tx.installments}`
              : undefined,
          endMonth: !isRec && tx.installments > 1 ? endMonth : undefined,
          remainingInstallments:
            !isRec && tx.installments > 1 ? remainingInstallments : undefined,
        });
      }
    } else if (hasPartner && item.ownerPart > 0) {
      ownerOwesItems.push({
        id: `tx-${tx.id}-${item.installmentIndex}`,
        transactionId: tx.id,
        label: tx.description,
        subtitle: `${cardLabel} · ${installmentLabel}${untilSuffix} (${100 - tx.partnerSharePct}% ${ownerName})`,
        fullAmount: item.installmentAmount,
        shareAmount: item.ownerPart,
        sourceType: tx.paymentMethod,
        isRecurring: isRec,
        cardLabel,
        installmentLabel:
          !isRec && tx.installments > 1
            ? `${item.installmentIndex}/${tx.installments}`
            : undefined,
        endMonth: !isRec && tx.installments > 1 ? endMonth : undefined,
        remainingInstallments:
          !isRec && tx.installments > 1 ? remainingInstallments : undefined,
      });
    }
  }

  const ownerPartOfPartnerPurchases = hasPartner
    ? monthTxs
        .filter((i) => i.transaction.paidBy === 'partner')
        .reduce((sum, i) => sum + i.ownerPart, 0)
    : 0;

  const partnerOwesOwner = partnerOwesItems.reduce((sum, i) => sum + i.shareAmount, 0);
  const ownerOwesPartner = ownerOwesItems.reduce((sum, i) => sum + i.shareAmount, 0);
  const netOwnerToPartner = ownerOwesPartner - partnerOwesOwner;

  const totalOutflowsGross =
    fixedNonReserveTotal +
    reserveTotal +
    totalCardsInvoice +
    ownerCashExpensesTotal +
    ownerPartOfPartnerPurchases;

  const totalInflowsGross =
    salary + extraIncome + scheduledIncomesTotal + partnerOwesOwner;
  const remainingBudget = totalInflowsGross - totalOutflowsGross;
  const committedPct =
    totalInflowsGross > 0 ? Math.min(100, (totalOutflowsGross / totalInflowsGross) * 100) : 0;

  // Orçamento livre do mês = Renda (salário + extras + receitas agendadas) - Contas Fixas líquidas - Reservas líquidas
  let fixedAndReserveOwnerNet = 0;
  for (const fb of fixedBillsBreakdown) {
    if (fb.paidOnCardName) continue;
    const netOwner =
      fb.bill.paidBy === 'owner'
        ? Math.max(0, fb.fullAmount - fb.partnerShareAmount)
        : fb.ownerBudgetAmount;
    fixedAndReserveOwnerNet += netOwner;
  }
  for (const cs of cardSummaries) {
    for (const fbc of cs.fixedBillCharges) {
      fixedAndReserveOwnerNet += fbc.ownerPart;
    }
  }

  const freeBudgetTotal = Math.max(
    0,
    salary + extraIncome + scheduledIncomesTotal - fixedAndReserveOwnerNet
  );
  const freeBudgetUsed = Math.max(0, freeBudgetTotal - remainingBudget);
  const freeBudgetUsedPct =
    freeBudgetTotal > 0
      ? Math.min(100, Math.max(0, (freeBudgetUsed / freeBudgetTotal) * 100))
      : remainingBudget < 0
      ? 100
      : 0;

  // Controle de itens pagos vs pendentes no mês
  let payableCount = 0;
  let paidCount = 0;
  let paidAmount = 0;
  let remainingToPayAmount = 0;

  for (const fb of fixedBillsBreakdown) {
    if (fb.paidOnCardName) continue;
    if (fb.ownerBudgetAmount > 0) {
      payableCount += 1;
      if (fb.isPaid) {
        paidCount += 1;
        paidAmount += fb.ownerBudgetAmount;
      } else {
        remainingToPayAmount += fb.ownerBudgetAmount;
      }
    }
  }

  for (const cs of cardSummaries) {
    if (cs.invoiceTotal > 0) {
      payableCount += 1;
      if (cs.isPaid) {
        paidCount += 1;
        paidAmount += cs.invoiceTotal;
      } else {
        remainingToPayAmount += cs.invoiceTotal;
      }
    }
  }

  const totalPayableAmount = paidAmount + remainingToPayAmount;

  return {
    monthKey,
    incomeSource: 'salary',
    salary,
    extraIncome,
    monthlyIncomes,
    scheduledIncomesTotal,
    partnerOwesOwner,
    ownerOwesPartner,
    netOwnerToPartner,
    partnerOwesItems,
    ownerOwesItems,
    cardSummaries,
    totalCardsInvoice,
    ownerCashExpensesTotal,
    fixedBillsBreakdown,
    fixedNonReserveTotal,
    reserveTotal,
    personalReserveTotal,
    sharedReserveTotal,
    totalOutflowsGross,
    totalInflowsGross,
    remainingBudget,
    committedPct,
    freeBudgetTotal,
    freeBudgetUsed,
    freeBudgetUsedPct,
    payableCount,
    paidCount,
    paidAmount,
    totalPayableAmount,
    remainingToPayAmount,
  };
}

export function calculateMonthSummary(
  state: FinanceState,
  monthKey: string,
  cdiCache?: CdiRatesCache | null
): MonthSummary {
  const linkedPiggy =
    state.incomeSource === 'piggy_bank' && state.incomePiggyBankId
      ? (state.piggyBanks || []).find((g) => g.id === state.incomePiggyBankId)
      : undefined;

  if (!linkedPiggy) {
    return calculateMonthSummaryCore(state, monthKey);
  }

  const anchorMonthKey = getLocalTodayIso().slice(0, 7);
  const progress = getPiggyBankProgress(linkedPiggy, cdiCache);
  const monthlyRate =
    progress.balance > 0 && progress.estimatedMonthlyYield > 0
      ? progress.estimatedMonthlyYield / progress.balance
      : getEstimatedMonthlyNetRate(linkedPiggy, cdiCache);

  const monthDelta = diffMonths(anchorMonthKey, monthKey);

  // Meses passados: usa histórico salvo (ou 0) sem distorcer com saldo de hoje
  if (monthDelta < 0) {
    const pastSalary = state.salaryByMonth[monthKey] ?? 0;
    return {
      ...calculateMonthSummaryCore(state, monthKey, pastSalary, 0),
      incomeSource: 'piggy_bank',
      linkedPiggyBankName: linkedPiggy.name,
      linkedPiggyBankCurrentBalance: progress.balance,
      linkedPiggyBankEstimatedYield: progress.netYield,
    };
  }

  // Mês atual (âncora): saldo real com CDI + retiradas automáticas já feitas neste mês
  // (evita contar em dobro contas/Pix que já foram abatidos da caixinha e constam nas saídas do mês)
  const anchorAutoWithdrawn = sumAutoWithdrawnForMonth(linkedPiggy, anchorMonthKey);
  const anchorStartingBalance = Number((progress.balance + anchorAutoWithdrawn).toFixed(2));
  const anchorSummary = calculateMonthSummaryCore(
    state,
    anchorMonthKey,
    anchorStartingBalance,
    0
  );

  if (monthDelta === 0) {
    return {
      ...anchorSummary,
      incomeSource: 'piggy_bank',
      linkedPiggyBankName: linkedPiggy.name,
      linkedPiggyBankCurrentBalance: progress.balance,
      linkedPiggyBankEstimatedYield: progress.netYield,
    };
  }

  // Meses futuros: saldo acumulado mês a mês (sobra do mês anterior + rendimento CDI estimado)
  const steps = Math.min(monthDelta, 36);
  let rollingBalance = anchorSummary.remainingBudget;
  let lastSummary = anchorSummary;
  let lastEstimatedYield = 0;

  for (let step = 1; step <= steps; step += 1) {
    const stepMonthKey = addMonths(anchorMonthKey, step);
    const yieldForMonth =
      rollingBalance > 0 ? Number((rollingBalance * monthlyRate).toFixed(2)) : 0;
    const autoWithdrawnStep = sumAutoWithdrawnForMonth(linkedPiggy, stepMonthKey);
    const startingForStep = Number(
      (rollingBalance + yieldForMonth + autoWithdrawnStep).toFixed(2)
    );
    lastSummary = calculateMonthSummaryCore(state, stepMonthKey, startingForStep, 0);
    rollingBalance = lastSummary.remainingBudget;
    lastEstimatedYield = yieldForMonth;
  }

  return {
    ...lastSummary,
    incomeSource: 'piggy_bank',
    linkedPiggyBankName: linkedPiggy.name,
    linkedPiggyBankCurrentBalance: Math.max(0, Number(rollingBalance.toFixed(2))),
    linkedPiggyBankEstimatedYield: lastEstimatedYield,
  };
}
