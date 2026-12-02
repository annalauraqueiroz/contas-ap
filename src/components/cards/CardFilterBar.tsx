import React from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useHorizontalDragScroll } from '../../hooks/useHorizontalDragScroll';
import { CardMonthSummary, formatBRL } from '../../utils/calculations';

interface CardFilterBarProps {
  cardSummaries: CardMonthSummary[];
  defaultCardId?: string;
  selectedCardId: string | null;
  isReordering: boolean;
  onSelectCard: (cardId: string | null) => void;
  onToggleReordering: () => void;
}

export const CardFilterBar: React.FC<CardFilterBarProps> = ({
  cardSummaries,
  defaultCardId,
  selectedCardId,
  isReordering,
  onSelectCard,
  onToggleReordering,
}) => {
  const {
    containerRef,
    canScrollLeft,
    canScrollRight,
    isDragging,
    scrollByDirection,
    guardClick,
    dragHandlers,
  } = useHorizontalDragScroll(cardSummaries.length);

  if (cardSummaries.length === 0) return null;

  return (
    <>
      <div className="relative flex items-center">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollByDirection('left')}
            className="absolute left-0 z-10 h-9 w-8 rounded-xl bg-white/95 border border-slate-200 shadow-md flex items-center justify-center text-slate-700 hover:bg-slate-50 transition"
            aria-label="Ver cartões anteriores"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <div
          ref={containerRef}
          {...dragHandlers}
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && containerRef.current) {
              containerRef.current.scrollLeft += e.deltaY;
            }
          }}
          className={`flex gap-2 overflow-x-auto no-scrollbar py-1 w-full select-none touch-pan-x ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab scroll-smooth'
          } ${canScrollLeft ? 'pl-9' : ''} ${canScrollRight ? 'pr-9' : ''}`}
        >
          <button
            type="button"
            onClick={() => guardClick(() => onSelectCard(null))}
            className={`shrink-0 px-3.5 py-2 rounded-2xl text-xs font-bold border transition ${
              selectedCardId === null
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Todos ({cardSummaries.length})
          </button>
          {cardSummaries.map((cs) => (
            <button
              key={cs.card.id}
              type="button"
              onClick={() => guardClick(() => onSelectCard(cs.card.id))}
              className={`shrink-0 px-3.5 py-2 rounded-2xl text-xs font-bold border transition flex items-center gap-1.5 ${
                selectedCardId === cs.card.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{cs.card.name}</span>
              {defaultCardId === cs.card.id && (
                <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
              )}
              <span className="tabular-nums opacity-75">{formatBRL(cs.invoiceTotal)}</span>
            </button>
          ))}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollByDirection('right')}
            className="absolute right-0 z-10 h-9 w-8 rounded-xl bg-white/95 border border-slate-200 shadow-md flex items-center justify-center text-slate-700 hover:bg-slate-50 transition"
            aria-label="Ver mais cartões"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {cardSummaries.length > 1 && (
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="text-xs font-semibold text-slate-500">
            {selectedCardId ? '1 cartão selecionado' : `${cardSummaries.length} cartões`}
          </p>
          <button
            type="button"
            onClick={onToggleReordering}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              isReordering
                ? 'bg-amber-400 text-slate-950 border-amber-400'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
            title="Reordenar cartões"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            {isReordering ? 'Concluir ordenação' : 'Ordenar cartões'}
          </button>
        </div>
      )}

      {isReordering && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            Use as setas <strong>↑ ↓</strong> (ou arraste) para definir a ordem dos cartões em todo
            o app.
          </span>
          <button
            type="button"
            onClick={onToggleReordering}
            className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold shrink-0"
          >
            Pronto
          </button>
        </div>
      )}
    </>
  );
};
