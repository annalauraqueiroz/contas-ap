import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  CheckCircle2,
  History,
  PiggyBank,
  RefreshCw,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { PiggyBankEntry, PiggyBankGoal } from '../../types/finance';
import {
  buildPiggyEvolutionSeries,
  centsToAmount,
  formatBRL,
  formatFullBrDate,
  formatShortBrDate,
  getPiggyBankProgress,
  sortPiggyEntriesNewestFirst,
} from '../../utils/calculations';
import { CdiRatesCache, getLocalTodayIso } from '../../services/cdiService';
import { CdiSyncStatus } from '../../hooks/useCdiRates';
import { ActionIconButtons } from '../ui/ActionIconButtons';
import { CurrencyInput } from '../ui/CurrencyInput';
import { PiggyEvolutionChart } from './PiggyEvolutionChart';

interface PiggyBankDetailViewProps {
  goal: PiggyBankGoal;
  isIncomeSource?: boolean;
  onToggleIncomeSource?: () => void;
  cdiCache: CdiRatesCache | null;
  cdiStatus: CdiSyncStatus;
  onRefreshCdi: () => void;
  onBack: () => void;
  onEditGoal: () => void;
  onDeleteGoal: () => void;
  onAddEntry: (entry: Omit<PiggyBankEntry, 'id'>) => void;
  onDeleteEntry: (entryId: string) => void;
}

export const PiggyBankDetailView: React.FC<PiggyBankDetailViewProps> = ({
  goal,
  isIncomeSource = false,
  onToggleIncomeSource,
  cdiCache,
  cdiStatus,
  onRefreshCdi,
  onBack,
  onEditGoal,
  onDeleteGoal,
  onAddEntry,
  onDeleteEntry,
}) => {
  const [actionType, setActionType] = useState<'deposit' | 'withdraw' | null>(null);
  const [amountCents, setAmountCents] = useState(0);
  const [dateInput, setDateInput] = useState(() => getLocalTodayIso());
  const [noteInput, setNoteInput] = useState('');

  const progress = useMemo(
    () => getPiggyBankProgress(goal, cdiCache),
    [goal, cdiCache]
  );
  const evolutionSeries = useMemo(
    () => buildPiggyEvolutionSeries(goal, cdiCache),
    [goal, cdiCache]
  );
  const newestEntries = useMemo(
    () => sortPiggyEntriesNewestFirst(goal.entries),
    [goal.entries]
  );

  const yieldCfg = goal.yieldConfig?.enabled ? goal.yieldConfig : null;
  const effectiveAnnualRate =
    yieldCfg && cdiCache?.annualRate
      ? (cdiCache.annualRate * yieldCfg.cdiPercent) / 100
      : null;

  const openAction = (type: 'deposit' | 'withdraw') => {
    setActionType(type);
    setAmountCents(0);
    setDateInput(getLocalTodayIso());
    setNoteInput('');
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionType || amountCents <= 0) return;
    const rawAmount = centsToAmount(amountCents);
    const amount =
      actionType === 'withdraw' ? Math.min(rawAmount, progress.balance) : rawAmount;
    if (amount <= 0) return;

    onAddEntry({
      type: actionType,
      amount,
      date: dateInput || getLocalTodayIso(),
      note: noteInput.trim() || undefined,
    });
    setActionType(null);
    setAmountCents(0);
    setNoteInput('');
  };

  return (
    <div className="space-y-4">
      {/* Navegação superior */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Caixinhas
        </button>

        <ActionIconButtons
          onEdit={onEditGoal}
          onDelete={onDeleteGoal}
          editLabel="Editar caixinha"
          deleteLabel="Excluir caixinha"
        />
      </div>

      {/* Hero Card da Caixinha */}
      <section
        className={`rounded-3xl bg-gradient-to-br ${goal.gradient} text-white p-5 shadow-xl space-y-4`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-2xl shrink-0">
              {goal.mode === 'free' && goal.emoji === '🐷' ? (
                <PiggyBank className="w-6 h-6 text-white" />
              ) : (
                <span>{goal.emoji}</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-white/80 uppercase tracking-wider">
                {goal.mode === 'target' ? 'Objetivo com meta' : 'Porquinho livre'}
              </p>
              <h2 className="text-lg font-extrabold leading-tight truncate">{goal.name}</h2>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            {progress.pct !== null ? (
              <span className="px-2.5 py-1 rounded-full bg-white/20 text-white text-xs font-extrabold tabular-nums">
                {progress.pct.toFixed(0)}%
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-white/20 text-white text-xs font-bold">
                🐷 Livre
              </span>
            )}
            {yieldCfg && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/25 text-white text-[10px] font-bold tabular-nums">
                <TrendingUp className="w-3 h-3" />
                {yieldCfg.cdiPercent}% CDI
              </span>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs text-white/80">
            {yieldCfg
              ? yieldCfg.taxMode === 'gross'
                ? 'Saldo total (com rendimento bruto)'
                : 'Saldo total líquido (com CDI)'
              : 'Total guardado'}
          </p>
          <p className="text-3xl font-extrabold tabular-nums tracking-tight mt-0.5">
            {formatBRL(progress.balance)}
          </p>
          {yieldCfg && (
            <p className="text-[11px] text-white/90 font-semibold tabular-nums mt-1">
              Guardado {formatBRL(progress.principalBalance)}
              {progress.netYield > 0
                ? ` · + ${formatBRL(progress.netYield)} de rendimento`
                : ' · Rende a partir do próximo dia útil'}
            </p>
          )}
        </div>

        {/* Barra de meta OU selo bonitinho do porquinho livre */}
        {progress.target !== null && progress.pct !== null && progress.remaining !== null ? (
          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-white/90">
                {progress.isCompleted
                  ? '🎉 Meta atingida! Parabéns!'
                  : `Faltam ${formatBRL(progress.remaining)}`}
              </span>
              <span className="text-white/80">Meta: {formatBRL(progress.target)}</span>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-black/20 px-3.5 py-2.5 flex items-center gap-2.5 text-xs">
            <span className="text-xl leading-none">🐷</span>
            <p className="text-white/90 leading-snug">
              Guardando no seu ritmo — cada valor depositado conta na sua evolução!
            </p>
          </div>
        )}

        {/* Botões Guardar e Retirar */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => openAction('deposit')}
            className="py-2.5 px-3 rounded-xl bg-white text-slate-900 hover:bg-slate-50 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.98]"
          >
            <ArrowUpCircle className="w-4 h-4 text-emerald-600" />
            Guardar dinheiro
          </button>
          <button
            type="button"
            disabled={progress.balance <= 0}
            onClick={() => openAction('withdraw')}
            className="py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
          >
            <ArrowDownCircle className="w-4 h-4" />
            Retirar
          </button>
        </div>
      </section>

      {/* Vínculo opcional: usar esta caixinha como fonte de renda principal */}
      {onToggleIncomeSource && (
        <section
          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition ${
            isIncomeSource
              ? 'bg-emerald-50/90 border-emerald-300'
              : 'bg-white border-slate-200/80'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                isIncomeSource
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {isIncomeSource ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Wallet className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900">
                {isIncomeSource
                  ? 'Usada como sua renda principal'
                  : 'Usar esta caixinha como renda'}
              </p>
              <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                {isIncomeSource
                  ? 'Contas pagas, faturas pagas e gastos no Pix/Débito descontam automaticamente daqui.'
                  : 'Substitui a renda fixa pelo saldo e rendimento CDI desta caixinha.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleIncomeSource}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
              isIncomeSource
                ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
            }`}
          >
            {isIncomeSource ? 'Desvincular' : 'Ativar'}
          </button>
        </section>
      )}

      {/* Card de Detalhamento do Rendimento Automático (CDI) */}
      {yieldCfg && (
        <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Rendimento · {yieldCfg.cdiPercent}% do CDI
              </h3>
            </div>
            <button
              type="button"
              onClick={onRefreshCdi}
              disabled={cdiStatus === 'loading'}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/80 disabled:opacity-50 text-[11px] font-bold text-slate-700 transition shrink-0"
              title="Atualizar taxa oficial do CDI"
            >
              <RefreshCw
                className={`w-3 h-3 ${cdiStatus === 'loading' ? 'animate-spin' : ''}`}
              />
              {cdiStatus === 'loading' ? 'Atualizando...' : 'Atualizar'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
              <p className="text-[10px] font-semibold text-slate-500">Você guardou</p>
              <p className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">
                {formatBRL(progress.principalBalance)}
              </p>
            </div>

            <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2.5">
              <p className="text-[10px] font-semibold text-emerald-700">
                {yieldCfg.taxMode === 'gross' ? 'Rendimento bruto' : 'Rendeu líquido'}
              </p>
              <p className="text-xs sm:text-sm font-extrabold text-emerald-700 tabular-nums mt-0.5">
                + {formatBRL(progress.netYield)}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
              <p className="text-[10px] font-semibold text-slate-500">Previsão / mês</p>
              <p className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">
                ~ {formatBRL(progress.estimatedMonthlyYield)}
              </p>
            </div>
          </div>

          {yieldCfg.taxMode === 'net' && progress.grossYield > 0 && (
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600 tabular-nums">
              <span>
                Bruto: <strong className="text-slate-800">{formatBRL(progress.grossYield)}</strong>
              </span>
              <span>
                Impostos est. (IR{progress.estimatedIof > 0 ? ' + IOF' : ''}):{' '}
                <strong className="text-rose-600">− {formatBRL(progress.estimatedTaxes)}</strong>
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500">
            <span>
              {cdiCache
                ? `CDI atual: ${cdiCache.annualRate.toFixed(2).replace('.', ',')}% a.a.${
                    effectiveAnnualRate
                      ? ` (sua caixinha: ${effectiveAnnualRate.toFixed(2).replace('.', ',')}% a.a.)`
                      : ''
                  }`
                : 'Aguardando conexão para buscar o CDI do Banco Central'}
            </span>
            {cdiCache?.latestRateDate && (
              <span className="tabular-nums font-semibold">
                {cdiCache.source === 'bcb'
                  ? `BCB até ${formatShortBrDate(cdiCache.latestRateDate)}`
                  : `Ref. ${formatShortBrDate(cdiCache.latestRateDate)}`}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Formulário inline rápido para Guardar / Retirar */}
      {actionType && (
        <form
          onSubmit={handleSubmitEntry}
          className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              {actionType === 'deposit' ? (
                <>
                  <ArrowUpCircle className="w-4 h-4 text-emerald-600" />
                  Guardar na caixinha
                </>
              ) : (
                <>
                  <ArrowDownCircle className="w-4 h-4 text-rose-600" />
                  Retirar da caixinha
                </>
              )}
            </h3>
            <button
              type="button"
              onClick={() => setActionType(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              aria-label="Cancelar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <CurrencyInput
            cents={amountCents}
            onChangeCents={setAmountCents}
            autoFocus
            ariaLabel={actionType === 'deposit' ? 'Valor a guardar' : 'Valor a retirar'}
          />

          {actionType === 'withdraw' && centsToAmount(amountCents) > progress.balance && (
            <p className="text-[11px] font-semibold text-amber-700">
              Saldo disponível: {formatBRL(progress.balance)} (a retirada será limitada ao saldo).
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              placeholder="Descrição opcional (ex: Sobra do mês, Extra...)"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="sm:col-span-7 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="sm:col-span-5 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={amountCents <= 0}
            className={`w-full py-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-45 transition ${
              actionType === 'deposit'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {actionType === 'deposit' ? 'Confirmar depósito' : 'Confirmar retirada'}
            {amountCents > 0 ? ` · ${formatBRL(centsToAmount(amountCents))}` : ''}
          </button>
        </form>
      )}

      {/* Gráfico de Evolução */}
      <PiggyEvolutionChart series={evolutionSeries} targetAmount={progress.target} />

      {/* Histórico de Movimentações */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <History className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">Histórico</h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            {newestEntries.length}{' '}
            {newestEntries.length === 1 ? 'movimentação' : 'movimentações'}
          </span>
        </div>

        {newestEntries.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-3">
            Nenhuma movimentação ainda. Toque em "Guardar dinheiro" acima para começar!
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {newestEntries.map((entry) => {
              const isDeposit = entry.type === 'deposit';
              return (
                <div
                  key={entry.id}
                  className="py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isDeposit
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {isDeposit ? (
                        <ArrowUpCircle className="w-4 h-4" />
                      ) : (
                        <ArrowDownCircle className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {entry.note || (isDeposit ? 'Depósito' : 'Retirada')}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums flex items-center gap-1.5">
                        <span>{formatFullBrDate(entry.date)}</span>
                        {entry.linkedKey && (
                          <span className="px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-600 text-[9px] font-bold uppercase tracking-wide">
                            Auto
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <p
                      className={`text-sm font-extrabold tabular-nums ${
                        isDeposit ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {isDeposit ? '+' : '−'} {formatBRL(entry.amount)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition"
                      aria-label="Excluir movimentação"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
