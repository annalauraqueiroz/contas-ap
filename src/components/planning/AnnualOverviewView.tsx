import React, { useMemo, useState } from 'react';
import { ArrowRight, BarChart3, PiggyBank, TrendingDown, TrendingUp } from 'lucide-react';
import { FinanceState } from '../../types/finance';
import { formatBRL, MONTH_NAMES, MONTH_SHORT, MonthSummary } from '../../utils/calculations';
import { AnnualProjectionTable } from '../settings/AnnualProjectionTable';

interface AnnualOverviewViewProps {
  state: FinanceState;
  currentYear: number;
  currentMonthKey: string;
  annualSummaries: MonthSummary[];
  onSelectMonth: (monthKey: string) => void;
  onExportCsv: () => void;
}

export const AnnualOverviewView: React.FC<AnnualOverviewViewProps> = ({
  state,
  currentYear,
  currentMonthKey,
  annualSummaries,
  onSelectMonth,
  onExportCsv,
}) => {
  const [focusedIdx, setFocusedIdx] = useState<number>(() => {
    const idx = annualSummaries.findIndex((s) => s.monthKey === currentMonthKey);
    return idx >= 0 ? idx : 0;
  });

  const totals = useMemo(() => {
    let totalInflows = 0;
    let totalOutflows = 0;
    let totalRemaining = 0;
    let totalReserve = 0;
    for (const s of annualSummaries) {
      totalInflows += s.totalInflowsGross;
      totalOutflows += s.totalOutflowsGross;
      totalRemaining += s.remainingBudget;
      totalReserve += s.personalReserveTotal + s.sharedReserveTotal;
    }
    return { totalInflows, totalOutflows, totalRemaining, totalReserve };
  }, [annualSummaries]);

  const maxBarValue = useMemo(() => {
    return Math.max(
      1,
      ...annualSummaries.map((s) =>
        Math.max(s.totalOutflowsGross, Math.abs(s.remainingBudget), s.totalInflowsGross)
      )
    );
  }, [annualSummaries]);

  const focusedSummary = annualSummaries[focusedIdx] ?? annualSummaries[0];

  return (
    <div className="space-y-4">
      {/* Resumo consolidado dos 12 meses */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white p-5 shadow-xl shadow-slate-900/15 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              Projeção Anual · {currentYear}
            </p>
            <p className="text-xs text-slate-300 mt-1">Sobra acumulada nos 12 meses</p>
            <p
              className={`text-2xl sm:text-3xl font-extrabold tabular-nums mt-0.5 ${
                totals.totalRemaining >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatBRL(totals.totalRemaining)}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
              totals.totalRemaining >= 0
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {totals.totalRemaining >= 0 ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5" />
            )}
            12 meses
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-800">
          <div>
            <p className="text-[11px] text-slate-400">Entradas</p>
            <p className="text-xs sm:text-sm font-bold tabular-nums text-white mt-0.5">
              {formatBRL(totals.totalInflows)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Gastos</p>
            <p className="text-xs sm:text-sm font-bold tabular-nums text-white mt-0.5">
              {formatBRL(totals.totalOutflows)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <PiggyBank className="w-3 h-3 text-emerald-400" />
              Reservas
            </p>
            <p className="text-xs sm:text-sm font-bold tabular-nums text-emerald-300 mt-0.5">
              {formatBRL(totals.totalReserve)}
            </p>
          </div>
        </div>
      </section>

      {/* Gráfico visual dos 12 meses: Gastos vs Sobra */}
      <section className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Gastos × Sobra por mês</h3>
            <p className="text-[11px] text-slate-500">
              Toque em qualquer mês para inspecionar os números
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-[10px] font-semibold text-slate-500 shrink-0">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-slate-400" />
              Gastos
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-emerald-500" />
              Sobra
            </span>
          </div>
        </div>

        {/* 12 colunas de barras */}
        <div className="grid grid-cols-12 gap-1 items-end h-36 pt-2">
          {annualSummaries.map((s, idx) => {
            const spentPct = Math.max(4, (s.totalOutflowsGross / maxBarValue) * 100);
            const remainPct = Math.max(
              s.remainingBudget !== 0 ? 4 : 0,
              (Math.abs(s.remainingBudget) / maxBarValue) * 100
            );
            const isFocused = idx === focusedIdx;
            const isPositive = s.remainingBudget >= 0;

            return (
              <button
                key={s.monthKey}
                type="button"
                onClick={() => setFocusedIdx(idx)}
                className={`flex flex-col items-center gap-1 h-full justify-end rounded-lg py-1 transition ${
                  isFocused ? 'bg-emerald-50 ring-1 ring-emerald-400' : 'hover:bg-slate-50'
                }`}
                aria-label={`${MONTH_NAMES[idx]}: gastos ${formatBRL(s.totalOutflowsGross)}, sobra ${formatBRL(s.remainingBudget)}`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-0.5 px-0.5">
                  <div
                    className="w-1.5 sm:w-2 rounded-t-sm bg-slate-400/80 transition-all duration-300"
                    style={{ height: `${Math.min(100, spentPct)}%` }}
                  />
                  <div
                    className={`w-1.5 sm:w-2 rounded-t-sm transition-all duration-300 ${
                      isPositive ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                    style={{ height: `${Math.min(100, remainPct)}%` }}
                  />
                </div>
                <span
                  className={`text-[9px] font-bold leading-none ${
                    isFocused ? 'text-emerald-800' : 'text-slate-500'
                  }`}
                >
                  {MONTH_SHORT[idx]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Detalhe do mês selecionado no gráfico */}
        {focusedSummary && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900">
                {MONTH_NAMES[focusedIdx]} {currentYear}
              </p>
              <p className="text-[11px] text-slate-600 tabular-nums mt-0.5">
                Gastos: <strong className="text-slate-900">{formatBRL(focusedSummary.totalOutflowsGross)}</strong>
                {' · '}
                Sobra:{' '}
                <strong
                  className={
                    focusedSummary.remainingBudget >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }
                >
                  {formatBRL(focusedSummary.remainingBudget)}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectMonth(focusedSummary.monthKey)}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 transition"
            >
              Abrir mês
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        )}
      </section>

      {/* Tabela completa da projeção anual (reutilizada!) */}
      <AnnualProjectionTable
        state={state}
        currentYear={currentYear}
        currentMonthKey={currentMonthKey}
        annualSummaries={annualSummaries}
        onSelectMonth={onSelectMonth}
        onExportCsv={onExportCsv}
      />
    </div>
  );
};
