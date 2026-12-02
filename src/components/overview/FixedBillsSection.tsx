import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  CreditCard as CardIcon,
  Home,
  Info,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import { CreditCard, FixedBill, ProfileSettings } from '../../types/finance';
import {
  addMonths,
  FixedBillMonthBreakdown,
  formatBRL,
  formatMonthShort,
} from '../../utils/calculations';

interface FixedBillsSectionProps {
  monthKey: string;
  items: FixedBillMonthBreakdown[];
  profile: ProfileSettings;
  cards: CreditCard[];
  onToggleBillPaid: (billId: string) => void;
  onOpenNewFixedBill: () => void;
  onOpenEditFixedBill: (bill: FixedBill) => void;
  onQuickSetBillCard: (billId: string, cardId: string | null, offset?: 0 | 1) => void;
}

export const FixedBillsSection: React.FC<FixedBillsSectionProps> = ({
  monthKey,
  items,
  profile,
  cards,
  onToggleBillPaid,
  onOpenNewFixedBill,
  onOpenEditFixedBill,
  onQuickSetBillCard,
}) => {
  const [cardPickerBillId, setCardPickerBillId] = useState<string | null>(null);
  const [infoBillId, setInfoBillId] = useState<string | null>(null);
  const partnerName = profile.partnerName || 'Parceiro(a)';

  return (
    <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Home className="w-4 h-4 text-slate-700" />
          <h3 className="text-sm font-bold text-slate-900">Contas Fixas & Reserva</h3>
        </div>
        <button
          type="button"
          onClick={onOpenNewFixedBill}
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 px-2.5 py-1 rounded-lg transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Nova conta
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400 text-center py-3">
          Nenhuma conta fixa cadastrada ainda. Toque em "+ Nova conta" acima para começar.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map(
            ({
              bill,
              fullAmount,
              ownerBudgetAmount,
              partnerShareAmount,
              isPaid,
              paidOnCardName,
              targetInvoiceMonth,
            }) => {
              const canPayWithCard =
                (bill.paidBy === 'owner' || !profile.hasPartner) && cards.length > 0;
              const isPickingCard = cardPickerBillId === bill.id;
              const currentOffset = bill.cardInvoiceOffset === 0 ? 0 : 1;

              return (
                <div key={bill.id} className="py-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleBillPaid(bill.id)}
                        className={`shrink-0 transition ${
                          isPaid ? 'text-emerald-600' : 'text-slate-300 hover:text-slate-500'
                        }`}
                        aria-label={`Marcar ${bill.name} como pago`}
                      >
                        {isPaid ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenEditFixedBill(bill)}
                        className="min-w-0 flex-1 text-left group"
                        title="Toque para editar esta conta"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p
                            className={`text-sm font-semibold truncate group-hover:text-emerald-700 transition ${
                              isPaid ? 'line-through text-slate-400' : 'text-slate-900'
                            }`}
                          >
                            {bill.name}
                          </p>
                          {bill.kind === 'reserve' && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                              Reserva
                            </span>
                          )}
                          {paidOnCardName && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800">
                              <CardIcon className="w-2.5 h-2.5" />
                              {paidOnCardName}
                              {targetInvoiceMonth
                                ? ` → fat. ${formatMonthShort(targetInvoiceMonth)}`
                                : ''}
                            </span>
                          )}
                          {profile.hasPartner && bill.splitType === 'shared' ? (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                              Casa ·{' '}
                              {bill.paidBy === 'partner'
                                ? `${partnerName} (${bill.ownerSharePct}%)`
                                : `Você (${100 - bill.ownerSharePct}% ${partnerName})`}
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600">
                              Pessoal
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-slate-500 tabular-nums flex items-center gap-1">
                          {paidOnCardName && targetInvoiceMonth ? (
                            <>
                              <span>Entra na fatura de {formatMonthShort(targetInvoiceMonth)}</span>
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInfoBillId((cur) => (cur === bill.id ? null : bill.id));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setInfoBillId((cur) => (cur === bill.id ? null : bill.id));
                                  }
                                }}
                                className={`inline-flex items-center justify-center p-0.5 rounded-full transition cursor-pointer ${
                                  infoBillId === bill.id
                                    ? 'text-emerald-700 bg-emerald-50'
                                    : 'text-slate-400 hover:text-slate-700'
                                }`}
                                title="Saiba como funciona o cálculo no cartão"
                                aria-label="Informação sobre pagamento no cartão"
                              >
                                <Info className="w-3.5 h-3.5" />
                              </span>
                            </>
                          ) : profile.hasPartner && bill.splitType === 'shared' ? (
                            bill.paidBy === 'partner' ? (
                              <>Total {formatBRL(fullAmount)} · sua parte na divisão</>
                            ) : (
                              <>
                                {partnerName} paga {formatBRL(partnerShareAmount)} na divisão
                              </>
                            )
                          ) : bill.dueDay ? (
                            `Vencimento dia ${bill.dueDay}`
                          ) : (
                            'Conta pessoal'
                          )}
                        </div>
                      </button>
                    </div>

                    {/* Valor + Lápis + Cartão */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenEditFixedBill(bill)}
                        className="flex items-center gap-1.5 text-right group py-1 px-1.5 rounded-lg hover:bg-slate-50"
                        title="Editar conta (valor, forma de pagamento, divisão)"
                      >
                        <div className="text-right">
                          <span
                            className={`text-sm font-bold tabular-nums block ${
                              paidOnCardName ? 'text-slate-500' : 'text-slate-900'
                            }`}
                          >
                            {formatBRL(ownerBudgetAmount)}
                          </span>
                          {paidOnCardName && (
                            <span className="text-[9px] font-semibold text-amber-700 block leading-none">
                              no cartão
                            </span>
                          )}
                        </div>
                        <Pencil className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-700" />
                      </button>

                      {cards.length > 0 && (
                        <button
                          type="button"
                          disabled={!canPayWithCard}
                          onClick={() =>
                            setCardPickerBillId((cur) => (cur === bill.id ? null : bill.id))
                          }
                          className={`p-1.5 rounded-lg transition ${
                            !canPayWithCard
                              ? 'text-slate-300 opacity-25 cursor-not-allowed'
                              : paidOnCardName || isPickingCard
                              ? 'bg-amber-100 text-amber-800'
                              : 'text-slate-300 hover:text-emerald-700 hover:bg-slate-100'
                          }`}
                          title={
                            !canPayWithCard
                              ? `Conta paga por ${partnerName}`
                              : paidOnCardName
                              ? `Pago no cartão ${paidOnCardName} (toque para alterar)`
                              : 'Pagar esta conta com cartão de crédito'
                          }
                          aria-label={`Pagar ${bill.name} com cartão`}
                        >
                          <CardIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Aviso informativo sob demanda */}
                  {infoBillId === bill.id && paidOnCardName && targetInvoiceMonth && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-start justify-between gap-2 text-[11px] text-slate-600">
                      <p>
                        Como você pagou no cartão <strong>{paidOnCardName}</strong>, o valor entra
                        na fatura de <strong>{formatMonthShort(targetInvoiceMonth)}</strong> e{' '}
                        <strong>não soma duplicado</strong> nas contas fixas deste mês.
                      </p>
                      <button
                        type="button"
                        onClick={() => setInfoBillId(null)}
                        className="p-0.5 text-slate-400 hover:text-slate-700 shrink-0"
                        aria-label="Fechar informação"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Seletor rápido inline de cartão */}
                  {isPickingCard && canPayWithCard && (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-bold text-slate-700">
                          Pagar "{bill.name}" com qual cartão? (entra em{' '}
                          {formatMonthShort(addMonths(monthKey, currentOffset))})
                        </p>
                        <button
                          type="button"
                          onClick={() => setCardPickerBillId(null)}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                          aria-label="Fechar seletor de cartão"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {cards.map((c) => {
                          const isSelected =
                            bill.paymentMethod === 'card' && bill.cardId === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                onQuickSetBillCard(bill.id, c.id, currentOffset);
                                setCardPickerBillId(null);
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                                isSelected
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                              }`}
                            >
                              {c.name}
                            </button>
                          );
                        })}

                        {paidOnCardName && (
                          <button
                            type="button"
                            onClick={() => {
                              onQuickSetBillCard(bill.id, null);
                              setCardPickerBillId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-xl text-xs font-bold border bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 transition"
                          >
                            Voltar p/ Pix / Boleto
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            }
          )}
        </div>
      )}
    </section>
  );
};
