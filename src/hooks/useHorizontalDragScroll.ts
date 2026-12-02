import React, { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Hook reutilizável para carrosséis horizontais com suporte a:
 * - Touch swipe nativo
 * - Arrastar clicando com o mouse (drag-to-scroll) sem disparar cliques acidentais
 * - Botões laterais `<` e `>` com visibilidade automática via ResizeObserver
 */
export function useHorizontalDragScroll(dependencyKey: unknown) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartXRef = useRef(0);
  const dragStartScrollLeftRef = useRef(0);
  const didDragRef = useRef(false);

  const updateScrollButtons = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => updateScrollButtons());
    ro.observe(el);
    window.addEventListener('resize', updateScrollButtons);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScrollButtons);
    };
  }, [updateScrollButtons, dependencyKey]);

  const scrollByDirection = useCallback((direction: 'left' | 'right') => {
    const el = containerRef.current;
    if (!el) return;
    const step = Math.max(180, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction === 'right' ? step : -step, behavior: 'smooth' });
  }, []);

  const onMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    setIsDragging(true);
    didDragRef.current = false;
    dragStartXRef.current = e.pageX;
    dragStartScrollLeftRef.current = el.scrollLeft;
  }, []);

  const onMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isDragging) return;
      const el = containerRef.current;
      if (!el) return;
      const dx = e.pageX - dragStartXRef.current;
      if (Math.abs(dx) > 5) {
        didDragRef.current = true;
      }
      el.scrollLeft = dragStartScrollLeftRef.current - dx;
    },
    [isDragging]
  );

  const endDrag = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 0);
  }, [isDragging]);

  const guardClick = useCallback((handler: () => void) => {
    if (didDragRef.current) return;
    handler();
  }, []);

  return {
    containerRef,
    canScrollLeft,
    canScrollRight,
    isDragging,
    updateScrollButtons,
    scrollByDirection,
    guardClick,
    dragHandlers: {
      onScroll: updateScrollButtons,
      onMouseDown,
      onMouseMove,
      onMouseUp: endDrag,
      onMouseLeave: endDrag,
    },
  };
}
