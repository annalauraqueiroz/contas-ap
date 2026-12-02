import React, { useEffect, useState } from 'react';
import { Plus, Users, X } from 'lucide-react';
import { CreditCard, FixedBill, ProfileSettings, Transaction } from '../types/finance';
import { formatBRL, MonthSummary } from '../utils/calculations';
import { CardFilterBar } from './cards/CardFilterBar';
import { CreditCardItem } from './cards/CreditCardItem';
import { NewCardForm } from './cards/NewCardForm';

interface CardsTabProps {
  summary: MonthSummary;
  profile: ProfileSettings;
  defaultCardId?: string;
  selectedCardId: string | null;
  onSelectCard: (cardId: string | null) => void;
  onSetDefaultCard: (cardId: string) => void;
  onReorderCards: (fromIndex: number, toIndex: number) => void;
  onOpenAddPurchase: (cardId?: string) => void;
  onOpenAddBreakdown: (cardId: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onEditFixedBill: (bill: FixedBill) => void;
  onUpdateCardBaseStatement: (cardId: string, baseAmount: number) => void;
  onToggleCardPaid: (cardId: string) => void;
  onAddCard: (card: Omit<CreditCard, 'id' | 'baseStatementByMonth' | 'paidMonths'>) => void;
  onUpdateCard: (cardId: string, updates: { name?: string; dueDay?: number }) => void;
  onDeleteCard: (cardId: string) => void;
}

export const CardsTab: React.FC<CardsTabProps> = ({
  summary,
  profile,
  defaultCardId,
  selectedCardId,
  onSelectCard,
  onSetDefaultCard,
  onReorderCards,
  onOpenAddPurchase,
  onOpenAddBreakdown,
  onEditTransaction,
  onDeleteTransaction,
  onEditFixedBill,
  onUpdateCardBaseStatement,
  onToggleCardPaid,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
}) => {
  const [showNewCard, setShowNewCard] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [isReordering, setIsReordering] = useState(false);
  const [draggedCardIdx, setDraggedCardIdx] = useState<number | null>(null);

  useEffect(() => {
    if (selectedCardId) {
      setExpandedCards((prev) => ({ ...prev, [selectedCardId]: true }));
      setIsReordering(false);
    }
  }, [selectedCardId]);

  const toggleCardExpanded = (cardId: string) => {
    setExpandedCards((prev) => ({ ...prev, [cardId]: !prev[cardId] }));
  };

  const partnerName = profile.partnerName || 'Parceiro(a)';
  const visibleCards = selectedCardId
    ? summary.cardSummaries.filter((c) => c.card.id === selectedCardId)
    : summary.cardSummaries;
  const totalPartnerInCards = summary.cardSummaries.reduce(
    (sum, c) => sum + c.partnerShareInCard,
    0
  );

  return (
    <div className="space-y-4">
      {/* Resumo consolidado dos cartões */}
      <section className="rounded-3xl bg-slate-900 text-white p-5 shadow-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-slate-400 font-medium">Total nas Faturas do Mês</p>
            <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-0.5 break-words">
              {formatBRL(summary.totalCardsInvoice)}
            </p>
          </div>
          <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowNewCard((v) => !v)}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition"
            >
              {showNewCard ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              Cartão
            </button>
            <button
              type="button"
              onClick={() => onOpenAddPurchase(selectedCardId ?? undefined)}
              className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition shadow-md"
            >
              <Plus className="w-4 h-4" />
              Compra
            </button>
          </div>
        </div>

        <div
          className={`mt-4 grid ${
            profile.hasPartner ? 'grid-cols-2' : 'grid-cols-1'
          } gap-3 pt-3 border-t border-slate-800`}
        >
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/25 p-2.5">
            <p className="text-[11px] text-emerald-300 font-medium">Seu gasto líquido</p>
            <p className="text-base font-bold tabular-nums text-emerald-300">
              {formatBRL(Math.max(0, summary.totalCardsInvoice - totalPartnerInCards))}
            </p>
          </div>
          {profile.hasPartner && (
            <div className="rounded-xl bg-slate-800/70 p-2.5">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3" />
                Parte de {partnerName}
              </p>
              <p className="text-base font-bold tabular-nums text-white">
                {formatBRL(totalPartnerInCards)}
              </p>
            </div>
          )}
        </div>
      </section>

      {showNewCard && (
        <NewCardForm onAddCard={onAddCard} onCancel={() => setShowNewCard(false)} />
      )}

      <CardFilterBar
        cardSummaries={summary.cardSummaries}
        defaultCardId={defaultCardId}
        selectedCardId={selectedCardId}
        isReordering={isReordering}
        onSelectCard={onSelectCard}
        onToggleReordering={() => {
          if (!isReordering) onSelectCard(null);
          setIsReordering((v) => !v);
        }}
      />

      {visibleCards.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700">Nenhum cartão cadastrado ainda</p>
          <p className="text-xs text-slate-500">
            Toque em "+ Cartão" acima para cadastrar seu primeiro cartão de crédito.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleCards.map((cs) => {
            const cardIndex = summary.cardSummaries.findIndex((x) => x.card.id === cs.card.id);
            const isExpanded = !isReordering && Boolean(expandedCards[cs.card.id]);

            return (
              <CreditCardItem
                key={cs.card.id}
                cardSummary={cs}
                cardIndex={cardIndex}
                totalCards={summary.cardSummaries.length}
                profile={profile}
                isDefaultCard={defaultCardId === cs.card.id}
                isExpanded={isExpanded}
                isReordering={isReordering}
                isDragged={draggedCardIdx === cardIndex}
                onToggleExpanded={() => toggleCardExpanded(cs.card.id)}
                onDragStart={() => setDraggedCardIdx(cardIndex)}
                onDragOver={(e) => {
                  if (isReordering) e.preventDefault();
                }}
                onDrop={() => {
                  if (isReordering && draggedCardIdx !== null && draggedCardIdx !== cardIndex) {
                    onReorderCards(draggedCardIdx, cardIndex);
                  }
                  setDraggedCardIdx(null);
                }}
                onDragEnd={() => setDraggedCardIdx(null)}
                onMoveCard={(toIndex) => onReorderCards(cardIndex, toIndex)}
                onSetDefaultCard={() => onSetDefaultCard(cs.card.id)}
                onDeleteCard={() => onDeleteCard(cs.card.id)}
                onUpdateCard={(updates) => onUpdateCard(cs.card.id, updates)}
                onToggleCardPaid={() => onToggleCardPaid(cs.card.id)}
                onOpenAddPurchase={() => onOpenAddPurchase(cs.card.id)}
                onOpenAddBreakdown={() => onOpenAddBreakdown(cs.card.id)}
                onUpdateBaseStatement={(amount) => onUpdateCardBaseStatement(cs.card.id, amount)}
                onEditTransaction={onEditTransaction}
                onDeleteTransaction={onDeleteTransaction}
                onEditFixedBill={onEditFixedBill}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
