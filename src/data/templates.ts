import { FinanceState, ProfileSettings } from '../types/finance';
import { getCurrentMonthKey } from '../utils/calculations';

export const CARD_THEMES = [
  {
    id: 'slate',
    label: 'Black / Grafite',
    gradient: 'from-slate-900 via-zinc-800 to-neutral-950',
    badgeColor: 'bg-slate-200 text-slate-900',
  },
  {
    id: 'purple',
    label: 'Roxo',
    gradient: 'from-purple-700 via-purple-600 to-fuchsia-600',
    badgeColor: 'bg-purple-100 text-purple-900',
  },
  {
    id: 'orange',
    label: 'Laranja',
    gradient: 'from-orange-500 via-orange-600 to-blue-900',
    badgeColor: 'bg-orange-100 text-orange-900',
  },
  {
    id: 'amber',
    label: 'Amarelo / Azul',
    gradient: 'from-amber-400 via-yellow-500 to-blue-900',
    badgeColor: 'bg-amber-100 text-amber-900',
  },
  {
    id: 'sky',
    label: 'Azul',
    gradient: 'from-sky-500 via-blue-600 to-indigo-700',
    badgeColor: 'bg-sky-100 text-sky-900',
  },
  {
    id: 'emerald',
    label: 'Verde',
    gradient: 'from-emerald-600 via-teal-600 to-emerald-900',
    badgeColor: 'bg-emerald-100 text-emerald-900',
  },
  {
    id: 'rose',
    label: 'Vermelho / Rosa',
    gradient: 'from-rose-600 via-red-600 to-rose-900',
    badgeColor: 'bg-rose-100 text-rose-900',
  },
];

/**
 * Estado limpo inicial para qualquer novo usuário começar do zero.
 */
export function createEmptyState(
  profile: ProfileSettings = {
    ownerName: 'Você',
    hasPartner: true,
    partnerName: 'Parceiro(a)',
  },
  defaultSalary = 0
): FinanceState {
  return {
    version: 3,
    updatedAt: new Date().toISOString(),
    profile,
    defaultSalary,
    salaryByMonth: {},
    extraIncomeByMonth: {},
    cards: [
      {
        id: 'card-principal',
        name: 'Cartão Principal',
        dueDay: 10,
        gradient: CARD_THEMES[0].gradient,
        badgeColor: CARD_THEMES[0].badgeColor,
        baseStatementByMonth: {},
        paidMonths: {},
      },
    ],
    fixedBills: [],
    transactions: [],
    settledMonths: {},
    piggyBanks: [],
    incomes: [],
  };
}

/**
 * Template demonstrativo genérico para novos usuários testarem todas as telas rapidamente.
 */
export function createDemoState(
  profile: ProfileSettings = {
    ownerName: 'Você',
    hasPartner: true,
    partnerName: 'Parceiro(a)',
  },
  defaultSalary = 5000
): FinanceState {
  const currentMonth = getCurrentMonthKey();

  return {
    version: 3,
    updatedAt: new Date().toISOString(),
    profile,
    defaultSalary,
    salaryByMonth: {},
    extraIncomeByMonth: {},
    cards: [
      {
        id: 'card-roxo',
        name: 'Cartão Roxo',
        dueDay: 8,
        gradient: CARD_THEMES[1].gradient,
        badgeColor: CARD_THEMES[1].badgeColor,
        baseStatementByMonth: {},
        paidMonths: {},
      },
      {
        id: 'card-black',
        name: 'Cartão Black',
        dueDay: 5,
        gradient: CARD_THEMES[0].gradient,
        badgeColor: CARD_THEMES[0].badgeColor,
        baseStatementByMonth: {},
        paidMonths: {},
      },
    ],
    fixedBills: [
      ...(profile.hasPartner
        ? [
            {
              id: 'demo-aluguel',
              name: 'Aluguel',
              kind: 'bill' as const,
              dueDay: 10,
              paidBy: 'partner' as const,
              splitType: 'shared' as const,
              ownerSharePct: 50,
              defaultAmount: 2400,
              overridesByMonth: {},
              paidMonths: {},
            },
            {
              id: 'demo-luz',
              name: 'Energia (Luz)',
              kind: 'bill' as const,
              dueDay: 12,
              paidBy: 'owner' as const,
              splitType: 'shared' as const,
              ownerSharePct: 50,
              defaultAmount: 180,
              overridesByMonth: {},
              paidMonths: {},
            },
            {
              id: 'demo-internet',
              name: 'Internet',
              kind: 'bill' as const,
              dueDay: 10,
              paidBy: 'owner' as const,
              splitType: 'shared' as const,
              ownerSharePct: 50,
              defaultAmount: 100,
              overridesByMonth: {},
              paidMonths: {},
            },
            {
              id: 'demo-reserva-casa',
              name: 'Reserva da Casa',
              kind: 'reserve' as const,
              paidBy: 'owner' as const,
              splitType: 'shared' as const,
              ownerSharePct: 50,
              defaultAmount: 600,
              overridesByMonth: {},
              paidMonths: {},
            },
          ]
        : [
            {
              id: 'demo-aluguel',
              name: 'Aluguel',
              kind: 'bill' as const,
              dueDay: 10,
              paidBy: 'owner' as const,
              splitType: 'personal' as const,
              ownerSharePct: 100,
              defaultAmount: 1500,
              overridesByMonth: {},
              paidMonths: {},
            },
          ]),
      {
        id: 'demo-celular',
        name: 'Plano Celular',
        kind: 'bill',
        dueDay: 15,
        paidBy: 'owner',
        splitType: 'personal',
        ownerSharePct: 100,
        defaultAmount: 55,
        overridesByMonth: {},
        paidMonths: {},
      },
      {
        id: 'demo-reserva-pessoal',
        name: 'Reserva Pessoal',
        kind: 'reserve',
        paidBy: 'owner',
        splitType: 'personal',
        ownerSharePct: 100,
        defaultAmount: 300,
        overridesByMonth: {},
        paidMonths: {},
      },
    ],
    transactions: [
      {
        id: 'demo-mercado',
        description: 'Supermercado do mês',
        paymentMethod: 'card',
        cardId: 'card-roxo',
        paidBy: 'owner',
        splitType: profile.hasPartner ? 'shared' : 'personal',
        partnerSharePct: profile.hasPartner ? 50 : 0,
        totalAmount: 640,
        installments: 1,
        startMonth: currentMonth,
        date: new Date().toISOString().slice(0, 10),
        category: 'Mercado',
      },
      {
        id: 'demo-eletro',
        description: 'Eletrodoméstico casa',
        paymentMethod: 'card',
        cardId: 'card-black',
        paidBy: 'owner',
        splitType: profile.hasPartner ? 'shared' : 'personal',
        partnerSharePct: profile.hasPartner ? 50 : 0,
        totalAmount: 1200,
        installments: 6,
        startMonth: currentMonth,
        date: new Date().toISOString().slice(0, 10),
        category: 'Casa',
      },
    ],
    settledMonths: {},
    piggyBanks: [
      {
        id: 'demo-pig-viagem',
        name: 'Viagem de Férias',
        emoji: '✈️',
        gradient: CARD_THEMES[4].gradient,
        mode: 'target',
        targetAmount: 3500,
        yieldConfig: {
          enabled: true,
          cdiPercent: 100,
          taxMode: 'net',
        },
        createdAt: new Date().toISOString(),
        entries: [
          {
            id: 'demo-pig-e1',
            type: 'deposit',
            amount: 800,
            date: new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10),
            note: 'Primeiro depósito',
          },
          {
            id: 'demo-pig-e2',
            type: 'deposit',
            amount: 650,
            date: new Date(Date.now() - 15 * 86400000).toISOString().slice(0, 10),
            note: 'Sobra do mês',
          },
        ],
      },
      {
        id: 'demo-pig-livre',
        name: 'Meu Porquinho',
        emoji: '🐷',
        gradient: CARD_THEMES[6].gradient,
        mode: 'free',
        createdAt: new Date().toISOString(),
        entries: [
          {
            id: 'demo-pig-e3',
            type: 'deposit',
            amount: 450,
            date: new Date(Date.now() - 20 * 86400000).toISOString().slice(0, 10),
            note: 'Guardando aos poucos',
          },
        ],
      },
    ],
    incomes: [],
  };
}
