import React, { useEffect, useState } from 'react';

interface NumberInputProps {
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  fallback?: number;
  className?: string;
  ariaLabel?: string;
  placeholder?: string;
}

/**
 * Input numérico controlado amigável para celular (iOS/Android):
 * permite apagar completamente o valor para digitar outro número sem "travar"
 * no valor mínimo, validando/limitando `[min, max]` apenas ao sair do campo.
 */
export const NumberInput: React.FC<NumberInputProps> = ({
  value,
  onChange,
  min,
  max,
  fallback,
  className = '',
  ariaLabel,
  placeholder,
}) => {
  const [draft, setDraft] = useState(String(value));
  const [isFocused, setIsFocused] = useState(false);

  // Sincroniza quando o valor muda externamente (ex: toque em botões de atalho)
  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    setDraft(digitsOnly);

    if (digitsOnly === '') return;
    const parsed = parseInt(digitsOnly, 10);
    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parseInt(draft, 10);
    const resolved = Number.isFinite(parsed)
      ? Math.max(min, Math.min(max, parsed))
      : fallback ?? value;
    onChange(resolved);
    setDraft(String(resolved));
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={draft}
      onFocus={(e) => {
        setIsFocused(true);
        e.target.select();
      }}
      onChange={handleChange}
      onBlur={handleBlur}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={className}
    />
  );
};
