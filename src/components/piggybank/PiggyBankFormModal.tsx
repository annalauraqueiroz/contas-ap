import React, { useState } from 'react';
import { PiggyBank, Target } from 'lucide-react';
import { PiggyBankGoal, PiggyBankMode } from '../../types/finance';
import { CARD_THEMES } from '../../data/templates';
import { amountToCents, centsToAmount } from '../../utils/calculations';
import { SavePiggyBankPayload } from '../../hooks/useFinanceStore';
import { CurrencyInput } from '../ui/CurrencyInput';
import { ModalShell } from '../ui/ModalShell';

interface PiggyBankFormModalProps {
  isOpen: boolean;
  editingGoal: PiggyBankGoal | null;
  onClose: () => void;
  onSave: (payload: SavePiggyBankPayload) => void;
}

const GOAL_EMOJIS = ['🐷', '✈️', '🏠', '🚗', '🏖️', '💍', '🎓', '💻', '🛍️', '🎁', '❤️', '✨'];

export const PiggyBankFormModal: React.FC<PiggyBankFormModalProps> = ({
  isOpen,
  editingGoal,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(editingGoal);

  const [name, setName] = useState(editingGoal?.name ?? '');
  const [emoji, setEmoji] = useState(editingGoal?.emoji ?? '🐷');
  const [gradient, setGradient] = useState(
    editingGoal?.gradient ?? CARD_THEMES[6].gradient
  );
  const [mode, setMode] = useState<PiggyBankMode>(editingGoal?.mode ?? 'target');
  const [targetCents, setTargetCents] = useState<number>(() =>
    editingGoal?.targetAmount ? amountToCents(editingGoal.targetAmount) : 0
  );
  const [initialDepositCents, setInitialDepositCents] = useState<number>(0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (mode === 'target' && targetCents <= 0) return;

    onSave({
      id: editingGoal?.id,
      name: trimmed,
      emoji,
      gradient,
      mode,
      targetAmount: mode === 'target' ? centsToAmount(targetCents) : undefined,
      initialDeposit: !isEditing && initialDepositCents > 0
        ? centsToAmount(initialDepositCents)
        : undefined,
    });
    onClose();
  };

  const canSubmit = name.trim().length > 0 && (mode === 'free' || targetCents > 0);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Editar: ${editingGoal?.name}` : 'Nova Caixinha (PigBank)'}
      subtitle="Crie um objetivo com meta definida ou um porquinho livre para ir guardando"
    >
      <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
        {/* 1. Tipo: Com meta vs Livre */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Qual o estilo desta caixinha?
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('target')}
              className={`p-3 rounded-2xl border text-left transition ${
                mode === 'target'
                  ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-emerald-700 shrink-0" />
                Sei quanto guardar
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Define uma meta e acompanha quanto falta
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('free')}
              className={`p-3 rounded-2xl border text-left transition ${
                mode === 'free'
                  ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <PiggyBank className="w-4 h-4 text-emerald-700 shrink-0" />
                Só quero guardar
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Porquinho livre, sem meta fixa de valor
              </p>
            </button>
          </div>
        </div>

        {/* 2. Nome da caixinha */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Nome da caixinha
          </label>
          <input
            type="text"
            required
            autoFocus={!isEditing}
            placeholder={
              mode === 'target'
                ? 'Ex: Viagem, Trocar celular, Reserva...'
                : 'Ex: Meu Porquinho, Reserva livre, Extras...'
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* 3. Valor da meta (quando mode === 'target') */}
        {mode === 'target' && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Quanto você quer juntar?
            </label>
            <CurrencyInput
              cents={targetCents}
              onChangeCents={setTargetCents}
              ariaLabel="Valor da meta em reais"
            />
          </div>
        )}

        {/* 4. Saldo inicial opcional (apenas na criação) */}
        {!isEditing && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Já tem algum valor guardado nela? <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <CurrencyInput
              cents={initialDepositCents}
              onChangeCents={setInitialDepositCents}
              ariaLabel="Valor inicial guardado em reais"
            />
          </div>
        )}

        {/* 5. Ícone / Emoji */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Ícone</label>
          <div className="flex flex-wrap gap-1.5">
            {GOAL_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center border transition ${
                  emoji === em
                    ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500 scale-105'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* 6. Cor */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Cor do card</label>
          <div className="flex flex-wrap gap-2">
            {CARD_THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => setGradient(theme.gradient)}
                className={`h-7 px-3 rounded-xl bg-gradient-to-r ${theme.gradient} text-white text-[11px] font-bold transition ${
                  gradient === theme.gradient
                    ? 'ring-2 ring-offset-2 ring-slate-900'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                {theme.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-1 pb-safe">
          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:pointer-events-none active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition"
          >
            {isEditing ? 'Salvar alterações' : 'Criar caixinha'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
