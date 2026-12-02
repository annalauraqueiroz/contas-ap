import React, { useMemo, useState } from 'react';
import { CalendarRange, CreditCard as CardIcon } from 'lucide-react';
import { CreditCard, ProfileSettings, Transaction } from '../types/finance';
import {
  buildInstallmentPlans,
  formatBRL,
  formatMonthShort,
} from '../utils/calculations';
import { ActionIconButtons } from './ui/ActionIconButtons';
import { SegmentedControl } from './ui/SegmentedControl';

interface InstallmentScheduleSectionProps {
  mode: 'personal' | 'shared';
  monthKey: string;
  profile: ProfileSettings;
  cards: CreditCard[];
  allTransactions: Transaction[];
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
}

export const InstallmentScheduleSection: React.FC<InstallmentScheduleSectionProps> = ({
  mode,
  monthKey,
  profile,
  cards,
  allTransactions,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [scheduleFilter, setScheduleFilter] = useState<'active' | 'all'>('active');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'personal' | 'shared'>('all');

  const isPersonalMode = mode === 'personal';
  const hasPartner = profile.hasPartner;
  const ownerName = profile.ownerName || 'Você';
  const partnerName = profile.partnerName || 'Parceiro(a)';

  const basePlans = useMemo(
    () =>
      buildInstallmentPlans({
        transactions: allTransactions,
        cards,
        monthKey,
        profile,
        mode: isPersonalMode ? 'owner' : 'shared',
      }),
    [allTransactions, cards, monthKey, profile, isPersonalMode]
  );

  const scopedPlans = useMemo(() => {
    if (!isPersonalMode) return basePlans;
    if (scopeFilter === 'personal') return basePlans.filter((p) => !p.isShared);
    if (scopeFilter === 'shared') return basePlans.filter((p) => p.isShared);
    return basePlans;
  }, [basePlans, isPersonalMode, scopeFilter]);

  // "Ativas" exibe estritamente parcelas ativas no mês selecionado (nunca parcelas já finalizadas)
  const activePlans = useMemo(
    () => scopedPlans.filter((p) => p.isActive),
    [scopedPlans]
  );

  const visiblePlans = scheduleFilter === 'active' ? activePlans : scopedPlans;

  // Métricas consolidadas
  const monthlyInstallmentsOwnerTotal = activePlans.reduce((s, p) => s + p.monthlyOwner, 0);
  const totalRemainingDebtOwner = scopedPlans
    .filter((p) => !p.isFinished)
    .reduce((s, p) => s + p.remainingIncludingThisMonthOwner, 0);

  const finishingThisMonth = activePlans.filter((p) => p.remainingCount === 0);
  const freedMonthlyTotal = finishingThisMonth.reduce(
    (sum, p) => sum + (isPersonalMode ? p.monthlyOwner : p.monthlyFull),
    0
  );
  const allPlansFinished =
    scopedPlans.length > 0 && scopedPlans.every((p) => p.isFinished);

  return (
    <section
      className={`${
        isPersonalMode ? 'rounded-3xl' : 'rounded-2xl'
      } bg-white border border-slate-200/80 p-4 shadow-xs space-y-3`}
    >
      {/* Cabeçalho + filtro Ativas / Todas */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarRange
            className={`w-4 h-4 ${isPersonalMode ? 'text-emerald-600' : 'text-slate-700'}`}
          />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isPersonalMode ? 'Minhas Prestações' : 'Prestações Compartilhadas'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Mais próximas de terminar primeiro
            </p>
          </div>
        </div>

        <SegmentedControl
          variant="compact"
          value={scheduleFilter}
          onChange={setScheduleFilter}
          options={[
            { id: 'active', label: `Ativas (${activePlans.length})` },
            { id: 'all', label: `Todas (${scopedPlans.length})` },
          ]}
        />
      </div>

      {/* Filtro Pessoal vs Casa (apenas no modo pessoal quando há parceiro) */}
      {isPersonalMode && hasPartner && basePlans.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          {[
            { id: 'all' as const, label: 'Todas' },
            { id: 'personal' as const, label: 'Só pessoais' },
            { id: 'shared' as const, label: 'Da casa (minha parte)' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setScopeFilter(f.id)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition ${
                scopeFilter === f.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Resumo numérico das parcelas (modo pessoal) */}
      {isPersonalMode && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3">
            <p className="text-[11px] text-slate-500">Suas parcelas neste mês</p>
            <p className="text-base font-extrabold tabular-nums text-slate-900 mt-0.5">
              {formatBRL(monthlyInstallmentsOwnerTotal)}
            </p>
            <p className="text-[10px] text-slate-500">
              {activePlans.length}{' '}
              {activePlans.length === 1 ? 'parcelamento ativo' : 'parcelamentos ativos'}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3">
            <p className="text-[11px] text-emerald-800">Falta pagar no total</p>
            <p className="text-base font-extrabold tabular-nums text-emerald-900 mt-0.5">
              {formatBRL(totalRemainingDebtOwner)}
            </p>
            <p className="text-[10px] text-emerald-700">soma das parcelas restantes</p>
          </div>
        </div>
      )}

      {/* Comemoração: última parcela neste mês */}
      {finishingThisMonth.length > 0 && (
        <div className="animate-celebrate-pop relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-50 via-emerald-50 to-teal-50 border border-emerald-200 p-3.5">
          <div className="flex items-start gap-2.5">
            <div className="text-xl leading-none shrink-0 pt-0.5">
              <span className="animate-confetti">🎉</span>
            </div>
            <div className="min-w-0 flex-1">
              {!isPersonalMode && (
                <p className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5 flex-wrap">
                  <span>
                    {finishingThisMonth.length === 1
                      ? 'Fim das parcelas chegando!'
                      : `${finishingThisMonth.length} prestações terminam neste mês!`}
                  </span>
                  <span className="animate-confetti-delay">✨</span>
                </p>
              )}
              <p className="text-[11px] text-emerald-900/85 mt-0.5">
                {isPersonalMode ? (
                  <>
                    <strong>Fim das parcelas!</strong> A partir do próximo mês você libera{' '}
                    <strong className="tabular-nums text-emerald-800">
                      {formatBRL(freedMonthlyTotal)}/mês
                    </strong>{' '}
                    no seu orçamento pessoal.
                  </>
                ) : (
                  <>
                    Última parcela de{' '}
                    <strong>
                      {finishingThisMonth.map((p) => p.tx.description).join(', ')}
                    </strong>
                    . A partir do próximo mês vocês liberam{' '}
                    <strong className="tabular-nums text-emerald-800">
                      {formatBRL(freedMonthlyTotal)}/mês
                    </strong>
                    !
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Comemoração: todas quitadas */}
      {allPlansFinished && (
        <div className="animate-celebrate-pop rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white p-3.5 shadow-md shadow-emerald-600/20">
          <div className="flex items-start gap-2.5">
            <span className="text-xl leading-none shrink-0 pt-0.5 animate-confetti">🏆</span>
            <div>
              <p className="text-xs sm:text-sm font-extrabold flex items-center gap-1.5">
                <span>
                  {isPersonalMode
                    ? 'Zero prestações pendentes! 🥳'
                    : 'Vocês terminaram de pagar tudo!'}
                </span>
                {!isPersonalMode && <span className="animate-confetti-delay">🥳</span>}
              </p>
              <p className="text-[11px] text-emerald-100 mt-0.5">
                {isPersonalMode
                  ? 'Todas as suas compras parceladas deste filtro já foram quitadas.'
                  : 'Nenhuma prestação compartilhada pendente neste mês — orçamento mais leve para curtir ou reforçar a reserva da casa!'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Lista de prestações */}
      {visiblePlans.length === 0 ? (
        !allPlansFinished && (
          <p className="text-xs text-slate-400 text-center py-3">
            {isPersonalMode
              ? 'Nenhuma compra parcelada encontrada neste filtro.'
              : 'Nenhuma prestação compartilhada encontrada neste filtro.'}
          </p>
        )
      ) : (
        <div className="space-y-2.5">
          {visiblePlans.map((plan) => {
            const progressPct = Math.min(
              100,
              (plan.currentParcel / plan.tx.installments) * 100
            );
            const isPartnerCard = plan.tx.paidBy === 'partner';
            const isLastParcel = plan.isActive && plan.remainingCount === 0;

            return (
              <div
                key={plan.tx.id}
                className={`rounded-2xl border p-3 transition ${
                  plan.isFinished
                    ? 'bg-emerald-50/45 border-emerald-200/80'
                    : isLastParcel
                    ? 'bg-amber-50/45 border-amber-300/80 shadow-xs'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold text-slate-900">
                        {plan.isFinished ? '✅ ' : isLastParcel ? '🎉 ' : ''}
                        {plan.tx.description}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          !isPersonalMode
                            ? isPartnerCard
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <CardIcon className="w-3 h-3" />
                        {plan.cardLabel}
                      </span>
                      {isPersonalMode && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            plan.isShared
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          {plan.isShared ? `Casa (${plan.ownerPct}%)` : 'Pessoal'}
                        </span>
                      )}
                    </div>

                    {isPersonalMode ? (
                      <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
                        Sua parcela:{' '}
                        <strong className="text-slate-900">
                          {formatBRL(plan.monthlyOwner)}/mês
                        </strong>
                        {!plan.isFinished && plan.remainingAfterThisMonthOwner > 0 && (
                          <>
                            {' '}
                            · faltam{' '}
                            <strong className="text-slate-900">
                              {formatBRL(plan.remainingAfterThisMonthOwner)}
                            </strong>{' '}
                            depois deste mês
                          </>
                        )}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
                        <strong>{plan.tx.installments}x</strong> de{' '}
                        <strong>{formatBRL(plan.monthlyFull)}</strong>/mês (
                        {formatBRL(plan.monthlyOwner)} {ownerName} ·{' '}
                        {formatBRL(plan.monthlyPartner)} {partnerName})
                      </p>
                    )}
                  </div>

                  <ActionIconButtons
                    onEdit={() => onEditTransaction(plan.tx)}
                    onDelete={() => onDeleteTransaction(plan.tx.id)}
                    editLabel="Editar prestação"
                    deleteLabel="Excluir prestação"
                  />
                </div>

                {/* Barra de progresso */}
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[11px] mb-1 gap-2">
                    <span className="font-semibold text-slate-600">
                      {formatMonthShort(plan.tx.startMonth)} →{' '}
                      <strong className="text-slate-900">
                        até {formatMonthShort(plan.endMonth)}
                      </strong>
                    </span>
                    <span
                      className={`font-bold ${
                        plan.isFinished
                          ? 'text-emerald-700'
                          : isLastParcel
                          ? 'text-amber-700 animate-pulse'
                          : 'text-slate-700'
                      }`}
                    >
                      {plan.isFinished
                        ? isPersonalMode
                          ? `🥳 Quitada em ${formatMonthShort(plan.endMonth)}!`
                          : `🥳 Terminaram de pagar em ${formatMonthShort(plan.endMonth)}!`
                        : plan.isActive
                        ? isLastParcel
                          ? `🎉 Última parcela (${plan.currentParcel}/${plan.tx.installments})!`
                          : `Parcela ${plan.currentParcel}/${plan.tx.installments} · faltam ${plan.remainingCount}`
                        : `Inicia em ${formatMonthShort(plan.tx.startMonth)}`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        plan.isFinished
                          ? 'bg-emerald-500'
                          : isLastParcel
                          ? 'bg-gradient-to-r from-amber-400 to-emerald-500'
                          : !isPersonalMode && isPartnerCard
                          ? 'bg-indigo-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
