import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  History,
  PiggyBank,
  Trash2,
  X,
} from 'lucide-react';
import { PiggyBankEntry, PiggyBankGoal } from '../../types/finance';
import {
  buildPiggyEvolutionSeries,
  centsToAmount,
  formatBRL,
  formatFullBrDate,
  getPiggyBankProgress,
  sortPiggyEntriesNewestFirst,
} from '../../utils/calculations';
import { ActionIconButtons } from '../ui/ActionIconButtons';
import { CurrencyInput } from '../ui/CurrencyInput';
import { PiggyEvolutionChart } from './PiggyEvolutionChart';

interface PiggyBankDetailViewProps {
  goal: PiggyBankGoal;
  onBack: () => void;
  onEditGoal: () => void;
  onDeleteGoal: () => void;
  onAddEntry: (entry: Omit<PiggyBankEntry, 'id'>) => void;
  onDeleteEntry: (entryId: string) => void;
}

export const PiggyBankDetailView: React.FC<PiggyBankDetailViewProps> = ({
  goal,
  onBack,
  onEditGoal,
  onDeleteGoal,
  onAddEntry,
  onDeleteEntry,
}) => {
  const [actionType, setActionType] = useState<'deposit' | 'withdraw' | null>(null);
  const [amountCents, setAmountCents] = useState(0);
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().slice(0, 10));
  const [noteInput, setNoteInput] = useState('');

  const progress = useMemo(() => getPiggyBankProgress(goal), [goal]);
  const evolutionSeries = useMemo(() => buildPiggyEvolutionSeries(goal), [goal]);
  const newestEntries = useMemo(() => sortPiggyEntriesNewestFirst(goal.entries), [goal.entries]);

  const openAction = (type: 'deposit' | 'withdraw') => {
    setActionType(type);
    setAmountCents(0);
    setDateInput(new Date().toISOString().slice(0, 10));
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
      date: dateInput || new Date().toISOString().slice(0, 10),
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
          onDelete={() => {
            if (window.confirm(`Excluir a caixinha "${goal.name}" e todo o histórico dela?`)) {
              onDeleteGoal();
            }
          }}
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

          {progress.pct !== null ? (
            <span className="px-2.5 py-1 rounded-full bg-white/20 text-white text-xs font-extrabold tabular-nums shrink-0">
              {progress.pct.toFixed(0)}%
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-white/20 text-white text-xs font-bold shrink-0">
              🐷 Livre
            </span>
          )}
        </div>

        <div>
          <p className="text-xs text-white/80">Total guardado</p>
          <p className="text-3xl font-extrabold tabular-nums tracking-tight mt-0.5">
            {formatBRL(progress.balance)}
          </p>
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

          <div className="grid grid-cols-12 gap-2">
            <input
              type="text"
              placeholder="Descrição opcional (ex: Sobra do mês, Extra...)"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="col-span-7 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="col-span-5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 focus:bg-white focus:border-emerald-500 focus:outline-none"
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
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {formatFullBrDate(entry.date)}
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
                      onClick={() => {
                        if (window.confirm('Remover esta movimentação do histórico?')) {
                          onDeleteEntry(entry.id);
                        }
                      }}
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
