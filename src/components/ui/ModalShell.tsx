import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  eyebrow?: React.ReactNode;
  headerVariant?: 'light' | 'dark';
  canClose?: boolean;
  maxWidthClassName?: string;
  children: React.ReactNode;
}

/**
 * Container padrão de modal (bottom-sheet no mobile, centralizado no desktop).
 * Suporta clique fora e tecla ESC para fechar quando `canClose` é verdadeiro.
 */
export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  eyebrow,
  headerVariant = 'light',
  canClose = true,
  maxWidthClassName = 'max-w-lg',
  children,
}) => {
  useEffect(() => {
    if (!isOpen || !canClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, canClose, onClose]);

  if (!isOpen) return null;

  const isDark = headerVariant === 'dark';

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs animate-backdrop-fade pt-safe"
      onClick={(e) => {
        if (canClose && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClassName} bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden animate-sheet-up`}
      >
        <div
          className={`flex items-start justify-between gap-3 px-5 py-4 shrink-0 ${
            isDark
              ? 'bg-gradient-to-r from-slate-900 to-slate-800 text-white'
              : 'border-b border-slate-100 bg-white'
          }`}
        >
          <div className="min-w-0">
            {eyebrow && <div className="mb-0.5">{eyebrow}</div>}
            <h2
              className={`font-extrabold ${
                isDark ? 'text-lg text-white' : 'text-base text-slate-900'
              }`}
            >
              {title}
            </h2>
            {subtitle && (
              <p
                className={`mt-0.5 ${
                  isDark ? 'text-xs text-slate-300' : 'text-[11px] text-slate-500'
                }`}
              >
                {subtitle}
              </p>
            )}
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              className={`p-2 rounded-full transition shrink-0 ${
                isDark
                  ? 'bg-white/10 text-slate-200 hover:bg-white/20'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {children}
      </div>
    </div>,
    document.body
  );
};
