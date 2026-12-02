import { useCallback, useEffect, useState } from 'react';
import {
  CreditCard,
  FinanceState,
  FixedBillKind,
  PersonRole,
  PiggyBankEntry,
  PiggyBankMode,
  ProfileSettings,
  Transaction,
} from '../types/finance';
import { createDemoState, createEmptyState } from '../data/templates';
import { loadLocalState, saveLocalState } from '../services/storage';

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
      if (editingId) {
        mutateState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === editingId ? { ...tx, id: editingId } : t
          ),
        }));
        return;
      }
      const id = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      mutateState((prev) => ({
        ...prev,
        transactions: [{ ...tx, id }, ...prev.transactions],
      }));
    },
    [mutateState]
  );

  const deleteTransaction = useCallback(
    (txId: string) => {
      mutateState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== txId),
      }));
    },
    [mutateState]
  );

  const toggleBillPaid = useCallback(
    (billId: string, monthKey: string) => {
      mutateState((prev) => ({
        ...prev,
        fixedBills: prev.fixedBills.map((b) =>
          b.id === billId
            ? {
                ...b,
                paidMonths: {
                  ...b.paidMonths,
                  [monthKey]: !b.paidMonths[monthKey],
                },
              }
            : b
        ),
      }));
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
      mutateState((prev) => ({
        ...prev,
        cards: prev.cards.map((c) =>
          c.id === cardId
            ? {
                ...c,
                paidMonths: {
                  ...(c.paidMonths || {}),
                  [monthKey]: !c.paidMonths?.[monthKey],
                },
              }
            : c
        ),
      }));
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
        defaultCardId: cardId,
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
                }
              : g
          ),
        }));
        return;
      }

      const id = `pig-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const today = new Date().toISOString().slice(0, 10);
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
      mutateState((prev) => ({
        ...prev,
        piggyBanks: (prev.piggyBanks || []).filter((g) => g.id !== goalId),
      }));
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
    updateSalary,
    updateWarningThreshold,
    savePiggyBank,
    deletePiggyBank,
    addPiggyBankEntry,
    deletePiggyBankEntry,
  };
}
