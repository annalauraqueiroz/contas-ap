import React from 'react';
import { ChevronRight, PiggyBank, TrendingDown, TrendingUp } from 'lucide-react';
import { CyclePreferences, ProfileSettings } from '../../types/finance';
import {
  formatBRL,
  getDailySpendingInfo,
  getWarningMarkerPercent,
  MonthSummary,
  resolveBudgetZone,
} from '../../utils/calculations';

interface BudgetHeroCardProps {
  summary: MonthSummary;
  profile: ProfileSettings;
  cyclePrefs: CyclePreferences;
  openCardMonth: string;
  isPaymentMonth: boolean;
  isOpenCardMonth: boolean;
  onGoToPiggyBank: () => void;
}

export const BudgetHeroCard: React.FC<BudgetHeroCardProps> = ({
  summary,
  profile,
  cyclePrefs,
  openCardMonth,
  isPaymentMonth,
  isOpenCardMonth,
  onGoToPiggyBank,
}) => {
  const ownerGreeting =
    profile.ownerName && profile.ownerName !== 'Você'
      ? `Olá, ${profile.ownerName}!`
      : 'Olá!';
  const warningThreshold = profile.warningThreshold ?? 0;
  const isPositive = summary.remainingBudget >= 0;

  const budgetZone = resolveBudgetZone(
    summary.remainingBudget,
    summary.freeBudgetUsedPct,
    warningThreshold
  );
  const warningMarkerPct = getWarningMarkerPercent(summary.freeBudgetTotal, warningThreshold);
  const dailyInfo = getDailySpendingInfo(
    summary.monthKey,
    summary.remainingBudget,
    cyclePrefs,
    openCardMonth
  );

  return (
    <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white p-5 shadow-xl shadow-slate-900/15 overflow-hidden">
      {/* Linha superior: Saudação + selo de ciclo à esquerda, % do livre à direita */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <p className="text-sm font-extrabold text-white">{ownerGreeting}</p>
          {isOpenCardMonth && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 whitespace-nowrap">
              Fatura aberta
            </span>
          )}
          {isPaymentMonth && !isOpenCardMonth && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200 whitespace-nowrap">
              Contas a pagar
            </span>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 whitespace-nowrap ${
            budgetZone === 'over' || budgetZone === 'critical'
              ? 'bg-rose-500/20 text-rose-300'
              : budgetZone === 'warning'
              ? 'bg-orange-500/20 text-orange-300'
              : budgetZone === 'attention'
              ? 'bg-amber-400/20 text-amber-300'
              : 'bg-emerald-500/15 text-emerald-300'
          }`}
          title="Percentual do seu orçamento livre (após fixas e reserva) já gasto"
        >
          {isPositive ? (
            <TrendingUp className="w-3.5 h-3.5" />
          ) : (
            <TrendingDown className="w-3.5 h-3.5" />
          )}
          {summary.freeBudgetUsedPct.toFixed(0)}% do livre
        </span>
      </div>

      {/* Valor principal em largura total (nunca quebra o sinal negativo em outra linha) */}
      <div className="mt-2">
        <p className="text-xs text-slate-300">
          {budgetZone === 'over'
            ? 'Seu orçamento deste mês passou em'
            : 'Você ainda pode gastar no mês'}
        </p>
        <p
          className={`mt-0.5 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums whitespace-nowrap ${
            budgetZone === 'over' || budgetZone === 'critical'
              ? 'text-rose-400'
              : budgetZone === 'warning'
              ? 'text-orange-400'
              : budgetZone === 'attention'
              ? 'text-amber-300'
              : 'text-emerald-400'
          }`}
        >
          {formatBRL(summary.remainingBudget)}
        </p>
        {dailyInfo && (
          <p className="mt-1 text-xs text-slate-300 tabular-nums">
            ≈ <strong className="text-white">{formatBRL(dailyInfo.dailyAmount)}/dia</strong>{' '}
            <span className="text-slate-400">{dailyInfo.label}</span>
          </p>
        )}
      </div>

      {/* Avisos de Economia */}
      {budgetZone === 'warning' && warningThreshold > 0 && (
        <div className="mt-3 rounded-2xl bg-orange-500/20 border border-orange-400/35 px-3.5 py-2.5 flex items-center gap-2.5 text-xs">
          <span className="text-lg leading-none shrink-0">✋</span>
          <p className="text-orange-100 leading-snug">
            <strong className="text-orange-300">Hora de dar uma segurada!</strong> Sua sobra chegou
            abaixo de <strong className="tabular-nums">{formatBRL(warningThreshold)}</strong>.
          </p>
        </div>
      )}

      {budgetZone === 'critical' && (
        <div className="mt-3 rounded-2xl bg-rose-500/20 border border-rose-400/35 px-3.5 py-2.5 flex items-center gap-2.5 text-xs">
          <span className="text-lg leading-none shrink-0">🔥</span>
          <p className="text-rose-100 leading-snug">
            <strong className="text-rose-300">Quase no limite!</strong> Restam apenas{' '}
            <strong className="tabular-nums">{formatBRL(summary.remainingBudget)}</strong> no seu
            orçamento deste mês.
          </p>
        </div>
      )}

      {budgetZone === 'over' && (
        <div className="mt-3 rounded-2xl bg-rose-500/25 border border-rose-400/40 px-3.5 py-2.5 flex items-center gap-2.5 text-xs">
          <span className="text-lg leading-none shrink-0">🚨</span>
          <p className="text-rose-100 leading-snug">
            <strong className="text-rose-300">Opa, sinal vermelho!</strong> Você ultrapassou o
            orçamento deste mês em{' '}
            <strong className="tabular-nums">
              {formatBRL(Math.abs(summary.remainingBudget))}
            </strong>
            .
          </p>
        </div>
      )}

      {/* Barra do Orçamento Livre + marcação do limite */}
      <div className="mt-4 space-y-1.5">
        <div className="relative h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              budgetZone === 'over' || budgetZone === 'critical'
                ? 'bg-rose-500'
                : budgetZone === 'warning'
                ? 'bg-orange-500'
                : budgetZone === 'attention'
                ? 'bg-amber-400'
                : 'bg-emerald-400'
            }`}
            style={{ width: `${Math.min(100, summary.freeBudgetUsedPct)}%` }}
          />
          {warningMarkerPct !== null && (
            <span
              className="absolute top-0 bottom-0 w-0.5 bg-white/80"
              style={{ left: `${warningMarkerPct}%` }}
              title={`Limite de economia: sobrando ${formatBRL(warningThreshold)}`}
            />
          )}
        </div>
        {summary.freeBudgetTotal > 0 && (
          <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
            <span>Gasto livre: {formatBRL(summary.freeBudgetUsed)}</span>
            <span>Livre no mês: {formatBRL(summary.freeBudgetTotal)}</span>
          </div>
        )}
      </div>

      {/* 3 Métricas */}
      <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-slate-800">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-400">Entradas</p>
          <p className="text-sm font-bold tabular-nums text-white">
            {formatBRL(summary.totalInflowsGross)}
          </p>
          {summary.incomeSource === 'piggy_bank' ? (
            <p className="text-[10px] text-emerald-300 tabular-nums truncate">
              🐷 {summary.linkedPiggyBankName || 'Caixinha'}
              {summary.linkedPiggyBankEstimatedYield && summary.linkedPiggyBankEstimatedYield > 0
                ? ` · +${formatBRL(summary.linkedPiggyBankEstimatedYield)}`
                : ''}
            </p>
          ) : (
            <p className="text-[10px] text-slate-400 tabular-nums truncate">
              Renda {formatBRL(summary.salary + summary.extraIncome + summary.scheduledIncomesTotal)}
            </p>
          )}
        </div>
        <div>
          <p className="text-[11px] text-slate-400">Total Contas</p>
          <p className="text-sm font-bold tabular-nums text-white">
            {formatBRL(summary.totalOutflowsGross)}
          </p>
          <p className="text-[10px] text-slate-400 tabular-nums">
            Cartões {formatBRL(summary.totalCardsInvoice)}
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToPiggyBank}
          className="text-left rounded-xl -m-1.5 p-1.5 hover:bg-white/5 active:scale-[0.98] transition group min-w-0"
          aria-label="Abrir PigBank"
        >
          <p className="text-[11px] text-slate-400 flex items-center gap-1">
            <PiggyBank className="w-3 h-3 text-emerald-400 shrink-0" />
            <span>Reserva</span>
            <ChevronRight className="w-3 h-3 text-slate-500 group-hover:text-emerald-300 transition shrink-0" />
          </p>
          <p className="text-sm font-bold tabular-nums text-emerald-300">
            {formatBRL(summary.personalReserveTotal + summary.sharedReserveTotal)}
          </p>
          <p className="text-[10px] text-slate-400 tabular-nums truncate">
            {summary.sharedReserveTotal > 0 && summary.personalReserveTotal > 0
              ? `Casa ${formatBRL(summary.sharedReserveTotal)} · Pess. ${formatBRL(summary.personalReserveTotal)}`
              : summary.sharedReserveTotal > 0
              ? 'Reserva da Casa'
              : summary.personalReserveTotal > 0
              ? 'Reserva Pessoal'
              : 'abrir PigBank'}
          </p>
        </button>
      </div>
    </section>
  );
};
