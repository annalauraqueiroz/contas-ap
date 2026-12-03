import React, { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Circle,
  CreditCard as CardIcon,
  Home,
} from 'lucide-react';
import { CyclePreferences, FixedBill, IncomeEntry } from '../../types/finance';
import {
  formatBRL,
  formatMonthLabel,
  MonthSummary,
  parseMonthKey,
} from '../../utils/calculations';

interface DueCalendarViewProps {
  summary: MonthSummary;
  cyclePrefs: CyclePreferences;
  onToggleBillPaid: (billId: string) => void;
  onToggleCardPaid: (cardId: string) => void;
  onToggleIncomeReceived: (incomeId: string) => void;
  onEditFixedBill: (bill: FixedBill) => void;
  onEditIncome: (income: IncomeEntry) => void;
  onGoToCard: (cardId: string) => void;
}

interface CalendarEvent {
  id: string;
  day: number;
  kind: 'bill' | 'card' | 'income' | 'payday' | 'closing';
  title: string;
  subtitle?: string;
  amount?: number;
  isPaid?: boolean;
  bill?: FixedBill;
  cardId?: string;
  income?: IncomeEntry;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const DueCalendarView: React.FC<DueCalendarViewProps> = ({
  summary,
  cyclePrefs,
  onToggleBillPaid,
  onToggleCardPaid,
  onToggleIncomeReceived,
  onEditFixedBill,
  onEditIncome,
  onGoToCard,
}) => {
  const { year, monthIndex } = parseMonthKey(summary.monthKey);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();

  const today = new Date();
  const isCurrentCalendarMonth =
    today.getFullYear() === year && today.getMonth() === monthIndex;
  const todayDay = isCurrentCalendarMonth ? today.getDate() : null;

  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const { eventsByDay, unscheduledBills, unscheduledCards, unscheduledIncomes, allDueEvents } =
    useMemo(() => {
      const map = new Map<number, CalendarEvent[]>();
      const unschedBills: Array<{ bill: FixedBill; amount: number; isPaid: boolean }> = [];
      const unschedCards: Array<{ cardId: string; name: string; amount: number; isPaid: boolean }> =
        [];
      const unschedIncomes: Array<{
        income: IncomeEntry;
        amount: number;
        isReceived: boolean;
      }> = [];
      const dueList: CalendarEvent[] = [];

      const pushEvent = (ev: CalendarEvent) => {
        const clampedDay = Math.max(1, Math.min(daysInMonth, ev.day));
        const normalized = { ...ev, day: clampedDay };
        const list = map.get(clampedDay) ?? [];
        list.push(normalized);
        map.set(clampedDay, list);
        if (
          ev.kind === 'bill' ||
          ev.kind === 'card' ||
          ev.kind === 'income' ||
          ev.kind === 'closing' ||
          ev.kind === 'payday'
        ) {
          dueList.push(normalized);
        }
      };

      // Dia do salário
      pushEvent({
        id: 'meta-payday',
        day: cyclePrefs.payday,
        kind: 'payday',
        title: 'Dia do salário',
        subtitle: 'Entrada prevista no ciclo',
      });

      // Dia de virada dos cartões
      pushEvent({
        id: 'meta-closing',
        day: cyclePrefs.cardClosingDay,
        kind: 'closing',
        title: 'Virada dos cartões',
        subtitle: 'Compras a partir daqui caem na próxima fatura',
      });

      // Receitas agendadas
      for (const item of summary.monthlyIncomes) {
        if (item.amount <= 0) continue;
        const subtitle = item.income.isRecurring
          ? 'Receita mensal'
          : item.income.installments > 1
          ? `Receita · Parcela ${item.installmentIndex}/${item.income.installments}`
          : 'Receita agendada';

        if (item.income.receiveDay) {
          pushEvent({
            id: `income-${item.income.id}`,
            day: item.income.receiveDay,
            kind: 'income',
            title: item.income.description,
            subtitle,
            amount: item.amount,
            isPaid: item.isReceived,
            income: item.income,
          });
        } else {
          unschedIncomes.push({
            income: item.income,
            amount: item.amount,
            isReceived: item.isReceived,
          });
        }
      }

      // Contas fixas & reservas (exceto pagas no cartão, que vencem junto da fatura)
      for (const fb of summary.fixedBillsBreakdown) {
        if (fb.paidOnCardName || fb.ownerBudgetAmount <= 0) continue;
        if (fb.bill.dueDay) {
          pushEvent({
            id: `bill-${fb.bill.id}`,
            day: fb.bill.dueDay,
            kind: 'bill',
            title: fb.bill.name,
            subtitle: fb.bill.kind === 'reserve' ? 'Reserva' : 'Conta fixa',
            amount: fb.ownerBudgetAmount,
            isPaid: fb.isPaid,
            bill: fb.bill,
          });
        } else {
          unschedBills.push({
            bill: fb.bill,
            amount: fb.ownerBudgetAmount,
            isPaid: fb.isPaid,
          });
        }
      }

      // Faturas de cartões com valor > 0
      for (const cs of summary.cardSummaries) {
        if (cs.invoiceTotal <= 0) continue;
        if (cs.card.dueDay) {
          pushEvent({
            id: `card-${cs.card.id}`,
            day: cs.card.dueDay,
            kind: 'card',
            title: `Fatura ${cs.card.name}`,
            subtitle: 'Cartão de crédito',
            amount: cs.invoiceTotal,
            isPaid: cs.isPaid,
            cardId: cs.card.id,
          });
        } else {
          unschedCards.push({
            cardId: cs.card.id,
            name: cs.card.name,
            amount: cs.invoiceTotal,
            isPaid: cs.isPaid,
          });
        }
      }

      dueList.sort((a, b) => a.day - b.day);
      return {
        eventsByDay: map,
        unscheduledBills: unschedBills,
        unscheduledCards: unschedCards,
        unscheduledIncomes: unschedIncomes,
        allDueEvents: dueList,
      };
    }, [summary, cyclePrefs, daysInMonth]);

  const displayedEvents = selectedDay
    ? eventsByDay.get(selectedDay) ?? []
    : allDueEvents;

  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="space-y-4">
      {/* Grade do Calendário */}
      <section className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-emerald-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Vencimentos · {formatMonthLabel(summary.monthKey)}
              </h3>
              <p className="text-[11px] text-slate-500">
                Toque em um dia para filtrar · ou veja todos abaixo
              </p>
            </div>
          </div>

          {selectedDay !== null && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl hover:bg-emerald-100 transition shrink-0"
            >
              Ver mês todo
            </button>
          )}
        </div>

        {/* Dias da semana */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((w) => (
            <div
              key={w}
              className="text-[10px] font-bold uppercase tracking-wider text-slate-400 py-1"
            >
              {w}
            </div>
          ))}

          {calendarCells.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} className="h-11" />;
            }

            const dayEvents = eventsByDay.get(day) ?? [];
            const dueItems = dayEvents.filter((e) => e.kind === 'bill' || e.kind === 'card');
            const hasBill = dayEvents.some((e) => e.kind === 'bill');
            const hasCard = dayEvents.some((e) => e.kind === 'card');
            const hasIncome = dayEvents.some((e) => e.kind === 'income');
            const hasPayday = dayEvents.some((e) => e.kind === 'payday');
            const hasClosing = dayEvents.some((e) => e.kind === 'closing');
            const allDuePaid = dueItems.length > 0 && dueItems.every((e) => e.isPaid);
            const hasPending = dueItems.some((e) => !e.isPaid);
            const isSelected = selectedDay === day;
            const isToday = todayDay === day;

            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay((cur) => (cur === day ? null : day))}
                className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 transition relative ${
                  isSelected
                    ? 'bg-slate-900 text-white shadow-sm'
                    : hasClosing
                    ? 'bg-amber-100 text-amber-900 ring-1.5 ring-amber-400 shadow-2xs'
                    : hasPayday
                    ? 'bg-emerald-100 text-emerald-900 ring-1.5 ring-emerald-400 shadow-2xs'
                    : isToday
                    ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-400'
                    : hasPending
                    ? 'bg-slate-50 hover:bg-slate-100 text-slate-900'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                {hasClosing && (
                  <span
                    className="text-[9px] leading-none absolute top-0.5 right-0.5"
                    aria-hidden="true"
                  >
                    💳
                  </span>
                )}
                {hasPayday && (
                  <span
                    className={`text-[9px] leading-none absolute top-0.5 ${
                      hasClosing ? 'left-0.5' : 'right-0.5'
                    }`}
                    aria-hidden="true"
                  >
                    💸
                  </span>
                )}
                <span className="text-xs font-bold tabular-nums leading-none">{day}</span>
                <div className="flex items-center justify-center gap-0.5 h-2">
                  {hasBill && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        allDuePaid ? 'bg-emerald-400' : 'bg-indigo-500'
                      }`}
                    />
                  )}
                  {hasCard && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        allDuePaid ? 'bg-emerald-400' : 'bg-rose-500'
                      }`}
                    />
                  )}
                  {(hasPayday || hasIncome) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  )}
                  {hasClosing && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
                </div>
              </button>
            );
          })}
        </div>

        {/* Legenda compacta */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            Conta fixa
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            Fatura cartão
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Receita / Pago
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
            <span className="text-[10px] leading-none">💸</span>
            Salário
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
            <span className="text-[10px] leading-none">💳</span>
            Virada cartão
          </span>
        </div>
      </section>

      {/* Lista de vencimentos do dia selecionado ou do mês */}
      <section className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            {selectedDay !== null
              ? `Dia ${String(selectedDay).padStart(2, '0')} de ${formatMonthLabel(summary.monthKey)}`
              : 'Agenda do mês'}
          </h3>
          {selectedDay === null &&
            (() => {
              const actionable = allDueEvents.filter(
                (e) => e.kind !== 'closing' && e.kind !== 'payday'
              );
              if (actionable.length === 0) return null;
              return (
                <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                  {actionable.filter((e) => e.isPaid).length}/{actionable.length} concluídos
                </span>
              );
            })()}
        </div>

        {displayedEvents.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-4">
            {selectedDay !== null
              ? 'Nenhum vencimento, receita ou marco neste dia.'
              : 'Nenhuma conta, fatura ou receita com dia definido neste mês.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayedEvents.map((ev) => {
              const isActionable =
                ev.kind === 'bill' || ev.kind === 'card' || ev.kind === 'income';
              const isIncome = ev.kind === 'income';
              return (
                <div key={ev.id} className="py-2.5 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {isActionable ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (ev.bill) onToggleBillPaid(ev.bill.id);
                          else if (ev.cardId) onToggleCardPaid(ev.cardId);
                          else if (ev.income) onToggleIncomeReceived(ev.income.id);
                        }}
                        className={`shrink-0 transition ${
                          ev.isPaid ? 'text-emerald-600' : 'text-slate-300 hover:text-slate-500'
                        }`}
                        aria-label={
                          isIncome
                            ? `Marcar ${ev.title} como recebido`
                            : `Marcar ${ev.title} como pago`
                        }
                      >
                        {ev.isPaid ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>
                    ) : (
                      <div
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                          ev.kind === 'payday'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {ev.kind === 'payday' ? (
                          <span className="text-sm leading-none" aria-hidden="true">
                            💸
                          </span>
                        ) : (
                          <span className="text-sm leading-none" aria-hidden="true">
                            💳
                          </span>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!isActionable}
                      onClick={() => {
                        if (ev.bill) onEditFixedBill(ev.bill);
                        else if (ev.cardId) onGoToCard(ev.cardId);
                        else if (ev.income) onEditIncome(ev.income);
                      }}
                      className="min-w-0 text-left flex-1 disabled:cursor-default"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${
                            isIncome || ev.kind === 'payday'
                              ? 'bg-emerald-50 text-emerald-700'
                              : ev.kind === 'closing'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          Dia {String(ev.day).padStart(2, '0')}
                        </span>
                        <p
                          className={`text-sm font-semibold truncate ${
                            ev.isPaid ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {ev.title}
                        </p>
                      </div>
                      {ev.subtitle && (
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          {ev.kind === 'bill' && <Home className="w-3 h-3" />}
                          {ev.kind === 'card' && <CardIcon className="w-3 h-3" />}
                          {ev.kind === 'income' && (
                            <ArrowUpCircle className="w-3 h-3 text-emerald-600" />
                          )}
                          {ev.subtitle}
                        </p>
                      )}
                    </button>
                  </div>

                  {ev.amount !== undefined && (
                    <p
                      className={`text-sm font-bold tabular-nums shrink-0 ${
                        isIncome
                          ? ev.isPaid
                            ? 'text-emerald-600/70'
                            : 'text-emerald-700'
                          : ev.isPaid
                          ? 'text-emerald-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {isIncome ? `+${formatBRL(ev.amount)}` : formatBRL(ev.amount)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Itens sem dia definido */}
      {(unscheduledBills.length > 0 ||
        unscheduledCards.length > 0 ||
        unscheduledIncomes.length > 0) && (
        <section className="rounded-2xl bg-slate-100/70 border border-slate-200/80 p-3.5 space-y-2">
          <p className="text-[11px] font-bold text-slate-600">
            Sem dia definido (toque para definir o dia)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {unscheduledIncomes.map(({ income, amount }) => (
              <button
                key={income.id}
                type="button"
                onClick={() => onEditIncome(income)}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 hover:border-emerald-400 transition tabular-nums"
              >
                + {income.description} · {formatBRL(amount)}
              </button>
            ))}
            {unscheduledBills.map(({ bill, amount }) => (
              <button
                key={bill.id}
                type="button"
                onClick={() => onEditFixedBill(bill)}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-emerald-400 transition tabular-nums"
              >
                {bill.name} · {formatBRL(amount)}
              </button>
            ))}
            {unscheduledCards.map(({ cardId, name, amount }) => (
              <button
                key={cardId}
                type="button"
                onClick={() => onGoToCard(cardId)}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-emerald-400 transition tabular-nums"
              >
                💳 {name} · {formatBRL(amount)}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
