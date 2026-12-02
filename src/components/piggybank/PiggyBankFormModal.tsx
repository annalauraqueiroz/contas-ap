import React, { useState } from 'react';
import { Percent, PiggyBank, Target, TrendingUp } from 'lucide-react';
import {
  PiggyBankGoal,
  PiggyBankMode,
  PiggyBankYieldConfig,
  PiggyBankYieldTaxMode,
} from '../../types/finance';
import { CARD_THEMES } from '../../data/templates';
import { amountToCents, centsToAmount } from '../../utils/calculations';
import { getLocalTodayIso } from '../../services/cdiService';
import { SavePiggyBankPayload } from '../../hooks/useFinanceStore';
import { CurrencyInput } from '../ui/CurrencyInput';
import { ModalShell } from '../ui/ModalShell';

interface PiggyBankFormModalProps {
  isOpen: boolean;
  editingGoal: PiggyBankGoal | null;
  currentAnnualCdi?: number | null;
  onClose: () => void;
  onSave: (payload: SavePiggyBankPayload) => void;
}

const GOAL_EMOJIS = ['🐷', '✈️', '🏠', '🚗', '🏖️', '💍', '🎓', '💻', '🛍️', '🎁', '❤️', '✨'];
const CDI_PRESETS = [100, 102, 105, 110, 115];

export const PiggyBankFormModal: React.FC<PiggyBankFormModalProps> = ({
  isOpen,
  editingGoal,
  currentAnnualCdi,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(editingGoal);
  const hasExistingEntries = Boolean(editingGoal && editingGoal.entries.length > 0);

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

  // Configuração de rendimento automático (CDI)
  const [yieldEnabled, setYieldEnabled] = useState<boolean>(
    Boolean(editingGoal?.yieldConfig?.enabled)
  );
  const [cdiPercentInput, setCdiPercentInput] = useState<string>(() =>
    String(editingGoal?.yieldConfig?.cdiPercent ?? 100)
  );
  const [taxMode, setTaxMode] = useState<PiggyBankYieldTaxMode>(
    editingGoal?.yieldConfig?.taxMode ?? 'net'
  );
  const [startMode, setStartMode] = useState<'retroactive' | 'from_date'>(() =>
    editingGoal?.yieldConfig?.startDate ? 'from_date' : 'retroactive'
  );
  const [startDate, setStartDate] = useState<string>(
    () => editingGoal?.yieldConfig?.startDate || getLocalTodayIso()
  );

  const parsedCdiPercent = Number(cdiPercentInput.replace(',', '.'));
  const isCdiValid =
    !yieldEnabled || (Number.isFinite(parsedCdiPercent) && parsedCdiPercent > 0 && parsedCdiPercent <= 500);

  const effectiveAnnualPreview =
    currentAnnualCdi && currentAnnualCdi > 0 && Number.isFinite(parsedCdiPercent) && parsedCdiPercent > 0
      ? (currentAnnualCdi * parsedCdiPercent) / 100
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (mode === 'target' && targetCents <= 0) return;
    if (!isCdiValid) return;

    const yieldConfig: PiggyBankYieldConfig | undefined = yieldEnabled
      ? {
          enabled: true,
          cdiPercent: Number(parsedCdiPercent.toFixed(2)),
          taxMode,
          startDate:
            hasExistingEntries && startMode === 'from_date' && startDate
              ? startDate
              : undefined,
        }
      : undefined;

    onSave({
      id: editingGoal?.id,
      name: trimmed,
      emoji,
      gradient,
      mode,
      targetAmount: mode === 'target' ? centsToAmount(targetCents) : undefined,
      initialDeposit:
        !isEditing && initialDepositCents > 0
          ? centsToAmount(initialDepositCents)
          : undefined,
      yieldConfig,
    });
    onClose();
  };

  const canSubmit =
    name.trim().length > 0 && (mode === 'free' || targetCents > 0) && isCdiValid;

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
              Já tem algum valor guardado nela?{' '}
              <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <CurrencyInput
              cents={initialDepositCents}
              onChangeCents={setInitialDepositCents}
              ariaLabel="Valor inicial guardado em reais"
            />
          </div>
        )}

        {/* 5. Rendimento automático (CDI) */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
                Rendimento automático (CDI)
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Atualiza o saldo automaticamente com o CDI oficial do Banco Central
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={yieldEnabled}
              onClick={() => setYieldEnabled((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                yieldEnabled ? 'bg-emerald-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  yieldEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {yieldEnabled && (
            <div className="space-y-3 pt-1 border-t border-slate-200/80">
              {/* Percentual do CDI */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold text-slate-700">
                    Quanto rende? (% do CDI)
                  </label>
                  {effectiveAnnualPreview !== null && (
                    <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                      ≈ {effectiveAnnualPreview.toFixed(2).replace('.', ',')}% a.a.
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 mb-2">
                  {CDI_PRESETS.map((preset) => {
                    const isActive = parsedCdiPercent === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCdiPercentInput(String(preset))}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition tabular-nums ${
                          isActive
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        {preset}%
                      </button>
                    );
                  })}
                </div>

                <div className="relative">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={500}
                    step="0.5"
                    value={cdiPercentInput}
                    onChange={(e) => setCdiPercentInput(e.target.value)}
                    placeholder="100"
                    className="w-full rounded-xl border border-slate-200 bg-white pl-3.5 pr-16 py-2 text-sm font-bold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500 flex items-center gap-0.5">
                    <Percent className="w-3 h-3" />
                    CDI
                  </span>
                </div>
                {!isCdiValid && (
                  <p className="text-[11px] font-semibold text-rose-600 mt-1">
                    Informe um percentual entre 1% e 500%.
                  </p>
                )}
              </div>

              {/* Modo de imposto */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  Tipo de cálculo
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTaxMode('net')}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      taxMode === 'net'
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-[11px] font-extrabold text-slate-900">
                      Líquido (CDB / Caixinha)
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Desconta IR e IOF estimados
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTaxMode('gross')}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      taxMode === 'gross'
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-[11px] font-extrabold text-slate-900">
                      Bruto / Isento (LCI)
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Sem desconto de imposto
                    </p>
                  </button>
                </div>
              </div>

              {/* Opção de data inicial apenas quando já existem movimentações */}
              {hasExistingEntries && (
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-700">
                    A partir de quando calcular?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStartMode('retroactive')}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold transition ${
                        startMode === 'retroactive'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      Desde os depósitos
                    </button>
                    <button
                      type="button"
                      onClick={() => setStartMode('from_date')}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold transition ${
                        startMode === 'from_date'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      A partir de uma data
                    </button>
                  </div>
                  {startMode === 'from_date' && (
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 6. Ícone / Emoji */}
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

        {/* 7. Cor */}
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
