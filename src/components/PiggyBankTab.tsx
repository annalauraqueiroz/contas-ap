import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  PiggyBank,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { PiggyBankEntry, PiggyBankGoal } from '../types/finance';
import {
  formatBRL,
  formatShortBrDate,
  getPiggyBankProgress,
} from '../utils/calculations';
import { SavePiggyBankPayload } from '../hooks/useFinanceStore';
import { CdiSyncStatus, useCdiRates } from '../hooks/useCdiRates';
import { CdiRatesCache } from '../services/cdiService';
import { PiggyBankDetailView } from './piggybank/PiggyBankDetailView';
import { PiggyBankFormModal } from './piggybank/PiggyBankFormModal';

interface PiggyBankTabProps {
  goals: PiggyBankGoal[];
  incomePiggyBankId?: string;
  cdiCache?: CdiRatesCache | null;
  cdiStatus?: CdiSyncStatus;
  onRefreshCdi?: () => Promise<void>;
  onToggleIncomeSource?: (goalId: string | null) => void;
  onSaveGoal: (payload: SavePiggyBankPayload) => void;
  onDeleteGoal: (goalId: string) => void;
  onAddEntry: (goalId: string, entry: Omit<PiggyBankEntry, 'id'>) => void;
  onDeleteEntry: (goalId: string, entryId: string) => void;
}

export const PiggyBankTab: React.FC<PiggyBankTabProps> = ({
  goals,
  incomePiggyBankId,
  cdiCache: sharedCdiCache,
  cdiStatus: sharedCdiStatus,
  onRefreshCdi: sharedRefreshCdi,
  onToggleIncomeSource,
  onSaveGoal,
  onDeleteGoal,
  onAddEntry,
  onDeleteEntry,
}) => {
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<PiggyBankGoal | null>(null);

  // Busca/atualiza CDI automaticamente em localStorage quando modal abrir ou não houver hook pai
  const localCdi = useCdiRates(goals, isFormOpen && !sharedCdiCache);
  const cdiCache = sharedCdiCache ?? localCdi.cdiCache;
  const cdiStatus = sharedCdiStatus ?? localCdi.status;
  const refreshNow = sharedRefreshCdi ?? localCdi.refreshNow;

  const selectedGoal = useMemo(
    () => goals.find((g) => g.id === selectedGoalId) ?? null,
    [goals, selectedGoalId]
  );

  const progressByGoalId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getPiggyBankProgress>>();
    for (const g of goals) {
      map.set(g.id, getPiggyBankProgress(g, cdiCache));
    }
    return map;
  }, [goals, cdiCache]);

  const { totalSaved, totalYield, hasAnyYieldGoal } = useMemo(() => {
    let saved = 0;
    let yieldSum = 0;
    let anyYield = false;

    for (const g of goals) {
      const p = progressByGoalId.get(g.id);
      if (!p) continue;
      saved += p.balance;
      yieldSum += p.netYield;
      if (p.yieldEnabled) anyYield = true;
    }

    return {
      totalSaved: Number(saved.toFixed(2)),
      totalYield: Number(yieldSum.toFixed(2)),
      hasAnyYieldGoal: anyYield,
    };
  }, [goals, progressByGoalId]);

  const openCreateModal = () => {
    setEditingGoal(null);
    setIsFormOpen(true);
  };

  const openEditModal = (goal: PiggyBankGoal) => {
    setEditingGoal(goal);
    setIsFormOpen(true);
  };

  if (selectedGoal) {
    return (
      <>
        <PiggyBankDetailView
          goal={selectedGoal}
          isIncomeSource={incomePiggyBankId === selectedGoal.id}
          onToggleIncomeSource={
            onToggleIncomeSource
              ? () =>
                  onToggleIncomeSource(
                    incomePiggyBankId === selectedGoal.id ? null : selectedGoal.id
                  )
              : undefined
          }
          cdiCache={cdiCache}
          cdiStatus={cdiStatus}
          onRefreshCdi={() => {
            void refreshNow();
          }}
          onBack={() => setSelectedGoalId(null)}
          onEditGoal={() => openEditModal(selectedGoal)}
          onDeleteGoal={() => onDeleteGoal(selectedGoal.id)}
          onAddEntry={(entry) => onAddEntry(selectedGoal.id, entry)}
          onDeleteEntry={(entryId) => onDeleteEntry(selectedGoal.id, entryId)}
        />

        {isFormOpen && (
          <PiggyBankFormModal
            isOpen={isFormOpen}
            editingGoal={editingGoal}
            currentAnnualCdi={cdiCache?.annualRate ?? null}
            onClose={() => {
              setIsFormOpen(false);
              setEditingGoal(null);
            }}
            onSave={onSaveGoal}
          />
        )}
      </>
    );
  }

  return (
    <div className="space-y-4">
      {/* Hero Card — Total nas Caixinhas */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white p-5 shadow-xl shadow-slate-900/15 overflow-hidden">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
              <PiggyBank className="w-3.5 h-3.5 shrink-0" />
              PigBank · Suas Caixinhas
            </p>
            <p className="mt-1.5 text-xs text-slate-300">Total guardado</p>
            <p className="text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight mt-0.5 text-white">
              {formatBRL(totalSaved)}
            </p>
            {totalYield > 0 && (
              <p className="text-[11px] font-semibold text-emerald-300 tabular-nums mt-0.5 flex items-center gap-1">
                <TrendingUp className="w-3 h-3 shrink-0" />
                Inclui + {formatBRL(totalYield)} de rendimento CDI
              </p>
            )}
            <p className="text-[11px] text-slate-400 mt-1">
              {goals.length === 0
                ? 'Crie sua primeira caixinha para começar a juntar'
                : `${goals.length} ${goals.length === 1 ? 'caixinha criada' : 'caixinhas criadas'}`}
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition shadow-md"
          >
            <Plus className="w-4 h-4" />
            Caixinha
          </button>
        </div>

        {/* Rodapé discreto com status do CDI quando há caixinha rendendo */}
        {hasAnyYieldGoal && (
          <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-slate-300">
            <span className="truncate tabular-nums">
              {cdiCache
                ? `CDI ${cdiCache.annualRate.toFixed(2).replace('.', ',')}% a.a.${
                    cdiCache.latestRateDate
                      ? ` · até ${formatShortBrDate(cdiCache.latestRateDate)}`
                      : ''
                  }`
                : cdiStatus === 'loading'
                ? 'Buscando taxa oficial do CDI...'
                : 'CDI indisponível (modo offline)'}
            </span>
            <button
              type="button"
              onClick={() => {
                void refreshNow();
              }}
              disabled={cdiStatus === 'loading'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-50 text-[10px] font-bold text-white transition shrink-0"
            >
              <RefreshCw
                className={`w-3 h-3 ${cdiStatus === 'loading' ? 'animate-spin' : ''}`}
              />
              Atualizar CDI
            </button>
          </div>
        )}
      </section>

      {/* Lista de caixinhas */}
      {goals.length === 0 ? (
        <section className="rounded-3xl bg-white border border-slate-200/80 p-7 text-center space-y-3 shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto text-3xl">
            🐷
          </div>
          <div className="space-y-1 max-w-xs mx-auto">
            <h3 className="text-sm font-extrabold text-slate-900">
              Seu PigBank está prontinho!
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Crie caixinhas separadas para cada sonho: com <strong>meta definida</strong> (para
              ver quanto falta) ou <strong>porquinho livre</strong>, com opção de{' '}
              <strong>rendimento automático pelo CDI</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition"
          >
            <Sparkles className="w-4 h-4" />
            Criar primeira caixinha
          </button>
        </section>
      ) : (
        <div className="space-y-3">
          {goals.map((goal) => {
            const p = progressByGoalId.get(goal.id) ?? getPiggyBankProgress(goal, cdiCache);
            const isTarget = p.target !== null && p.pct !== null && p.remaining !== null;
            const yieldCfg = goal.yieldConfig?.enabled ? goal.yieldConfig : null;

            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => setSelectedGoalId(goal.id)}
                className="w-full text-left rounded-3xl bg-white border border-slate-200/80 overflow-hidden shadow-xs hover:border-emerald-300 transition active:scale-[0.99]"
              >
                {/* Faixa superior colorida */}
                <div className={`h-1.5 w-full bg-gradient-to-r ${goal.gradient}`} />

                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${goal.gradient} text-white flex items-center justify-center text-xl shrink-0 shadow-xs`}
                      >
                        {!isTarget && goal.emoji === '🐷' ? (
                          <PiggyBank className="w-5 h-5" />
                        ) : (
                          <span>{goal.emoji}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-extrabold text-slate-900 truncate">
                            {goal.name}
                          </p>
                          {incomePiggyBankId === goal.id && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold shrink-0">
                              <Wallet className="w-2.5 h-2.5" />
                              Renda ativa
                            </span>
                          )}
                          {yieldCfg && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10px] font-extrabold tabular-nums shrink-0">
                              <TrendingUp className="w-2.5 h-2.5" />
                              {yieldCfg.cdiPercent}% CDI
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {isTarget
                            ? `Meta ${formatBRL(p.target!)}`
                            : '🐷 Porquinho livre'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="text-right">
                        <p className="text-base font-extrabold tabular-nums text-slate-900">
                          {formatBRL(p.balance)}
                        </p>
                        {p.yieldEnabled && p.netYield > 0 ? (
                          <p className="text-[10px] font-bold tabular-nums text-emerald-700">
                            + {formatBRL(p.netYield)} rend.
                          </p>
                        ) : isTarget ? (
                          <p
                            className={`text-[10px] font-bold tabular-nums ${
                              p.isCompleted ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {p.isCompleted
                              ? '🎉 Concluída!'
                              : `Faltam ${formatBRL(p.remaining!)}`}
                          </p>
                        ) : null}
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </div>

                  {/* Acompanhamento: barra de progresso (com meta) OU porquinho fofo (livre) */}
                  {isTarget ? (
                    <div className="space-y-1">
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${goal.gradient} transition-all duration-500`}
                          style={{ width: `${p.pct!}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 tabular-nums">
                        <span>{p.pct!.toFixed(0)}% concluído</span>
                        <span>
                          {p.isCompleted
                            ? '🎉 Meta atingida!'
                            : `Faltam ${formatBRL(p.remaining!)}`}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span className="flex items-center gap-1.5 font-medium">
                        <span className="text-base leading-none">🐷</span>
                        {yieldCfg
                          ? `Rendendo ${yieldCfg.cdiPercent}% do CDI`
                          : 'Guardando no seu ritmo'}
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-700">
                        Guardar / Retirar →
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {isFormOpen && (
        <PiggyBankFormModal
          isOpen={isFormOpen}
          editingGoal={editingGoal}
          currentAnnualCdi={cdiCache?.annualRate ?? null}
          onClose={() => {
            setIsFormOpen(false);
            setEditingGoal(null);
          }}
          onSave={onSaveGoal}
        />
      )}
    </div>
  );
};
