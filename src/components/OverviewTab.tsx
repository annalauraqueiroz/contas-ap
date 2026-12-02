import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  LayoutDashboard,
  PieChart,
  PiggyBank,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  CreditCard,
  CyclePreferences,
  FixedBill,
  IncomeEntry,
  ProfileSettings,
  Transaction,
} from '../types/finance';
import { formatBRL, MonthSummary } from '../utils/calculations';
import { PersonalInsightsView } from './PersonalInsightsView';
import { BudgetHeroCard } from './overview/BudgetHeroCard';
import { FixedBillsSection } from './overview/FixedBillsSection';
import { OverviewCardsList } from './overview/OverviewCardsList';
import { ScheduledIncomesSection } from './overview/ScheduledIncomesSection';
import { SegmentedControl } from './ui/SegmentedControl';

interface OverviewTabProps {
  subView: 'general' | 'insights';
  onChangeSubView: (view: 'general' | 'insights') => void;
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
  onOpenAddIncome: () => void;
  onToggleIncomeReceived: (incomeId: string) => void;
  onEditIncome: (income: IncomeEntry) => void;
  onDeleteIncome: (incomeId: string) => void;
  onGoToPiggyBank: () => void;
  onGoToCouple: () => void;
  onGoToCards: (cardId?: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  subView,
  onChangeSubView,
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
  onOpenAddIncome,
  onToggleIncomeReceived,
  onEditIncome,
  onDeleteIncome,
  onGoToPiggyBank,
  onGoToCouple,
  onGoToCards,
}) => {
  const partnerName = profile.partnerName || 'Parceiro(a)';
  const touchRef = useRef<{ x: number; y: number; axis: 'h' | 'v' | null } | null>(null);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDraggingH, setIsDraggingH] = useState(false);
  const [isAnimatingSlide, setIsAnimatingSlide] = useState(false);

  // Mantém ambos os painéis visíveis durante a animação de slide (320ms) e depois ajusta a altura ao painel ativo
  useEffect(() => {
    setIsAnimatingSlide(true);
    const timer = window.setTimeout(() => setIsAnimatingSlide(false), 340);
    return () => window.clearTimeout(timer);
  }, [subView]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY, axis: null };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - touchRef.current.x;
    const dy = t.clientY - touchRef.current.y;

    if (touchRef.current.axis === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      touchRef.current.axis = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'h' : 'v';
    }

    if (touchRef.current.axis !== 'h') return;

    setIsDraggingH(true);
    // Efeito elástico suave nas bordas externas; deslize 1:1 na direção da outra aba
    const isPastLeftEdge = subView === 'general' && dx > 0;
    const isPastRightEdge = subView === 'insights' && dx < 0;
    setDragOffsetPx(isPastLeftEdge || isPastRightEdge ? dx * 0.25 : dx);
  };

  const finishTouch = () => {
    if (!touchRef.current) return;
    const wasHorizontal = touchRef.current.axis === 'h';
    touchRef.current = null;

    if (wasHorizontal) {
      if (dragOffsetPx < -55 && subView === 'general') {
        onChangeSubView('insights');
      } else if (dragOffsetPx > 55 && subView === 'insights') {
        onChangeSubView('general');
      } else {
        // Anima suavemente o retorno elástico para a aba atual
        setIsAnimatingSlide(true);
        window.setTimeout(() => setIsAnimatingSlide(false), 340);
      }
    }
    setDragOffsetPx(0);
    setIsDraggingH(false);
  };

  const showBothPanes = isDraggingH || isAnimatingSlide;

  return (
    <div
      className="space-y-4"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={finishTouch}
      onTouchCancel={finishTouch}
    >
      <SegmentedControl
        value={subView}
        onChange={onChangeSubView}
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

      {/* Viewport horizontal de slide real (acompanha o dedo e desliza suavemente ao tocar nas abas) */}
      <div className="overflow-x-hidden -mx-2">
        <div
          className={`flex items-start w-[200%] will-change-transform ${
            isDraggingH
              ? ''
              : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{
            transform: `translate3d(calc(${
              subView === 'general' ? '0%' : '-50%'
            } + ${dragOffsetPx}px), 0, 0)`,
          }}
        >
          {/* Painel 1: Visão Geral */}
          <div
            className={`w-1/2 px-2 space-y-4 transition-opacity duration-200 ${
              subView !== 'general'
                ? showBothPanes
                  ? 'max-h-[85vh] overflow-hidden opacity-75 pointer-events-none'
                  : 'h-0 overflow-hidden opacity-0 pointer-events-none'
                : 'opacity-100'
            }`}
          >
            <BudgetHeroCard
            summary={summary}
            profile={profile}
            cyclePrefs={cyclePrefs}
            openCardMonth={openCardMonth}
            isPaymentMonth={isPaymentMonth}
            isOpenCardMonth={isOpenCardMonth}
            onGoToPiggyBank={onGoToPiggyBank}
          />

          {/* Atalhos rápidos: botão compacto do PigBank à esquerda + Acerto da Casa */}
          {profile.hasPartner && (
            <div className="flex items-stretch gap-2.5">
              <button
                type="button"
                onClick={onGoToPiggyBank}
                aria-label="Abrir PigBank"
                className="w-[84px] sm:w-[92px] shrink-0 rounded-2xl bg-white border border-slate-200/80 p-2.5 flex flex-col items-center justify-center gap-1.5 hover:border-emerald-300 transition active:scale-[0.96] shadow-xs"
              >
                <div className="relative w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <PiggyBank className="w-6 h-6 stroke-[2]" />
                  <Sparkles className="w-3 h-3 text-amber-400 absolute -top-0.5 -right-0.5" />
                </div>
                <span className="text-[11px] font-bold text-slate-700 leading-none">
                  PigBank
                </span>
              </button>

              <button
                type="button"
                onClick={onGoToCouple}
                className="flex-1 min-w-0 text-left rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 p-3.5 flex items-center justify-between gap-2.5 hover:border-emerald-300 transition active:scale-[0.98]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-emerald-600/20">
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-[11px] font-semibold text-emerald-800 truncate">
                        Acerto com {partnerName}
                      </p>
                      {isCoupleSettled && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-600 text-white">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          Acertado
                        </span>
                      )}
                    </div>
                    {Math.abs(summary.netOwnerToPartner) < 0.01 ? (
                      <p className="text-sm font-extrabold text-slate-900">
                        Tudo zerado este mês
                      </p>
                    ) : summary.netOwnerToPartner > 0 ? (
                      <p className="text-sm font-extrabold text-slate-900 tabular-nums truncate">
                        Você envia {formatBRL(summary.netOwnerToPartner)}
                      </p>
                    ) : (
                      <p className="text-sm font-extrabold text-emerald-700 tabular-nums truncate">
                        {partnerName} envia {formatBRL(Math.abs(summary.netOwnerToPartner))}
                      </p>
                    )}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-700 shrink-0" />
              </button>
            </div>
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

          <ScheduledIncomesSection
            items={summary.monthlyIncomes}
            total={summary.scheduledIncomesTotal}
            onToggleReceived={onToggleIncomeReceived}
            onOpenNewIncome={onOpenAddIncome}
            onEditIncome={onEditIncome}
            onDeleteIncome={onDeleteIncome}
          />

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
          </div>

          {/* Painel 2: Meus Gastos */}
          <div
            className={`w-1/2 px-2 space-y-4 transition-opacity duration-200 ${
              subView !== 'insights'
                ? showBothPanes
                  ? 'max-h-[85vh] overflow-hidden opacity-75 pointer-events-none'
                  : 'h-0 overflow-hidden opacity-0 pointer-events-none'
                : 'opacity-100'
            }`}
          >
            <PersonalInsightsView
              summary={summary}
              profile={profile}
              cards={cards}
              allTransactions={allTransactions}
              onEditTransaction={onEditTransaction}
              onDeleteTransaction={onDeleteTransaction}
              onOpenAddSubscription={onOpenAddSubscription}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
