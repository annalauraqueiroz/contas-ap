import React from 'react';

export interface SegmentedOption<T extends string> {
  id: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  variant?: 'tabs' | 'compact';
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  variant = 'tabs',
  className = '',
}: SegmentedControlProps<T>) {
  if (variant === 'compact') {
    return (
      <div
        className={`segmented-track flex bg-slate-100 rounded-xl p-0.5 text-[11px] font-bold shrink-0 ${className}`}
      >
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`px-2.5 py-1 rounded-lg transition inline-flex items-center justify-center gap-1 ${
              value === opt.id
                ? 'segmented-active bg-white text-slate-900 shadow-xs'
                : 'text-slate-500'
            }`}
          >
            {opt.icon}
            {opt.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      className={`segmented-track grid gap-2 p-1 rounded-2xl bg-slate-200/70 ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            value === opt.id
              ? 'segmented-active bg-white text-slate-900 shadow-xs'
              : 'text-slate-600'
          }`}
        >
          {opt.icon}
          {opt.label}
        </button>
      ))}
    </div>
  );
}
