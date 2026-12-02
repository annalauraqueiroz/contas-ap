import React, { useMemo } from 'react';
import {
  CreditCard as CardIcon,
  PieChart,
  Plus,
  Receipt,
  Repeat,
} from 'lucide-react';
import { CreditCard, ProfileSettings, Transaction } from '../types/finance';
import {
  formatBRL,
  formatMonthLabel,
  formatMonthShort,
  getTransactionPaymentLabel,
  getTransactionsForMonth,
  MonthSummary,
} from '../utils/calculations';
import { InstallmentScheduleSection } from './InstallmentScheduleSection';
import { ActionIconButtons } from './ui/ActionIconButtons';

interface PersonalInsightsViewProps {
  summary: MonthSummary;
  profile: ProfileSettings;
  cards: CreditCard[];
  allTransactions: Transaction[];
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onOpenAddSubscription: () => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  'Contas Fixas': '#6366f1',
  Reservas: '#10b981',
  Mercado: '#f59e0b',
  Casa: '#ec4899',
  Restaurante: '#f97316',
  Transporte: '#06b6d4',
  Viagens: '#0ea5e9',
  Lazer: '#a855f7',
  Saúde: '#ef4444',
  Compras: '#3b82f6',
  Outros: '#64748b',
  'Outros no cartão (fatura base)': '#94a3b8',
};

export const PersonalInsightsView: React.FC<PersonalInsightsViewProps> = ({
  summary,
  profile,
  cards,
  allTransactions,
  onEditTransaction,
  onDeleteTransaction,
  onOpenAddSubscription,
}) => {
  const hasPartner = profile.hasPartner;
  const partnerName = profile.partnerName || 'Parceiro(a)';

  const monthInstances = useMemo(
    () => getTransactionsForMonth(allTransactions, summary.monthKey),
    [allTransactions, summary.monthKey]
  );

  // 1. Raio-X: para onde foi o SEU dinheiro (sua parte líquida) neste mês
  const spendingBreakdown = useMemo(() => {
    const totals = new Map<string, number>();

    const add = (label: string, amount: number) => {
      if (amount <= 0.005) return;
      totals.set(label, (totals.get(label) || 0) + amount);
    };

    // Contas fixas (sua parte líquida real — incluindo as pagas em conta e as que caem no cartão neste mês)
    let fixedOwnerNet = 0;
    for (const fb of summary.fixedBillsBreakdown) {
      if (fb.bill.kind === 'reserve' || fb.paidOnCardName) continue;
      const netOwner =
        fb.bill.paidBy === 'owner'
          ? Math.max(0, fb.fullAmount - fb.partnerShareAmount)
          : fb.ownerBudgetAmount;
      fixedOwnerNet += netOwner;
    }

    let fixedOnCardsOwnerNet = 0;
    for (const cs of summary.cardSummaries) {
      for (const fbc of cs.fixedBillCharges) {
        if (fbc.bill.kind !== 'reserve') {
          fixedOwnerNet += fbc.ownerPart;
        }
        fixedOnCardsOwnerNet += fbc.ownerPart;
      }
    }
    add('Contas Fixas', fixedOwnerNet);

    // Reservas (sua parte líquida)
    const totalOwnerReserve = summary.personalReserveTotal + summary.sharedReserveTotal;
    add('Reservas', totalOwnerReserve);

    // Compras detalhadas no mês (sua parte líquida por categoria)
    let detailedCardsOwnerNet = 0;
    for (const inst of monthInstances) {
      const ownerAmt = hasPartner ? inst.ownerPart : inst.installmentAmount;
      if (ownerAmt <= 0.005) continue;
      add(inst.transaction.category, ownerAmt);
      if (
        inst.transaction.paymentMethod === 'card' &&
        inst.transaction.paidBy === 'owner'
      ) {
        detailedCardsOwnerNet += ownerAmt;
      }
    }

    // Restante não detalhado nas faturas base dos cartões (gastos pessoais que estão no total do banco)
    const totalCardsOwnerNet = summary.cardSummaries.reduce(
      (sum, c) => sum + c.ownerNetInCard,
      0
    );
    const uncategorizedCardAmount = Math.max(
      0,
      totalCardsOwnerNet - detailedCardsOwnerNet - fixedOnCardsOwnerNet
    );
    if (uncategorizedCardAmount > 0.01) {
      add('Outros no cartão (fatura base)', uncategorizedCardAmount);
    }

    const items = Array.from(totals.entries())
      .map(([label, amount]) => ({
        label,
        amount,
        color: CATEGORY_COLORS[label] || '#64748b',
      }))
      .sort((a, b) => b.amount - a.amount);

    const totalNetSpent = items.reduce((sum, i) => sum + i.amount, 0);
    return { items, totalNetSpent };
  }, [summary, monthInstances, hasPartner]);

  // 2. Assinaturas mensais ativas no mês (Apple, Netflix, Spotify, etc.)
  const activeSubscriptions = useMemo(() => {
    return monthInstances
      .filter((inst) => Boolean(inst.transaction.isRecurring))
      .map((inst) => {
        const tx = inst.transaction;
        const ownerAmt = hasPartner ? inst.ownerPart : inst.installmentAmount;
        const isShared = hasPartner && tx.splitType === 'shared';
        const cardLabel = getTransactionPaymentLabel(tx, cards, partnerName);
        return { inst, ownerAmt, isShared, cardLabel };
      });
  }, [monthInstances, cards, hasPartner, partnerName]);

  // 3. Compras à vista detalhadas no mês (sua parte > 0, exceto assinaturas)
  const singlePurchases = useMemo(() => {
    return monthInstances
      .filter((inst) => {
        if (inst.transaction.isRecurring || inst.transaction.installments > 1) return false;
        const ownerAmt = hasPartner ? inst.ownerPart : inst.installmentAmount;
        return ownerAmt > 0;
      })
      .map((inst) => {
        const tx = inst.transaction;
        const ownerAmt = hasPartner ? inst.ownerPart : inst.installmentAmount;
        const cardLabel = getTransactionPaymentLabel(tx, cards, partnerName);
        return { inst, ownerAmt, cardLabel };
      });
  }, [monthInstances, cards, hasPartner, partnerName]);

  return (
    <div className="space-y-4">
      {/* 1. Card Raio-X: Onde foi seu dinheiro no mês */}
      <section className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <PieChart className="w-4 h-4 text-emerald-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Como você gastou em {formatMonthLabel(summary.monthKey)}
              </h3>
              <p className="text-[11px] text-slate-500">
                {hasPartner
                  ? `Considerando apenas a sua parte líquida (sem a parte de ${partnerName})`
                  : 'Distribuição real do seu orçamento no mês'}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[10px] text-slate-500">Seu gasto real</p>
            <p className="text-sm font-extrabold tabular-nums text-slate-900">
              {formatBRL(spendingBreakdown.totalNetSpent)}
            </p>
          </div>
        </div>

        {/* Barra empilhada proporcional */}
        {spendingBreakdown.totalNetSpent > 0 ? (
          <>
            <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
              {spendingBreakdown.items.map((item) => {
                const pct = (item.amount / spendingBreakdown.totalNetSpent) * 100;
                return (
                  <div
                    key={item.label}
                    style={{ width: `${pct}%`, backgroundColor: item.color }}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-500"
                    title={`${item.label}: ${formatBRL(item.amount)} (${pct.toFixed(0)}%)`}
                  />
                );
              })}
            </div>

            <div className="space-y-2">
              {spendingBreakdown.items.map((item) => {
                const pct = (item.amount / spendingBreakdown.totalNetSpent) * 100;
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-semibold text-slate-800 truncate">
                          {item.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className="text-[11px] text-slate-500">{pct.toFixed(0)}%</span>
                        <span className="font-bold text-slate-900">
                          {formatBRL(item.amount)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-400 text-center py-4">
            Nenhum gasto registrado neste mês ainda.
          </p>
        )}
      </section>

      {/* 2. Minhas Prestações (componente reutilizável compartilhado com a aba Casa) */}
      <InstallmentScheduleSection
        mode="personal"
        monthKey={summary.monthKey}
        profile={profile}
        cards={cards}
        allTransactions={allTransactions}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={onDeleteTransaction}
      />

      {/* 3. Assinaturas Mensais nos Cartões */}
      <section className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Repeat className="w-4 h-4 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Assinaturas Mensais</h3>
              <p className="text-[11px] text-slate-500">
                Debitadas todo mês no cartão · total seu:{' '}
                <strong className="tabular-nums text-slate-800">
                  {formatBRL(activeSubscriptions.reduce((s, x) => s + x.ownerAmt, 0))}/mês
                </strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAddSubscription}
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-xl transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Assinatura
          </button>
        </div>

        {activeSubscriptions.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-3">
            Nenhuma assinatura cadastrada ainda (ex: Apple, Spotify, Netflix, Prime).
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {activeSubscriptions.map(({ inst, ownerAmt, isShared, cardLabel }) => (
              <div
                key={inst.transaction.id}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {inst.transaction.description}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      <CardIcon className="w-3 h-3" />
                      {cardLabel}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isShared
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {isShared ? `Casa (${100 - inst.transaction.partnerSharePct}%)` : 'Pessoal'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    Desde {formatMonthShort(inst.transaction.startMonth)}
                    {inst.transaction.endMonth
                      ? ` · até ${formatMonthShort(inst.transaction.endMonth)}`
                      : ' · ativa todo mês'}
                    {isShared ? ` · cheia ${formatBRL(inst.installmentAmount)}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <p className="text-sm font-bold tabular-nums text-slate-900">
                    {formatBRL(ownerAmt)}
                  </p>
                  <ActionIconButtons
                    muted
                    onEdit={() => onEditTransaction(inst.transaction)}
                    onDelete={() => onDeleteTransaction(inst.transaction.id)}
                    editLabel="Editar assinatura"
                    deleteLabel="Excluir assinatura"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Compras à vista lançadas no mês */}
      <section className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">
              Compras à vista no mês
            </h3>
          </div>
          <span className="text-xs font-bold tabular-nums text-slate-600">
            {formatBRL(singlePurchases.reduce((s, x) => s + x.ownerAmt, 0))}
          </span>
        </div>

        {singlePurchases.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-3">
            Nenhuma compra à vista lançada em {formatMonthLabel(summary.monthKey)}.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {singlePurchases.map(({ inst, ownerAmt, cardLabel }) => (
              <div
                key={inst.transaction.id}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {inst.transaction.description}
                    </p>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {inst.transaction.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {cardLabel}
                    {hasPartner && inst.transaction.splitType === 'shared'
                      ? ` · Casa (sua parte de ${formatBRL(inst.installmentAmount)})`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <p className="text-sm font-bold tabular-nums text-slate-900">
                    {formatBRL(ownerAmt)}
                  </p>
                  <ActionIconButtons
                    muted
                    onEdit={() => onEditTransaction(inst.transaction)}
                    onDelete={() => onDeleteTransaction(inst.transaction.id)}
                    editLabel="Editar compra"
                    deleteLabel="Excluir compra"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
