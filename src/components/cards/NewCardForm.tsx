import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CreditCard } from '../../types/finance';
import { CARD_THEMES } from '../../data/templates';

interface NewCardFormProps {
  onAddCard: (card: Omit<CreditCard, 'id' | 'baseStatementByMonth' | 'paidMonths'>) => void;
  onCancel: () => void;
}

export const NewCardForm: React.FC<NewCardFormProps> = ({ onAddCard, onCancel }) => {
  const [name, setName] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [themeId, setThemeId] = useState(CARD_THEMES[0].id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const theme = CARD_THEMES.find((t) => t.id === themeId) || CARD_THEMES[0];
    const dueNum = parseInt(dueDay, 10);
    onAddCard({
      name: name.trim(),
      dueDay: Number.isFinite(dueNum) && dueNum >= 1 && dueNum <= 31 ? dueNum : undefined,
      gradient: theme.gradient,
      badgeColor: theme.badgeColor,
    });
    setName('');
    setDueDay('');
    onCancel();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">Novo Cartão de Crédito</h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-slate-400 hover:text-slate-700"
          aria-label="Fechar formulário"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="grid grid-cols-12 gap-2.5">
        <input
          type="text"
          required
          placeholder="Nome (ex: Nubank, Itaú, Inter...)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="col-span-8 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
        />
        <input
          type="number"
          min={1}
          max={31}
          placeholder="Dia venc."
          value={dueDay}
          onChange={(e) => setDueDay(e.target.value)}
          className="col-span-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
        />
      </div>
      <div>
        <p className="text-[11px] font-semibold text-slate-600 mb-1.5">Cor do cartão</p>
        <div className="flex flex-wrap gap-2">
          {CARD_THEMES.map((theme) => (
            <button
              key={theme.id}
              type="button"
              onClick={() => setThemeId(theme.id)}
              className={`h-7 px-3 rounded-xl bg-gradient-to-r ${theme.gradient} text-white text-[11px] font-bold transition ${
                themeId === theme.id
                  ? 'ring-2 ring-offset-2 ring-slate-900'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              {theme.label}
            </button>
          ))}
        </div>
      </div>
      <button
        type="submit"
        className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
      >
        Salvar cartão
      </button>
    </form>
  );
};
