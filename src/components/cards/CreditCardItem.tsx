import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard as CardIcon,
  GripVertical,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { FixedBill, ProfileSettings, Transaction } from '../../types/finance';
import {
  addMonths,
  amountToCents,
  CardMonthSummary,
  centsToAmount,
  formatBRL,
  formatCentsInput,
  formatMonthShort,
  MonthlyTransactionInstance,
  parseRawDigitsToCents,
} from '../../utils/calculations';
import { ActionIconButtons } from '../ui/ActionIconButtons';

interface CreditCardItemProps {
  cardSummary: CardMonthSummary;
  cardIndex: number;
  totalCards: number;
  profile: ProfileSettings;
  isDefaultCard: boolean;
  isExpanded: boolean;
  isReordering: boolean;
  isDragged: boolean;
  onToggleExpanded: () => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
  onMoveCard: (toIndex: number) => void;
  onSetDefaultCard: () => void;
  onDeleteCard: () => void;
  onUpdateCard: (updates: { name?: string; dueDay?: number }) => void;
  onToggleCardPaid: () => void;
  onOpenAddPurchase: () => void;
  onOpenAddBreakdown: () => void;
  onUpdateBaseStatement: (baseAmount: number) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onEditFixedBill: (bill: FixedBill) => void;
}

const CardTransactionRow: React.FC<{
  item: MonthlyTransactionInstance;
  hasPartner: boolean;
  partnerName: string;
  showPlusSign: boolean;
  compact?: boolean;
  showCategory?: boolean;
  onEdit: (tx: Transaction) => void;
  onDelete: (txId: string) => void;
}> = ({
  item,
  hasPartner,
  partnerName,
  showPlusSign,
  compact = false,
  showCategory = false,
  onEdit,
  onDelete,
}) => {
  const tx = item.transaction;
  return (
    <div className={`${compact ? 'py-2' : 'py-2.5'} flex items-center justify-between gap-2`}>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p
            className={`${
              compact ? 'text-xs font-bold' : 'text-sm font-semibold'
            } text-slate-900 truncate`}
          >
            {tx.description}
          </p>
          {tx.isRecurring && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
              Assinatura
            </span>
          )}
          {!tx.isRecurring && tx.installments > 1 && (() => {
            const isLastInstallment = item.installmentIndex === tx.installments;
            return (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                  isLastInstallment
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {isLastInstallment
                  ? `🎉 ${item.installmentIndex}/${tx.installments} · Última parcela`
                  : `${item.installmentIndex}/${tx.installments} · até ${formatMonthShort(
                      addMonths(tx.startMonth, tx.installments - 1)
                    )}`}
              </span>
            );
          })()}
          {hasPartner && item.partnerPart > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
              {partnerName} {tx.partnerSharePct}% ({formatBRL(item.partnerPart)})
            </span>
          )}
        </div>
        {showCategory && <p className="text-[11px] text-slate-500">{tx.category}</p>}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <p
          className={`${
            compact ? 'text-xs' : 'text-sm'
          } font-bold tabular-nums text-slate-900`}
        >
          {showPlusSign ? '+ ' : ''}
          {formatBRL(item.installmentAmount)}
        </p>
        <ActionIconButtons
          muted
          onEdit={() => onEdit(tx)}
          onDelete={() => onDelete(tx.id)}
          editLabel="Editar item"
          deleteLabel="Excluir item"
        />
      </div>
    </div>
  );
};

export const CreditCardItem: React.FC<CreditCardItemProps> = ({
  cardSummary: cs,
  cardIndex,
  totalCards,
  profile,
  isDefaultCard,
  isExpanded,
  isReordering,
  isDragged,
  onToggleExpanded,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMoveCard,
  onSetDefaultCard,
  onDeleteCard,
  onUpdateCard,
  onToggleCardPaid,
  onOpenAddPurchase,
  onOpenAddBreakdown,
  onUpdateBaseStatement,
  onEditTransaction,
  onDeleteTransaction,
  onEditFixedBill,
}) => {
  const partnerName = profile.partnerName || 'Parceiro(a)';

  const [isEditingCard, setIsEditingCard] = useState(false);
  const [editCardName, setEditCardName] = useState(cs.card.name);
  const [editCardDueDay, setEditCardDueDay] = useState(
    cs.card.dueDay ? String(cs.card.dueDay) : ''
  );

  const [isEditingBase, setIsEditingBase] = useState(false);
  const [baseCents, setBaseCents] = useState(0);

  const itemCount = cs.items.length + cs.fixedBillCharges.length;

  const startCardEdit = () => {
    setEditCardName(cs.card.name);
    setEditCardDueDay(cs.card.dueDay ? String(cs.card.dueDay) : '');
    setIsEditingCard(true);
  };

  const commitCardEdit = () => {
    const trimmed = editCardName.trim();
    if (!trimmed) {
      setIsEditingCard(false);
      return;
    }
    const dueNum = parseInt(editCardDueDay, 10);
    onUpdateCard({
      name: trimmed,
      dueDay: Number.isFinite(dueNum) && dueNum >= 1 && dueNum <= 31 ? dueNum : undefined,
    });
    setIsEditingCard(false);
  };

  const startBaseEdit = () => {
    setBaseCents(amountToCents(cs.baseAmount));
    setIsEditingBase(true);
  };

  const commitBaseEdit = (overrideCents?: number) => {
    const finalCents = overrideCents !== undefined ? overrideCents : baseCents;
    onUpdateBaseStatement(centsToAmount(finalCents));
    setIsEditingBase(false);
  };

  // Parcelas, assinaturas e itens detalhados dentro da fatura base ficam agrupados
  const committedItems = cs.items.filter(
    (i) =>
      i.transaction.includedInImportedStatement ||
      i.transaction.installments > 1 ||
      i.transaction.isRecurring
  );
  // Compras à vista / gastos avulsos do mês ficam na seção abaixo
  const monthlySpotItems = cs.items.filter(
    (i) =>
      !i.transaction.includedInImportedStatement &&
      i.transaction.installments === 1 &&
      !i.transaction.isRecurring
  );

  const baseIncludedOnlyTotal = cs.items
    .filter((i) => i.transaction.includedInImportedStatement)
    .reduce((sum, i) => sum + i.installmentAmount, 0);
  const committedTotal = committedItems.reduce((sum, i) => sum + i.installmentAmount, 0);
  const monthlySpotTotal = monthlySpotItems.reduce((sum, i) => sum + i.installmentAmount, 0);
  const baseRemainder = cs.baseAmount - baseIncludedOnlyTotal;

  return (
    <article
      draggable={isReordering}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`rounded-3xl bg-white border overflow-hidden shadow-xs transition ${
        isReordering
          ? 'border-amber-300 cursor-grab active:cursor-grabbing'
          : 'border-slate-200/80'
      } ${isDragged ? 'opacity-60 scale-[0.99]' : ''}`}
    >
      {/* Visual Credit Card Header (clicar expande/recolhe) */}
      <div
        onClick={() => {
          if (!isReordering && !isEditingCard) onToggleExpanded();
        }}
        className={`bg-gradient-to-r ${cs.card.gradient} text-white p-4 ${
          !isReordering && !isEditingCard ? 'cursor-pointer select-none' : ''
        }`}
      >
        {isEditingCard && !isReordering ? (
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              commitCardEdit();
            }}
            className="space-y-2.5"
          >
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-8">
                <label className="block text-[10px] font-semibold text-white/80 mb-1">
                  Nome do cartão
                </label>
                <input
                  type="text"
                  autoFocus
                  value={editCardName}
                  onChange={(e) => setEditCardName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setIsEditingCard(false);
                  }}
                  placeholder="Nome do cartão"
                  className="w-full rounded-xl bg-white/95 text-slate-900 px-3 py-1.5 text-sm font-bold focus:outline-none"
                />
              </div>
              <div className="col-span-4">
                <label className="block text-[10px] font-semibold text-white/80 mb-1">
                  Dia venc.
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={editCardDueDay}
                  onChange={(e) => setEditCardDueDay(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  placeholder="Ex: 10"
                  title="Dia de vencimento"
                  className="w-full rounded-xl bg-white/95 text-slate-900 px-2.5 py-1.5 text-sm font-bold text-center tabular-nums focus:outline-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingCard(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 text-white hover:bg-white/25 text-xs font-bold transition"
              >
                <X className="w-3.5 h-3.5" />
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-400 text-emerald-950 hover:bg-emerald-300 text-xs font-extrabold transition"
              >
                <Check className="w-3.5 h-3.5" />
                Salvar
              </button>
            </div>
          </form>
        ) : (
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {isReordering && (
              <div className="flex items-center gap-1 pt-0.5 shrink-0">
                <GripVertical className="w-4 h-4 opacity-70" />
                <button
                  type="button"
                  disabled={cardIndex <= 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveCard(cardIndex - 1);
                  }}
                  className="p-1 rounded-lg bg-white/20 hover:bg-white/30 disabled:opacity-30 transition"
                  aria-label={`Mover ${cs.card.name} para cima`}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={cardIndex >= totalCards - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveCard(cardIndex + 1);
                  }}
                  className="p-1 rounded-lg bg-white/20 hover:bg-white/30 disabled:opacity-30 transition"
                  aria-label={`Mover ${cs.card.name} para baixo`}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!isReordering) startCardEdit();
              }}
              className="text-left group min-w-0"
              title="Toque para editar o nome ou dia de vencimento"
            >
              <div className="flex items-center gap-2">
                <CardIcon className="w-4 h-4 opacity-85 shrink-0" />
                <h3 className="text-base font-extrabold tracking-tight truncate group-hover:underline">
                  {cs.card.name}
                </h3>
                {!isReordering && (
                  <Pencil className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 shrink-0" />
                )}
              </div>
              <p className="text-[11px] opacity-80 mt-0.5">
                {cs.card.dueDay
                  ? `Vencimento dia ${String(cs.card.dueDay).padStart(2, '0')}`
                  : 'Definir vencimento'}
              </p>
            </button>
          </div>

          <div className="flex items-start gap-1.5 shrink-0">
            <div className="text-right mr-0.5">
              <p className="text-[11px] opacity-80">Fatura do mês</p>
              <p className="text-xl font-extrabold tabular-nums">
                {formatBRL(cs.invoiceTotal)}
              </p>
            </div>
            {!isReordering && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSetDefaultCard();
                  }}
                  className={`p-1.5 rounded-xl transition ${
                    isDefaultCard
                      ? 'bg-amber-400/25 text-amber-300'
                      : 'bg-black/15 hover:bg-black/30 text-white/75 hover:text-amber-300'
                  }`}
                  title={
                    isDefaultCard
                      ? 'Cartão principal (toque novamente para remover dos favoritos)'
                      : 'Definir como cartão principal'
                  }
                  aria-label={
                    isDefaultCard
                      ? `Remover ${cs.card.name} como cartão principal`
                      : `Definir ${cs.card.name} como cartão principal`
                  }
                >
                  <Star className={`w-3.5 h-3.5 ${isDefaultCard ? 'fill-amber-300' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteCard();
                  }}
                  className="p-1.5 rounded-xl bg-black/15 hover:bg-black/30 text-white/80 hover:text-white transition"
                  aria-label={`Remover cartão ${cs.card.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
        )}

        {!isReordering && (
          <div className="mt-3 pt-2.5 border-t border-white/15 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="whitespace-nowrap">
                Seu: <strong className="tabular-nums">{formatBRL(cs.ownerNetInCard)}</strong>
              </span>
              {profile.hasPartner && (
                <span className="whitespace-nowrap">
                  {partnerName}:{' '}
                  <strong className="tabular-nums">{formatBRL(cs.partnerShareInCard)}</strong>
                </span>
              )}
            </div>
            <div className="flex items-center justify-end gap-1.5 shrink-0">
              {cs.invoiceTotal > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCardPaid();
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-semibold transition ${
                    cs.isPaid
                      ? 'bg-emerald-400 text-emerald-950'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {cs.isPaid ? 'Paga' : 'Pagar'}
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenAddPurchase();
                }}
                className="px-2.5 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-white font-semibold backdrop-blur-xs transition"
              >
                + Compra
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Barra compacta expandir/recolher */}
      {!isReordering && (
        <button
          type="button"
          onClick={onToggleExpanded}
          className="w-full px-4 py-2.5 bg-slate-50/70 hover:bg-slate-100/80 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600 transition"
        >
          <span className="tabular-nums">
            {cs.baseAmount > 0
              ? `Fatura base ${formatBRL(cs.baseAmount)}`
              : cs.includedInBaseTotal > 0
              ? `Parcelas ativas ${formatBRL(cs.includedInBaseTotal)}`
              : 'Sem fatura base'}
            {itemCount > 0
              ? ` · ${itemCount} ${itemCount === 1 ? 'item detalhado' : 'itens detalhados'}`
              : ''}
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold shrink-0">
            {isExpanded ? 'Recolher' : 'Detalhar'}
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
        </button>
      )}

      {/* Detalhes da fatura */}
      {isExpanded && (
        <div className="p-4 border-t border-slate-100 space-y-3">
          {/* Bloco Fatura Base + Parcelas & Assinaturas */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 overflow-hidden">
            <div className="flex items-center justify-between py-2.5 px-3 text-xs">
              <div>
                <p className="font-bold text-slate-800">Fatura base (total do banco)</p>
                <p className="text-[11px] text-slate-500">
                  Informe o total da fatura e detalhe abaixo parcelas ou itens divididos
                </p>
              </div>

              {isEditingBase ? (
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    value={formatCentsInput(baseCents)}
                    onChange={(e) => setBaseCents(parseRawDigitsToCents(e.target.value))}
                    onFocus={(e) => {
                      const len = e.target.value.length;
                      requestAnimationFrame(() => e.target.setSelectionRange(len, len));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitBaseEdit();
                      if (e.key === 'Escape') setIsEditingBase(false);
                    }}
                    className="w-24 rounded-lg border border-emerald-500 bg-white px-2 py-1 text-xs font-bold text-right tabular-nums text-slate-900"
                  />
                  {baseCents > 0 && (
                    <button
                      type="button"
                      onClick={() => commitBaseEdit(0)}
                      className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold"
                      title="Zerar fatura base (fatura passa a ser a soma das compras)"
                    >
                      Zerar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => commitBaseEdit()}
                    className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                  >
                    OK
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startBaseEdit}
                  className="inline-flex items-center gap-1.5 font-extrabold text-sm text-slate-900 tabular-nums hover:text-emerald-700 shrink-0"
                >
                  {formatBRL(cs.baseAmount)}
                  <Pencil className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}
            </div>

            {(cs.baseAmount > 0 || committedItems.length > 0) && (
              <div className="border-t border-slate-200/80 bg-white/70 px-3 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-amber-900">
                    {committedItems.length > 0
                      ? `Parcelas e itens na fatura (${formatBRL(committedTotal)}):`
                      : `Desses ${formatBRL(cs.baseAmount)} (já inclusos no total):`}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAddBreakdown}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded-lg transition shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    Detalhar item
                  </button>
                </div>

                {committedItems.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    Nenhuma parcela ou item separado ainda. Toque em "+ Detalhar item" para destacar
                    compras divididas dentro deste valor.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {committedItems.map((item) => (
                      <CardTransactionRow
                        key={`${item.transaction.id}-${item.installmentIndex}`}
                        item={item}
                        hasPartner={profile.hasPartner}
                        partnerName={partnerName}
                        showPlusSign={
                          cs.baseAmount === 0 || !item.transaction.includedInImportedStatement
                        }
                        compact
                        onEdit={onEditTransaction}
                        onDelete={onDeleteTransaction}
                      />
                    ))}
                  </div>
                )}

                {cs.baseAmount > 0 &&
                  baseIncludedOnlyTotal > 0 &&
                  Math.abs(baseRemainder) > 0.1 && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] tabular-nums text-slate-500">
                      {baseRemainder > 0.1 ? (
                        <>
                          <span>Restante da fatura base (outros gastos seus):</span>
                          <strong className="font-bold shrink-0 text-slate-800">
                            {formatBRL(baseRemainder)}
                          </strong>
                        </>
                      ) : (
                        <>
                          <span>
                            Ajuste / desconto na fatura base (respeitando valor do banco):
                          </span>
                          <strong className="font-bold shrink-0 text-slate-700">
                            {formatBRL(baseRemainder)}
                          </strong>
                        </>
                      )}
                    </div>
                  )}
              </div>
            )}
          </div>

          {/* Contas fixas pagas neste cartão */}
          {cs.fixedBillCharges.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Contas fixas nesta fatura
              </p>
              <div className="divide-y divide-slate-100">
                {cs.fixedBillCharges.map((fbc) => (
                  <div
                    key={`${fbc.bill.id}-${fbc.sourceMonthKey}`}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {fbc.bill.name}
                        </p>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                          Conta fixa · ref. {formatMonthShort(fbc.sourceMonthKey)}
                        </span>
                        {profile.hasPartner && fbc.partnerPart > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                            {partnerName} {100 - fbc.bill.ownerSharePct}% (
                            {formatBRL(fbc.partnerPart)})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <p className="text-sm font-bold tabular-nums text-slate-900">
                        + {formatBRL(fbc.fullAmount)}
                      </p>
                      <ActionIconButtons
                        muted
                        onEdit={() => onEditFixedBill(fbc.bill)}
                        editLabel={`Editar conta fixa ${fbc.bill.name}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Gastos do mês (à vista) */}
          {monthlySpotItems.length > 0 ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Gastos do mês (à vista)
                </p>
                <span className="text-[11px] font-bold tabular-nums text-slate-600">
                  + {formatBRL(monthlySpotTotal)}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {monthlySpotItems.map((item) => (
                  <CardTransactionRow
                    key={`${item.transaction.id}-${item.installmentIndex}`}
                    item={item}
                    hasPartner={profile.hasPartner}
                    partnerName={partnerName}
                    showPlusSign
                    showCategory
                    onEdit={onEditTransaction}
                    onDelete={onDeleteTransaction}
                  />
                ))}
              </div>
            </div>
          ) : (
            cs.baseAmount === 0 &&
            committedItems.length === 0 &&
            cs.fixedBillCharges.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-2">
                Informe a fatura base acima ou toque em "+ Compra" para lançar gastos do mês.
              </p>
            )
          )}
        </div>
      )}
    </article>
  );
};
