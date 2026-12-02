import React from 'react';
import { ArrowUpCircle, CheckCircle2, Circle, Plus, Repeat } from 'lucide-react';
import { IncomeEntry } from '../../types/finance';
import {
  formatBRL,
  formatMonthShort,
  MonthlyIncomeInstance,
} from '../../utils/calculations';
import { ActionIconButtons } from '../ui/ActionIconButtons';

interface ScheduledIncomesSectionProps {
  items: MonthlyIncomeInstance[];
  total: number;
  onToggleReceived: (incomeId: string) => void;
  onOpenNewIncome: () => void;
  onEditIncome: (income: IncomeEntry) => void;
  onDeleteIncome: (incomeId: string) => void;
}

export const ScheduledIncomesSection: React.FC<ScheduledIncomesSectionProps> = ({
  items,
  total,
  onToggleReceived,
  onOpenNewIncome,
  onEditIncome,
  onDeleteIncome,
}) => {
  if (items.length === 0) return null;

  const receivedCount = items.filter((item) => item.isReceived).length;

  return (
    <section className="rounded-3xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <ArrowUpCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 truncate">Receitas agendadas</h3>
            <p className="text-[11px] text-slate-500">
              {receivedCount}/{items.length}{' '}
              {items.length === 1 ? 'recebida' : 'recebidas'} no mês
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
            +{formatBRL(total)}
          </span>
          <button
            type="button"
            onClick={onOpenNewIncome}
            className="w-7 h-7 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center transition active:scale-95"
            aria-label="Adicionar receita"
            title="Adicionar receita"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {items.map((item) => {
          const { income, installmentIndex, amount, endMonth, isReceived } = item;
          const isFinalInstallment =
            !income.isRecurring &&
            income.installments > 1 &&
            installmentIndex === income.installments;

          return (
            <div
              key={income.id}
              className="px-4 py-3 flex items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onToggleReceived(income.id)}
                  className={`shrink-0 transition ${
                    isReceived
                      ? 'text-emerald-600'
                      : 'text-slate-300 hover:text-emerald-500'
                  }`}
                  aria-label={
                    isReceived
                      ? `Desmarcar recebimento de ${income.description}`
                      : `Marcar ${income.description} como recebido`
                  }
                >
                  {isReceived ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isReceived ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {income.description}
                    </p>
                    {income.isRecurring && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                        <Repeat className="w-2.5 h-2.5" />
                        Mensal
                      </span>
                    )}
                    {isFinalInstallment && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                        🎉 {installmentIndex}/{income.installments} · Última
                      </span>
                    )}
                    {!income.isRecurring && income.installments > 1 && !isFinalInstallment && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 tabular-nums">
                        {installmentIndex}/{income.installments}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {income.receiveDay
                      ? `Dia ${String(income.receiveDay).padStart(2, '0')}`
                      : 'Sem dia fixo'}
                    {endMonth && !income.isRecurring && income.installments > 1
                      ? ` · até ${formatMonthShort(endMonth)}`
                      : income.isRecurring && income.endMonth
                      ? ` · até ${formatMonthShort(income.endMonth)}`
                      : ''}
                    {isReceived ? ' · Recebido' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <p
                  className={`text-sm font-bold tabular-nums ${
                    isReceived ? 'text-emerald-600/70' : 'text-emerald-700'
                  }`}
                >
                  +{formatBRL(amount)}
                </p>
                <ActionIconButtons
                  onEdit={() => onEditIncome(income)}
                  onDelete={() => onDeleteIncome(income.id)}
                  editLabel={`Editar ${income.description}`}
                  deleteLabel={`Excluir ${income.description}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
