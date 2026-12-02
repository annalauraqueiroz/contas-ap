import React from 'react';
import { formatCentsInput, parseRawDigitsToCents } from '../../utils/currency';

interface CurrencyInputProps {
  cents: number;
  onChangeCents: (cents: number) => void;
  size?: 'hero' | 'default' | 'compact';
  autoFocus?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  ariaLabel?: string;
}

/**
 * Input de moeda brasileira com máscara fixa de centavos (estilo maquininha/caixa eletrônico).
 * Ex: digitar 5580 -> "55,80". Mantém o cursor sempre ao final ao focar.
 */
export const CurrencyInput: React.FC<CurrencyInputProps> = ({
  cents,
  onChangeCents,
  size = 'default',
  autoFocus = false,
  required = false,
  placeholder = '0,00',
  className = '',
  inputClassName = '',
  ariaLabel,
}) => {
  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    const len = e.target.value.length;
    requestAnimationFrame(() => e.target.setSelectionRange(len, len));
  };

  if (size === 'hero') {
    return (
      <div className={`flex items-baseline gap-2 ${className}`}>
        <span className="text-2xl font-extrabold text-slate-400">R$</span>
        <input
          type="text"
          inputMode="numeric"
          autoFocus={autoFocus}
          required={required}
          placeholder={placeholder}
          aria-label={ariaLabel}
          value={formatCentsInput(cents)}
          onChange={(e) => onChangeCents(parseRawDigitsToCents(e.target.value))}
          onFocus={handleFocus}
          className={`w-full bg-transparent text-4xl font-extrabold tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none ${inputClassName}`}
        />
      </div>
    );
  }

  if (size === 'compact') {
    return (
      <div
        className={`flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 ${className}`}
      >
        <span className="text-[11px] font-bold text-slate-400">R$</span>
        <input
          type="text"
          inputMode="numeric"
          autoFocus={autoFocus}
          required={required}
          placeholder={placeholder}
          aria-label={ariaLabel}
          value={formatCentsInput(cents)}
          onChange={(e) => onChangeCents(parseRawDigitsToCents(e.target.value))}
          onFocus={handleFocus}
          className={`w-24 bg-transparent text-xs font-bold tabular-nums text-slate-900 focus:outline-none ${inputClassName}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 ${className}`}
    >
      <span className="text-xs font-bold text-slate-400">R$</span>
      <input
        type="text"
        inputMode="numeric"
        autoFocus={autoFocus}
        required={required}
        placeholder={placeholder}
        aria-label={ariaLabel}
        value={formatCentsInput(cents)}
        onChange={(e) => onChangeCents(parseRawDigitsToCents(e.target.value))}
        onFocus={handleFocus}
        className={`w-full bg-transparent text-sm font-bold tabular-nums text-slate-900 focus:outline-none ${inputClassName}`}
      />
    </div>
  );
};
