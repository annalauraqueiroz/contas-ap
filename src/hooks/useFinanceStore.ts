import { useCallback, useEffect, useState } from 'react';
import {
  CreditCard,
  FinanceState,
  FixedBillKind,
  IncomeEntry,
  IncomeSourceType,
  PersonRole,
  PiggyBankEntry,
  PiggyBankMode,
  PiggyBankYieldConfig,
  ProfileSettings,
  Transaction,
} from '../types/finance';
import { createDemoState, createEmptyState } from '../data/templates';
import { getLocalTodayIso } from '../services/cdiService';
import { loadLocalState, saveLocalState } from '../services/storage';
import { calculateMonthSummary } from '../utils/summary';

function upsertLinkedPiggyWithdraw(
  piggyBanks: FinanceState['piggyBanks'],
  linkedPiggyId: string | undefined,
  entry: {
    linkedKey: string;
    linkedMonthKey: string;
    amount: number;
    date: string;
    note: string;
  }
): FinanceState['piggyBanks'] {
  if (!linkedPiggyId || entry.amount <= 0) return piggyBanks || [];
  const roundedAmount = Number(entry.amount.toFixed(2));
  return (piggyBanks || []).map((g) => {
    if (g.id !== linkedPiggyId) return g;
    const existingIdx = g.entries.findIndex((e) => e.linkedKey === entry.linkedKey);
    if (existingIdx >= 0) {
      const updated = [...g.entries];
      updated[existingIdx] = {
        ...updated[existingIdx],
        type: 'withdraw',
        amount: roundedAmount,
        date: entry.date,
        note: entry.note,
        linkedKey: entry.linkedKey,
        linkedMonthKey: entry.linkedMonthKey,
      };
      return { ...g, entries: updated };
    }
    return {
      ...g,
      entries: [
        ...g.entries,
        {
          id: `pig-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'withdraw',
          amount: roundedAmount,
          date: entry.date,
          note: entry.note,
          linkedKey: entry.linkedKey,
          linkedMonthKey: entry.linkedMonthKey,
        },
      ],
    };
  });
}

function removeLinkedPiggyEntry(
  piggyBanks: FinanceState['piggyBanks'],
  linkedKey: string
): FinanceState['piggyBanks'] {
  return (piggyBanks || []).map((g) => {
    if (!g.entries.some((e) => e.linkedKey === linkedKey)) return g;
    return {
      ...g,
      entries: g.entries.filter((e) => e.linkedKey !== linkedKey),
    };
  });
}

export interface SaveFixedBillPayload {
  id?: string;
  name: string;
  kind: FixedBillKind;
  dueDay?: number;
  paidBy: PersonRole;
  paymentMethod: 'cash' | 'card';
  cardId?: string;
  cardInvoiceOffset: 0 | 1;
  splitType: 'personal' | 'shared';
  ownerSharePct: number;
  amount: number;
  applyScope: 'month_only' | 'all_months';
}

export interface SavePiggyBankPayload {
  id?: string;
  name: string;
  emoji: string;
  gradient: string;
  mode: PiggyBankMode;
  targetAmount?: number;
  initialDeposit?: number;
  yieldConfig?: PiggyBankYieldConfig;
}

export type StarterTemplate = 'empty' | 'demo' | 'keep';

/**
 * Store principal de domínio financeiro (local-first).
 * Centraliza todas as mutações de estado com timestamp `updatedAt` automático.
 */
export function useFinanceStore() {
  const [state, setState] = useState<FinanceState>(() => loadLocalState());

  useEffect(() => {
    saveLocalState(state);
  }, [state]);

  const mutateState = useCallback(
    (updater: (prev: FinanceState) => FinanceState) => {
      setState((prev) => ({
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const replaceState = useCallback((next: FinanceState) => {
    setState(next);
  }, []);

  const applyOnboardingState = useCallback(
    (profile: ProfileSettings, defaultSalary: number, starterTemplate: StarterTemplate) => {
      if (starterTemplate === 'empty') {
        setState(createEmptyState(profile, defaultSalary));
      } else if (starterTemplate === 'demo') {
        setState(createDemoState(profile, defaultSalary || 5000));
      } else {
        mutateState((prev) => ({
          ...prev,
          profile,
          defaultSalary: defaultSalary > 0 ? defaultSalary : prev.defaultSalary,
        }));
      }
    },
    [mutateState]
  );

  const saveTransaction = useCallback(
    (tx: Omit<Transaction, 'id'>, editingId?: string) => {
      const txId = editingId || `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const linkedKey = `tx:${txId}`;
      const shouldDeductFromPiggy =
        tx.paymentMethod === 'cash' && tx.paidBy === 'owner' && !tx.isRecurring;
      const deductAmount =
        tx.installments > 1 ? tx.totalAmount / tx.installments : tx.totalAmount;

      mutateState((prev) => {
        const nextTransactions = editingId
          ? prev.transactions.map((t) => (t.id === editingId ? { ...tx, id: editingId } : t))
          : [{ ...tx, id: txId }, ...prev.transactions];

        let nextPiggyBanks = prev.piggyBanks || [];
        if (
          shouldDeductFromPiggy &&
          prev.incomeSource === 'piggy_bank' &&
          prev.incomePiggyBankId
        ) {
          nextPiggyBanks = upsertLinkedPiggyWithdraw(nextPiggyBanks, prev.incomePiggyBankId, {
            linkedKey,
            linkedMonthKey: tx.startMonth,
            amount: deductAmount,
            date: tx.date || getLocalTodayIso(),
            note: `Pix/Débito: ${tx.description}`,
          });
        } else {
          nextPiggyBanks = removeLinkedPiggyEntry(nextPiggyBanks, linkedKey);
        }

        return {
          ...prev,
          transactions: nextTransactions,
          piggyBanks: nextPiggyBanks,
        };
      });
    },
    [mutateState]
  );

  const deleteTransaction = useCallback(
    (txId: string) => {
      mutateState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== txId),
        piggyBanks: removeLinkedPiggyEntry(prev.piggyBanks || [], `tx:${txId}`),
      }));
    },
    [mutateState]
  );

  const toggleBillPaid = useCallback(
    (billId: string, monthKey: string) => {
      mutateState((prev) => {
        const targetBill = prev.fixedBills.find((b) => b.id === billId);
        if (!targetBill) return prev;
        const nextPaid = !targetBill.paidMonths[monthKey];
        const linkedKey = `bill:${billId}:${monthKey}`;

        let nextPiggyBanks = prev.piggyBanks || [];
        if (prev.incomeSource === 'piggy_bank' && prev.incomePiggyBankId) {
          if (nextPaid) {
            const monthSummary = calculateMonthSummary(prev, monthKey);
            const fb = monthSummary.fixedBillsBreakdown.find((item) => item.bill.id === billId);
            if (fb && !fb.paidOnCardName && fb.ownerBudgetAmount > 0) {
              nextPiggyBanks = upsertLinkedPiggyWithdraw(
                nextPiggyBanks,
                prev.incomePiggyBankId,
                {
                  linkedKey,
                  linkedMonthKey: monthKey,
                  amount: fb.ownerBudgetAmount,
                  date: getLocalTodayIso(),
                  note: `Conta: ${targetBill.name}`,
                }
              );
            }
          } else {
            nextPiggyBanks = removeLinkedPiggyEntry(nextPiggyBanks, linkedKey);
          }
        }

        return {
          ...prev,
          fixedBills: prev.fixedBills.map((b) =>
            b.id === billId
              ? {
                  ...b,
                  paidMonths: {
                    ...b.paidMonths,
                    [monthKey]: nextPaid,
                  },
                }
              : b
          ),
          piggyBanks: nextPiggyBanks,
        };
      });
    },
    [mutateState]
  );

  const saveFixedBill = useCallback(
    (payload: SaveFixedBillPayload, monthKey: string) => {
      if (payload.id) {
        mutateState((prev) => ({
          ...prev,
          fixedBills: prev.fixedBills.map((b) => {
            if (b.id !== payload.id) return b;
            const nextOverrides = { ...b.overridesByMonth };
            let nextDefault = b.defaultAmount;
            if (payload.applyScope === 'month_only') {
              nextOverrides[monthKey] = payload.amount;
            } else {
              nextDefault = payload.amount;
              delete nextOverrides[monthKey];
            }
            return {
              ...b,
              name: payload.name,
              kind: payload.kind,
              dueDay: payload.dueDay,
              paidBy: payload.paidBy,
              paymentMethod: payload.paymentMethod,
              cardId: payload.cardId,
              cardInvoiceOffset: payload.cardInvoiceOffset,
              splitType: payload.splitType,
              ownerSharePct: payload.ownerSharePct,
              defaultAmount: nextDefault,
              overridesByMonth: nextOverrides,
            };
          }),
        }));
        return;
      }

      const id = `bill-${Date.now()}`;
      mutateState((prev) => ({
        ...prev,
        fixedBills: [
          ...prev.fixedBills,
          {
            id,
            name: payload.name,
            kind: payload.kind,
            dueDay: payload.dueDay,
            paidBy: payload.paidBy,
            paymentMethod: payload.paymentMethod,
            cardId: payload.cardId,
            cardInvoiceOffset: payload.cardInvoiceOffset,
            splitType: payload.splitType,
            ownerSharePct: payload.ownerSharePct,
            defaultAmount: payload.amount,
            overridesByMonth: {},
            paidMonths: {},
          },
        ],
      }));
    },
    [mutateState]
  );

  const deleteFixedBill = useCallback(
    (billId: string) => {
      mutateState((prev) => ({
        ...prev,
        fixedBills: prev.fixedBills.filter((b) => b.id !== billId),
      }));
    },
    [mutateState]
  );

  const quickSetBillCard = useCallback(
    (billId: string, cardId: string | null, monthKey: string, offset: 0 | 1 = 1) => {
      mutateState((prev) => ({
        ...prev,
        fixedBills: prev.fixedBills.map((b) => {
          if (b.id !== billId) return b;
          if (!cardId) {
            return {
              ...b,
              paymentMethod: 'cash',
              cardId: undefined,
            };
          }
          return {
            ...b,
            paymentMethod: 'card',
            cardId,
            cardInvoiceOffset: offset,
            paidMonths: {
              ...b.paidMonths,
              [monthKey]: true,
            },
          };
        }),
      }));
    },
    [mutateState]
  );

  const toggleCardPaid = useCallback(
    (cardId: string, monthKey: string) => {
      mutateState((prev) => {
        const targetCard = prev.cards.find((c) => c.id === cardId);
        if (!targetCard) return prev;
        const nextPaid = !targetCard.paidMonths?.[monthKey];
        const linkedKey = `card:${cardId}:${monthKey}`;

        let nextPiggyBanks = prev.piggyBanks || [];
        if (prev.incomeSource === 'piggy_bank' && prev.incomePiggyBankId) {
          if (nextPaid) {
            const monthSummary = calculateMonthSummary(prev, monthKey);
            const cs = monthSummary.cardSummaries.find((item) => item.card.id === cardId);
            if (cs && cs.invoiceTotal > 0) {
              nextPiggyBanks = upsertLinkedPiggyWithdraw(
                nextPiggyBanks,
                prev.incomePiggyBankId,
                {
                  linkedKey,
                  linkedMonthKey: monthKey,
                  amount: cs.invoiceTotal,
                  date: getLocalTodayIso(),
                  note: `Fatura: ${targetCard.name}`,
                }
              );
            }
          } else {
            nextPiggyBanks = removeLinkedPiggyEntry(nextPiggyBanks, linkedKey);
          }
        }

        return {
          ...prev,
          cards: prev.cards.map((c) =>
            c.id === cardId
              ? {
                  ...c,
                  paidMonths: {
                    ...(c.paidMonths || {}),
                    [monthKey]: nextPaid,
                  },
                }
              : c
          ),
          piggyBanks: nextPiggyBanks,
        };
      });
    },
    [mutateState]
  );

  const addCard = useCallback(
    (card: Omit<CreditCard, 'id' | 'baseStatementByMonth' | 'paidMonths'>) => {
      const id = `card-${Date.now()}`;
      mutateState((prev) => ({
        ...prev,
        cards: [
          ...prev.cards,
          {
            ...card,
            id,
            baseStatementByMonth: {},
            paidMonths: {},
          },
        ],
      }));
    },
    [mutateState]
  );

  const updateCard = useCallback(
    (cardId: string, updates: { name?: string; dueDay?: number }) => {
      mutateState((prev) => ({
        ...prev,
        cards: prev.cards.map((c) =>
          c.id === cardId
            ? {
                ...c,
                name: updates.name !== undefined ? updates.name : c.name,
                dueDay: updates.dueDay,
              }
            : c
        ),
      }));
    },
    [mutateState]
  );

  const deleteCard = useCallback(
    (cardId: string) => {
      mutateState((prev) => ({
        ...prev,
        cards: prev.cards.filter((c) => c.id !== cardId),
        defaultCardId: prev.defaultCardId === cardId ? undefined : prev.defaultCardId,
      }));
    },
    [mutateState]
  );

  const setDefaultCard = useCallback(
    (cardId: string) => {
      mutateState((prev) => ({
        ...prev,
        defaultCardId: prev.defaultCardId === cardId ? undefined : cardId,
      }));
    },
    [mutateState]
  );

  const reorderCards = useCallback(
    (fromIndex: number, toIndex: number) => {
      mutateState((prev) => {
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= prev.cards.length ||
          toIndex >= prev.cards.length ||
          fromIndex === toIndex
        ) {
          return prev;
        }
        const nextCards = [...prev.cards];
        const [moved] = nextCards.splice(fromIndex, 1);
        nextCards.splice(toIndex, 0, moved);
        return {
          ...prev,
          cards: nextCards,
        };
      });
    },
    [mutateState]
  );

  const updateCardBaseStatement = useCallback(
    (cardId: string, baseAmount: number, monthKey: string) => {
      mutateState((prev) => ({
        ...prev,
        cards: prev.cards.map((c) =>
          c.id === cardId
            ? {
                ...c,
                baseStatementByMonth: {
                  ...c.baseStatementByMonth,
                  [monthKey]: baseAmount,
                },
              }
            : c
        ),
      }));
    },
    [mutateState]
  );

  const toggleSettled = useCallback(
    (monthKey: string) => {
      mutateState((prev) => {
        const nextSettled = !prev.settledMonths[monthKey]?.settled;
        let nextPiggyBanks = prev.piggyBanks || [];

        if (prev.incomeSource === 'piggy_bank' && prev.incomePiggyBankId) {
          const monthSummary = calculateMonthSummary(prev, monthKey);
          for (const fb of monthSummary.fixedBillsBreakdown) {
            if (fb.bill.splitType !== 'shared') continue;
            const linkedKey = `bill:${fb.bill.id}:${monthKey}`;
            if (nextSettled && !fb.paidOnCardName && fb.ownerBudgetAmount > 0) {
              nextPiggyBanks = upsertLinkedPiggyWithdraw(
                nextPiggyBanks,
                prev.incomePiggyBankId,
                {
                  linkedKey,
                  linkedMonthKey: monthKey,
                  amount: fb.ownerBudgetAmount,
                  date: getLocalTodayIso(),
                  note: `Conta: ${fb.bill.name}`,
                }
              );
            } else if (!nextSettled) {
              nextPiggyBanks = removeLinkedPiggyEntry(nextPiggyBanks, linkedKey);
            }
          }
        }

        return {
          ...prev,
          settledMonths: {
            ...prev.settledMonths,
            [monthKey]: {
              settled: nextSettled,
              settledAt: nextSettled ? new Date().toISOString() : undefined,
            },
          },
          // Sincroniza o status de pagamento das contas fixas compartilhadas da casa no mês
          fixedBills: prev.fixedBills.map((bill) =>
            bill.splitType === 'shared'
              ? {
                  ...bill,
                  paidMonths: {
                    ...bill.paidMonths,
                    [monthKey]: nextSettled,
                  },
                }
              : bill
          ),
          piggyBanks: nextPiggyBanks,
        };
      });
    },
    [mutateState]
  );

  const setIncomeSource = useCallback(
    (source: IncomeSourceType, piggyBankId?: string) => {
      mutateState((prev) => {
        if (source === 'piggy_bank') {
          const fallbackId = piggyBankId || (prev.piggyBanks || [])[0]?.id;
          const valid = Boolean(fallbackId && (prev.piggyBanks || []).some((g) => g.id === fallbackId));
          if (!valid) {
            return {
              ...prev,
              incomeSource: 'salary',
              incomePiggyBankId: undefined,
            };
          }
          return {
            ...prev,
            incomeSource: 'piggy_bank',
            incomePiggyBankId: fallbackId,
          };
        }
        return {
          ...prev,
          incomeSource: 'salary',
          incomePiggyBankId: undefined,
        };
      });
    },
    [mutateState]
  );

  const updateSalary = useCallback(
    (targetMonth: string, salary: number, extraIncome: number) => {
      mutateState((prev) => ({
        ...prev,
        salaryByMonth: {
          ...prev.salaryByMonth,
          [targetMonth]: salary,
        },
        extraIncomeByMonth: {
          ...prev.extraIncomeByMonth,
          [targetMonth]: extraIncome,
        },
      }));
    },
    [mutateState]
  );

  const updateWarningThreshold = useCallback(
    (warningThreshold: number) => {
      mutateState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          warningThreshold,
        },
      }));
    },
    [mutateState]
  );

  const savePiggyBank = useCallback(
    (payload: SavePiggyBankPayload) => {
      const normalizedYieldConfig: PiggyBankYieldConfig | undefined = payload.yieldConfig?.enabled
        ? {
            enabled: true,
            cdiPercent:
              Number.isFinite(payload.yieldConfig.cdiPercent) &&
              payload.yieldConfig.cdiPercent > 0
                ? Number(payload.yieldConfig.cdiPercent.toFixed(2))
                : 100,
            taxMode: payload.yieldConfig.taxMode === 'gross' ? 'gross' : 'net',
            startDate: payload.yieldConfig.startDate || undefined,
          }
        : undefined;

      if (payload.id) {
        mutateState((prev) => ({
          ...prev,
          piggyBanks: (prev.piggyBanks || []).map((g) =>
            g.id === payload.id
              ? {
                  ...g,
                  name: payload.name,
                  emoji: payload.emoji,
                  gradient: payload.gradient,
                  mode: payload.mode,
                  targetAmount:
                    payload.mode === 'target' && payload.targetAmount && payload.targetAmount > 0
                      ? payload.targetAmount
                      : undefined,
                  yieldConfig: normalizedYieldConfig,
                }
              : g
          ),
        }));
        return;
      }

      const id = `pig-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const today = getLocalTodayIso();
      const initialEntries: PiggyBankEntry[] =
        payload.initialDeposit && payload.initialDeposit > 0
          ? [
              {
                id: `pig-entry-${Date.now()}`,
                type: 'deposit',
                amount: payload.initialDeposit,
                date: today,
                note: 'Saldo inicial',
              },
            ]
          : [];

      mutateState((prev) => ({
        ...prev,
        piggyBanks: [
          ...(prev.piggyBanks || []),
          {
            id,
            name: payload.name,
            emoji: payload.emoji,
            gradient: payload.gradient,
            mode: payload.mode,
            targetAmount:
              payload.mode === 'target' && payload.targetAmount && payload.targetAmount > 0
                ? payload.targetAmount
                : undefined,
            yieldConfig: normalizedYieldConfig,
            createdAt: new Date().toISOString(),
            entries: initialEntries,
          },
        ],
      }));
    },
    [mutateState]
  );

  const deletePiggyBank = useCallback(
    (goalId: string) => {
      mutateState((prev) => {
        const wasIncomeSource = prev.incomePiggyBankId === goalId;
        return {
          ...prev,
          piggyBanks: (prev.piggyBanks || []).filter((g) => g.id !== goalId),
          incomeSource: wasIncomeSource ? 'salary' : prev.incomeSource,
          incomePiggyBankId: wasIncomeSource ? undefined : prev.incomePiggyBankId,
        };
      });
    },
    [mutateState]
  );

  const addPiggyBankEntry = useCallback(
    (goalId: string, entry: Omit<PiggyBankEntry, 'id'>) => {
      const id = `pig-entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      mutateState((prev) => ({
        ...prev,
        piggyBanks: (prev.piggyBanks || []).map((g) =>
          g.id === goalId
            ? {
                ...g,
                entries: [...g.entries, { ...entry, id }],
              }
            : g
        ),
      }));
    },
    [mutateState]
  );

  const deletePiggyBankEntry = useCallback(
    (goalId: string, entryId: string) => {
      mutateState((prev) => ({
        ...prev,
        piggyBanks: (prev.piggyBanks || []).map((g) =>
          g.id === goalId
            ? {
                ...g,
                entries: g.entries.filter((e) => e.id !== entryId),
              }
            : g
        ),
      }));
    },
    [mutateState]
  );

  const saveIncome = useCallback(
    (income: Omit<IncomeEntry, 'id' | 'receivedMonths'>, editingId?: string) => {
      if (editingId) {
        mutateState((prev) => ({
          ...prev,
          incomes: (prev.incomes || []).map((inc) =>
            inc.id === editingId
              ? {
                  ...inc,
                  ...income,
                  id: editingId,
                }
              : inc
          ),
        }));
        return;
      }
      const id = `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      mutateState((prev) => ({
        ...prev,
        incomes: [{ ...income, id, receivedMonths: {} }, ...(prev.incomes || [])],
      }));
    },
    [mutateState]
  );

  const deleteIncome = useCallback(
    (incomeId: string) => {
      mutateState((prev) => ({
        ...prev,
        incomes: (prev.incomes || []).filter((inc) => inc.id !== incomeId),
      }));
    },
    [mutateState]
  );

  const toggleIncomeReceived = useCallback(
    (incomeId: string, monthKey: string) => {
      mutateState((prev) => ({
        ...prev,
        incomes: (prev.incomes || []).map((inc) =>
          inc.id === incomeId
            ? {
                ...inc,
                receivedMonths: {
                  ...(inc.receivedMonths || {}),
                  [monthKey]: !inc.receivedMonths?.[monthKey],
                },
              }
            : inc
        ),
      }));
    },
    [mutateState]
  );

  return {
    state,
    setState,
    replaceState,
    applyOnboardingState,
    saveTransaction,
    deleteTransaction,
    toggleBillPaid,
    saveFixedBill,
    deleteFixedBill,
    quickSetBillCard,
    toggleCardPaid,
    addCard,
    updateCard,
    deleteCard,
    setDefaultCard,
    reorderCards,
    updateCardBaseStatement,
    toggleSettled,
    setIncomeSource,
    updateSalary,
    updateWarningThreshold,
    savePiggyBank,
    deletePiggyBank,
    addPiggyBankEntry,
    deletePiggyBankEntry,
    saveIncome,
    deleteIncome,
    toggleIncomeReceived,
  };
}
