import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, LayoutDashboard, PieChart, Users } from 'lucide-react';
import {
  CreditCard,
  CyclePreferences,
  FixedBill,
  ProfileSettings,
  Transaction,
} from '../types/finance';
import { formatBRL, MonthSummary } from '../utils/calculations';
import { PersonalInsightsView } from './PersonalInsightsView';
import { BudgetHeroCard } from './overview/BudgetHeroCard';
import { FixedBillsSection } from './overview/FixedBillsSection';
import { OverviewCardsList } from './overview/OverviewCardsList';
import { SegmentedControl } from './ui/SegmentedControl';

interface OverviewTabProps {
  summary: MonthSummary;
  profile: ProfileSettings;
  cards: CreditCard[];
  allTransactions: Transaction[];
  cyclePrefs: CyclePreferences;
  openCardMonth: string;
  isPaymentMonth: boolean;
  isOpenCardMonth: boolean;
  isCoupleSettled: boolean;
  onToggleBillPaid: (billId: string) => void;
  onToggleCardPaid: (cardId: string) => void;
  onOpenNewFixedBill: () => void;
  onOpenEditFixedBill: (bill: FixedBill) => void;
  onQuickSetBillCard: (billId: string, cardId: string | null, offset?: 0 | 1) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onOpenAddSubscription: () => void;
  onGoToCouple: () => void;
  onGoToCards: (cardId?: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  summary,
  profile,
  cards,
  allTransactions,
  cyclePrefs,
  openCardMonth,
  isPaymentMonth,
  isOpenCardMonth,
  isCoupleSettled,
  onToggleBillPaid,
  onToggleCardPaid,
  onOpenNewFixedBill,
  onOpenEditFixedBill,
  onQuickSetBillCard,
  onEditTransaction,
  onDeleteTransaction,
  onOpenAddSubscription,
  onGoToCouple,
  onGoToCards,
}) => {
  const [subView, setSubView] = useState<'general' | 'insights'>('general');
  const partnerName = profile.partnerName || 'Parceiro(a)';

  return (
    <div className="space-y-4">
      <SegmentedControl
        value={subView}
        onChange={setSubView}
        options={[
          {
            id: 'general',
            label: 'Visão Geral',
            icon: <LayoutDashboard className="w-3.5 h-3.5" />,
          },
          {
            id: 'insights',
            label: 'Meus Gastos',
            icon: <PieChart className="w-3.5 h-3.5" />,
          },
        ]}
      />

      {subView === 'insights' ? (
        <PersonalInsightsView
          summary={summary}
          profile={profile}
          cards={cards}
          allTransactions={allTransactions}
          onEditTransaction={onEditTransaction}
          onDeleteTransaction={onDeleteTransaction}
          onOpenAddSubscription={onOpenAddSubscription}
        />
      ) : (
        <>
          <BudgetHeroCard
            summary={summary}
            profile={profile}
            cyclePrefs={cyclePrefs}
            openCardMonth={openCardMonth}
            isPaymentMonth={isPaymentMonth}
            isOpenCardMonth={isOpenCardMonth}
          />

          {/* Quick Settlement Card — Acerto da Casa */}
          {profile.hasPartner && (
            <button
              type="button"
              onClick={onGoToCouple}
              className="w-full text-left rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 p-4 flex items-center justify-between gap-3 hover:border-emerald-300 transition active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-emerald-600/20">
                  <Users className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-semibold text-emerald-800">
                      Acerto da Casa com {partnerName}
                    </p>
                    {isCoupleSettled && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-600 text-white">
                        <CheckCircle2 className="w-3 h-3" />
                        Acertado
                      </span>
                    )}
                  </div>
                  {Math.abs(summary.netOwnerToPartner) < 0.01 ? (
                    <p className="text-base font-extrabold text-slate-900">
                      Tudo zerado este mês
                    </p>
                  ) : summary.netOwnerToPartner > 0 ? (
                    <p className="text-base font-extrabold text-slate-900 tabular-nums truncate">
                      Você envia {formatBRL(summary.netOwnerToPartner)}
                    </p>
                  ) : (
                    <p className="text-base font-extrabold text-emerald-700 tabular-nums truncate">
                      {partnerName} envia {formatBRL(Math.abs(summary.netOwnerToPartner))}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-600 tabular-nums">
                    Sua parte {formatBRL(summary.ownerOwesPartner)} − Parte dele(a){' '}
                    {formatBRL(summary.partnerOwesOwner)}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-emerald-700 shrink-0" />
            </button>
          )}

          {/* Progresso de Pagamentos do Mês (em R$) */}
          {summary.totalPayableAmount > 0 && (
            <section
              className={`rounded-2xl border p-3.5 transition ${
                isPaymentMonth
                  ? 'bg-indigo-50/90 border-indigo-200'
                  : 'bg-white border-slate-200/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      summary.remainingToPayAmount <= 0.01
                        ? 'text-emerald-600'
                        : 'text-indigo-600'
                    }`}
                  />
                  <span className="font-bold text-slate-900 tabular-nums truncate">
                    Pago: {formatBRL(summary.paidAmount)}{' '}
                    <span className="font-medium text-slate-500">
                      de {formatBRL(summary.totalPayableAmount)}
                    </span>
                  </span>
                </div>
                <span className="font-bold tabular-nums text-slate-700 shrink-0">
                  {summary.remainingToPayAmount > 0.01
                    ? `Falta ${formatBRL(summary.remainingToPayAmount)}`
                    : 'Tudo pago!'}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    summary.remainingToPayAmount <= 0.01 ? 'bg-emerald-500' : 'bg-indigo-600'
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      (summary.paidAmount / summary.totalPayableAmount) * 100
                    )}%`,
                  }}
                />
              </div>
            </section>
          )}

          <FixedBillsSection
            monthKey={summary.monthKey}
            items={summary.fixedBillsBreakdown}
            profile={profile}
            cards={cards}
            onToggleBillPaid={onToggleBillPaid}
            onOpenNewFixedBill={onOpenNewFixedBill}
            onOpenEditFixedBill={onOpenEditFixedBill}
            onQuickSetBillCard={onQuickSetBillCard}
          />

          <OverviewCardsList
            cardSummaries={summary.cardSummaries}
            totalCardsInvoice={summary.totalCardsInvoice}
            profile={profile}
            onToggleCardPaid={onToggleCardPaid}
            onGoToCards={onGoToCards}
          />
        </>
      )}
    </div>
  );
};
