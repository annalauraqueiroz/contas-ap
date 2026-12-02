import React from 'react';
import { CheckCircle2, Circle, CreditCard as CardIcon } from 'lucide-react';
import { ProfileSettings } from '../../types/finance';
import { CardMonthSummary, formatBRL } from '../../utils/calculations';

interface OverviewCardsListProps {
  cardSummaries: CardMonthSummary[];
  totalCardsInvoice: number;
  profile: ProfileSettings;
  onToggleCardPaid: (cardId: string) => void;
  onGoToCards: (cardId?: string) => void;
}

export const OverviewCardsList: React.FC<OverviewCardsListProps> = ({
  cardSummaries,
  totalCardsInvoice,
  profile,
  onToggleCardPaid,
  onGoToCards,
}) => {
  const partnerName = profile.partnerName || 'Parceiro(a)';

  return (
    <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <CardIcon className="w-4 h-4 text-slate-700" />
          <h3 className="text-sm font-bold text-slate-900">Cartões de Crédito</h3>
        </div>
        <button
          type="button"
          onClick={() => onGoToCards()}
          className="text-xs font-semibold text-emerald-700 hover:underline"
        >
          Gerenciar →
        </button>
      </div>

      {cardSummaries.length === 0 ? (
        <p className="text-xs text-slate-400 py-2">
          Nenhum cartão cadastrado. Toque em "Gerenciar" para adicionar.
        </p>
      ) : (
        <div className="space-y-1.5">
          {cardSummaries.map((cs) => (
            <div
              key={cs.card.id}
              className="flex items-center justify-between gap-2 py-2 px-2 rounded-xl hover:bg-slate-50 transition"
            >
              <button
                type="button"
                onClick={() => onToggleCardPaid(cs.card.id)}
                disabled={cs.invoiceTotal <= 0}
                className={`shrink-0 transition ${
                  cs.invoiceTotal <= 0
                    ? 'text-slate-200 cursor-default'
                    : cs.isPaid
                    ? 'text-emerald-600'
                    : 'text-slate-300 hover:text-slate-500'
                }`}
                aria-label={`Marcar fatura ${cs.card.name} como paga`}
              >
                {cs.isPaid && cs.invoiceTotal > 0 ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <Circle className="w-5 h-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onGoToCards(cs.card.id)}
                className="flex-1 flex items-center justify-between gap-2 min-w-0 text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2 h-8 rounded-full bg-gradient-to-b ${cs.card.gradient} shrink-0`}
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        cs.isPaid && cs.invoiceTotal > 0
                          ? 'line-through text-slate-400'
                          : 'text-slate-900'
                      }`}
                    >
                      {cs.card.name}
                      {cs.card.dueDay ? (
                        <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                          dia {String(cs.card.dueDay).padStart(2, '0')}
                        </span>
                      ) : null}
                    </p>
                    {profile.hasPartner && cs.partnerShareInCard > 0 && (
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Seu: {formatBRL(cs.ownerNetInCard)} ·{' '}
                        <span className="text-emerald-700 font-semibold">
                          {partnerName}: {formatBRL(cs.partnerShareInCard)}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
                <p
                  className={`text-sm font-bold tabular-nums shrink-0 ${
                    cs.isPaid && cs.invoiceTotal > 0 ? 'text-emerald-700' : 'text-slate-900'
                  }`}
                >
                  {formatBRL(cs.invoiceTotal)}
                </p>
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-500">Total das faturas</span>
        <span className="text-sm font-extrabold tabular-nums text-slate-900">
          {formatBRL(totalCardsInvoice)}
        </span>
      </div>
    </section>
  );
};
