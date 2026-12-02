import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Sparkles,
  Upload,
  User,
  Users,
} from 'lucide-react';
import { CyclePreferences, FinanceState, ProfileSettings } from '../types/finance';
import { formatMonthLabel, resolveCycleMonths } from '../utils/calculations';
import { normalizeFinanceState } from '../services/storage';
import { StarterTemplate } from '../hooks/useFinanceStore';
import { ModalShell } from './ui/ModalShell';
import { NumberInput } from './ui/NumberInput';

export type { StarterTemplate };

interface CycleOnboardingModalProps {
  isOpen: boolean;
  initialPrefs: CyclePreferences;
  initialProfile: ProfileSettings;
  initialSalary: number;
  isFirstSetup: boolean;
  canClose: boolean;
  onClose: () => void;
  onRestoreBackup?: (state: FinanceState) => void;
  onSave: (payload: {
    prefs: CyclePreferences;
    profile: ProfileSettings;
    defaultSalary: number;
    starterTemplate: StarterTemplate;
  }) => void;
}

export const CycleOnboardingModal: React.FC<CycleOnboardingModalProps> = ({
  isOpen,
  initialPrefs,
  initialProfile,
  initialSalary,
  isFirstSetup,
  canClose,
  onClose,
  onRestoreBackup,
  onSave,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [backupError, setBackupError] = useState<string | null>(null);

  // Step 1: Profile & starter
  const [ownerName, setOwnerName] = useState(
    initialProfile.ownerName === 'Você' ? '' : initialProfile.ownerName
  );
  const [hasPartner, setHasPartner] = useState(initialProfile.hasPartner);
  const [partnerName, setPartnerName] = useState(
    initialProfile.partnerName === 'Parceiro(a)' ? '' : initialProfile.partnerName
  );
  const [salaryInput, setSalaryInput] = useState(
    initialSalary > 0 ? String(initialSalary) : ''
  );
  const [starterTemplate, setStarterTemplate] = useState<StarterTemplate>(
    isFirstSetup ? 'empty' : 'keep'
  );

  // Step 2: Cycle preferences
  const [payday, setPayday] = useState(initialPrefs.payday);
  const [billsDueNextMonth, setBillsDueNextMonth] = useState(initialPrefs.billsDueNextMonth);
  const [cardClosingDay, setCardClosingDay] = useState(initialPrefs.cardClosingDay);
  const [defaultLandingMode, setDefaultLandingMode] = useState<'spending' | 'payment'>(
    initialPrefs.defaultLandingMode
  );

  const preview = useMemo(() => {
    return resolveCycleMonths({
      onboardingCompleted: true,
      payday,
      billsDueNextMonth,
      cardClosingDay,
      defaultLandingMode,
    });
  }, [payday, billsDueNextMonth, cardClosingDay, defaultLandingMode]);

  if (!isOpen) return null;

  const todayFormatted = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onRestoreBackup) return;
    setBackupError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const normalized = normalizeFinanceState(JSON.parse(String(reader.result)));
        if (normalized) {
          onRestoreBackup({ ...normalized, updatedAt: new Date().toISOString() });
        } else {
          setBackupError('Arquivo JSON inválido. Selecione um backup exportado pelo Contas AP.');
        }
      } catch {
        setBackupError('Não foi possível ler este arquivo JSON.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedSalary = parseFloat(salaryInput.replace(/[^\d.,]/g, '').replace(',', '.'));
    const parsedSalary =
      Number.isFinite(cleanedSalary) && cleanedSalary >= 0
        ? Number(cleanedSalary.toFixed(2))
        : initialSalary;

    onSave({
      prefs: {
        onboardingCompleted: true,
        payday,
        billsDueNextMonth,
        cardClosingDay,
        defaultLandingMode,
      },
      profile: {
        ...initialProfile,
        ownerName: ownerName.trim() || 'Você',
        hasPartner,
        partnerName: partnerName.trim() || 'Parceiro(a)',
      },
      defaultSalary: parsedSalary,
      starterTemplate,
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      canClose={canClose}
      headerVariant="dark"
      eyebrow={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">
          <CalendarClock className="w-3.5 h-3.5" />
          Configuração · Passo {step} de 2
        </div>
      }
      title={step === 1 ? 'Seu perfil & divisão da casa' : 'Como funciona a virada do seu mês?'}
      subtitle="Salvo no seu aparelho · editável a qualquer momento"
    >
      {/* Step Indicator */}
        <div className="px-5 pt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`flex-1 h-1.5 rounded-full transition ${
              step >= 1 ? 'bg-emerald-600' : 'bg-slate-200'
            }`}
            aria-label="Passo 1: Perfil"
          />
          <button
            type="button"
            onClick={() => setStep(2)}
            className={`flex-1 h-1.5 rounded-full transition ${
              step === 2 ? 'bg-emerald-600' : 'bg-slate-200'
            }`}
            aria-label="Passo 2: Virada do mês"
          />
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {step === 1 ? (
            <>
              {isFirstSetup && onRestoreBackup && (
                <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-emerald-950">
                        Já tem um backup (.json)?
                      </p>
                      <p className="text-[11px] text-emerald-900/80 leading-snug">
                        Restaure seus cartões, contas e histórico direto sem preencher tudo de novo
                      </p>
                    </div>
                    <label className="cursor-pointer shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs">
                      <Upload className="w-3.5 h-3.5" />
                      Restaurar
                      <input
                        type="file"
                        accept="application/json,.json"
                        onChange={handleImportBackup}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {backupError && (
                    <p className="text-[11px] font-semibold text-rose-700">{backupError}</p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Como você gostaria de ser chamado(a)?
                </label>
                <input
                  type="text"
                  placeholder="Ex: Anna, Lucas, Maria..."
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Você divide contas de casa com alguém?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setHasPartner(true)}
                    className={`p-3 rounded-2xl border text-left transition ${
                      hasPartner
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-emerald-700" />
                      Sim, divido contas
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Ativa acerto automático com parceiro(a) ou roommate
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasPartner(false)}
                    className={`p-3 rounded-2xl border text-left transition ${
                      !hasPartner
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <User className="w-4 h-4 text-slate-700" />
                      Só controle pessoal
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Foco nos meus cartões, contas fixas e sobra do mês
                    </p>
                  </button>
                </div>
              </div>

              {hasPartner && (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Nome de quem divide as contas com você
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Pedro, João, Ana..."
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Renda / salário mensal base (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Ex: 5000,00"
                  value={salaryInput}
                  onChange={(e) => setSalaryInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold tabular-nums text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Você pode ajustar mês a mês depois (ex: 13º, férias, renda variável).
                </p>
              </div>

              {isFirstSetup && (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Como prefere começar?
                  </label>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setStarterTemplate('empty')}
                      className={`w-full p-3 rounded-2xl border text-left transition ${
                        starterTemplate === 'empty'
                          ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900">Começar do zero (limpo)</p>
                      <p className="text-[11px] text-slate-600">
                        Adicione seus próprios cartões e contas fixas do jeito que preferir
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStarterTemplate('demo')}
                      className={`w-full p-3 rounded-2xl border text-left transition ${
                        starterTemplate === 'demo'
                          ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900">
                        Começar com exemplo pronto
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Carrega alguns cartões e contas fictícias para explorar o app
                      </p>
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 pb-safe">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="w-full py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition"
                >
                  Próximo: Virada do mês →
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Pergunta 1: Dia do salário */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  1. Que dia do mês cai o seu salário?
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5 flex-wrap flex-1">
                    {[1, 5, 10, 25, 28, 30].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setPayday(d)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                          payday === d
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Dia {String(d).padStart(2, '0')}
                      </button>
                    ))}
                  </div>
                  <NumberInput
                    min={1}
                    max={31}
                    value={payday}
                    onChange={setPayday}
                    className="w-16 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-center tabular-nums"
                    ariaLabel="Outro dia do salário"
                  />
                </div>
              </div>

              {/* Pergunta 2: Qual mês você paga */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  2. Com esse salário, você paga contas que vencem quando?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBillsDueNextMonth(true)}
                    className={`p-3 rounded-2xl border text-left transition ${
                      billsDueNextMonth
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">
                      Início do mês seguinte
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Ex: salário do fim de Nov paga contas que vencem no início de Dez
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillsDueNextMonth(false)}
                    className={`p-3 rounded-2xl border text-left transition ${
                      !billsDueNextMonth
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">No mesmo mês</p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Ex: recebo no começo do mês e pago contas do próprio mês
                    </p>
                  </button>
                </div>
              </div>

              {/* Pergunta 3: Virada do cartão */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  3. Por volta de qual dia seus cartões viram (fecham a fatura)?
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5 flex-wrap flex-1">
                    {[15, 20, 25, 27, 28].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setCardClosingDay(d)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                          cardClosingDay === d
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Dia {String(d).padStart(2, '0')}
                      </button>
                    ))}
                  </div>
                  <NumberInput
                    min={1}
                    max={31}
                    value={cardClosingDay}
                    onChange={setCardClosingDay}
                    className="w-16 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-center tabular-nums"
                    ariaLabel="Outro dia de fechamento"
                  />
                </div>
              </div>

              {/* Pergunta 4: Qual mês abrir primeiro */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  4. Ao abrir o app, qual mês exibir primeiro?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDefaultLandingMode('payment')}
                    className={`p-3 rounded-2xl border text-left transition ${
                      defaultLandingMode === 'payment'
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-700" />
                      Mês de pagamento atual
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Ver primeiro as contas que vencem agora para ir pagando
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultLandingMode('spending')}
                    className={`p-3 rounded-2xl border text-left transition ${
                      defaultLandingMode === 'spending'
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-emerald-700" />
                      Fatura aberta (gastos novos)
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Ver primeiro quanto ainda posso gastar no cartão agora
                    </p>
                  </button>
                </div>
              </div>

              {/* Prévia ao vivo */}
              <div className="rounded-2xl bg-slate-900 text-white p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  Como o app fica hoje ({todayFormatted}):
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div
                    className={`rounded-xl p-2.5 border ${
                      defaultLandingMode === 'payment'
                        ? 'bg-indigo-500/20 border-indigo-400/50'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <p className="text-[10px] text-slate-300">Pagar contas agora</p>
                    <p className="font-extrabold text-sm text-white">
                      {formatMonthLabel(preview.paymentMonth)}
                    </p>
                    {defaultLandingMode === 'payment' && (
                      <p className="text-[10px] text-indigo-300 font-semibold mt-0.5">
                        ★ Abre primeiro
                      </p>
                    )}
                  </div>
                  <div
                    className={`rounded-xl p-2.5 border ${
                      defaultLandingMode === 'spending'
                        ? 'bg-emerald-500/20 border-emerald-400/50'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <p className="text-[10px] text-slate-300">Fatura aberta (gastar)</p>
                    <p className="font-extrabold text-sm text-white">
                      {formatMonthLabel(preview.openCardMonth)}
                    </p>
                    {defaultLandingMode === 'spending' && (
                      <p className="text-[10px] text-emerald-300 font-semibold mt-0.5">
                        ★ Abre primeiro
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 pb-safe">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition"
                >
                  ← Voltar
                </button>
                <button
                  type="submit"
                  className="col-span-2 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition"
                >
                  Salvar e abrir {formatMonthLabel(preview.defaultMonth)}
                </button>
              </div>
            </>
          )}
      </form>
    </ModalShell>
  );
};
