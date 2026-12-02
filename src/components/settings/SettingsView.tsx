import React, { useEffect, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  Check,
  Download,
  Palette,
  PiggyBank,
  RotateCcw,
  Save,
  Sparkles,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  AppTheme,
  CyclePreferences,
  FinanceState,
  IncomeSourceType,
} from '../../types/finance';
import {
  amountToCents,
  centsToAmount,
  formatBRL,
  formatMonthLabel,
  getBudgetZoneThresholds,
  getPiggyBankProgress,
  MonthSummary,
  parseDecimalInput,
} from '../../utils/calculations';
import { CdiRatesCache } from '../../services/cdiService';
import { APP_THEMES, normalizeFinanceState } from '../../services/storage';
import { CurrencyInput } from '../ui/CurrencyInput';
import { SegmentedControl } from '../ui/SegmentedControl';

interface SettingsViewProps {
  state: FinanceState;
  currentMonthKey: string;
  currentSummary: MonthSummary;
  cyclePrefs: CyclePreferences;
  currentTheme: AppTheme;
  cdiCache?: CdiRatesCache | null;
  onChangeTheme: (theme: AppTheme) => void;
  onOpenWelcomeTour: () => void;
  onOpenCycleConfig: () => void;
  onSetIncomeSource: (source: IncomeSourceType, piggyBankId?: string) => void;
  onGoToPiggyBank: () => void;
  onUpdateSalary: (monthKey: string, salary: number, extraIncome: number) => void;
  onUpdateWarningThreshold: (threshold: number) => void;
  onImportState: (next: FinanceState) => void;
  onExportCsv: () => void;
  onResetEmpty: () => void;
  onLoadDemo: () => void;
}

const WARNING_PRESETS = [
  { label: 'Desativado', value: 0 },
  { label: 'R$ 300', value: 300 },
  { label: 'R$ 500', value: 500 },
  { label: 'R$ 1.000', value: 1000 },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  currentMonthKey,
  currentSummary,
  cyclePrefs,
  currentTheme,
  cdiCache,
  onChangeTheme,
  onOpenWelcomeTour,
  onOpenCycleConfig,
  onSetIncomeSource,
  onGoToPiggyBank,
  onUpdateSalary,
  onUpdateWarningThreshold,
  onImportState,
  onExportCsv,
  onResetEmpty,
  onLoadDemo,
}) => {
  const ownerName = state.profile.ownerName || 'Você';
  const partnerName = state.profile.partnerName || 'Parceiro(a)';
  const hasPartner = state.profile.hasPartner;
  const piggyBanks = state.piggyBanks || [];
  const activeIncomeSource: IncomeSourceType =
    state.incomeSource === 'piggy_bank' &&
    Boolean(state.incomePiggyBankId && piggyBanks.some((g) => g.id === state.incomePiggyBankId))
      ? 'piggy_bank'
      : 'salary';
  const [selectedSourceTab, setSelectedSourceTab] = useState<IncomeSourceType>(activeIncomeSource);

  useEffect(() => {
    setSelectedSourceTab(activeIncomeSource);
  }, [activeIncomeSource]);

  const [salaryInput, setSalaryInput] = useState(String(currentSummary.salary));
  const [extraInput, setExtraInput] = useState(String(currentSummary.extraIncome));
  const [salarySaved, setSalarySaved] = useState(false);

  const [warningCents, setWarningCents] = useState<number>(() =>
    amountToCents(state.profile.warningThreshold ?? 0)
  );
  const [warningSaved, setWarningSaved] = useState(false);

  useEffect(() => {
    setWarningCents(amountToCents(state.profile.warningThreshold ?? 0));
  }, [state.profile.warningThreshold]);

  useEffect(() => {
    setSalaryInput(String(currentSummary.salary));
    setExtraInput(String(currentSummary.extraIncome));
  }, [currentMonthKey, currentSummary.salary, currentSummary.extraIncome]);

  const previewThresholds = getBudgetZoneThresholds(centsToAmount(warningCents));

  const handleSaveSalary = (e: React.FormEvent) => {
    e.preventDefault();
    const s = parseDecimalInput(salaryInput);
    const ex = parseDecimalInput(extraInput);
    onUpdateSalary(currentMonthKey, Number(s.toFixed(2)), Number(ex.toFixed(2)));
    setSalarySaved(true);
    setTimeout(() => setSalarySaved(false), 2000);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `contas-ap-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const normalized = normalizeFinanceState(JSON.parse(String(reader.result)));
        if (normalized) {
          onImportState({ ...normalized, updatedAt: new Date().toISOString() });
          alert('Backup importado com sucesso!');
        } else {
          alert('Arquivo JSON inválido.');
        }
      } catch {
        alert('Erro ao ler o arquivo JSON.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      {/* Guia / Apresentação do App */}
      <section className="rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 p-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900">Como funciona o Contas AP</h3>
              <p className="text-[11px] text-slate-600">
                Veja o tour rápido sobre orçamento livre, cartões e divisão da casa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenWelcomeTour}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition"
          >
            Ver guia
          </button>
        </div>
      </section>

      {/* Tema do App */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-emerald-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">Tema do Aplicativo</h3>
            <p className="text-[11px] text-slate-500">
              Escolha o visual que mais combina com você
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {APP_THEMES.map((t) => {
            const active = currentTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTheme(t.id)}
                className={`p-3 rounded-2xl border text-left transition flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex -space-x-1 mb-1.5">
                    {t.swatches.map((hex, i) => (
                      <span
                        key={i}
                        className="w-4 h-4 rounded-full border border-white/80 shadow-xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <p className="text-xs font-extrabold text-slate-900 truncate">{t.name}</p>
                  <p className="text-[10px] text-slate-500 truncate">{t.subtitle}</p>
                </div>
                {active && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Perfil & Virada do Mês */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Perfil & Virada do Mês</h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Titular: <strong>{ownerName}</strong>
                {hasPartner ? (
                  <>
                    {' '}
                    · Dividindo com <strong>{partnerName}</strong>
                  </>
                ) : (
                  ' · Modo individual'
                )}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Salário dia <strong>{String(cyclePrefs.payday).padStart(2, '0')}</strong> ·{' '}
                {cyclePrefs.billsDueNextMonth
                  ? 'Paga contas do mês seguinte'
                  : 'Paga contas do mesmo mês'}{' '}
                · Cartões viram dia{' '}
                <strong>{String(cyclePrefs.cardClosingDay).padStart(2, '0')}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCycleConfig}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition"
          >
            Editar
          </button>
        </div>
      </section>

      {/* Alerta de Economia */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Alerta de Economia ("Dar uma segurada")
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Avise no Resumo quando sua sobra do mês cair abaixo deste valor
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WARNING_PRESETS.map((preset) => {
            const active =
              Math.round(warningCents / 100) === preset.value && warningCents % 100 === 0;
            return (
              <button
                key={preset.value}
                type="button"
                onClick={() => {
                  setWarningCents(preset.value * 100);
                  onUpdateWarningThreshold(preset.value);
                  setWarningSaved(true);
                  setTimeout(() => setWarningSaved(false), 1800);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateWarningThreshold(centsToAmount(warningCents));
            setWarningSaved(true);
            setTimeout(() => setWarningSaved(false), 2000);
          }}
          className="flex items-center gap-2"
        >
          <CurrencyInput
            cents={warningCents}
            onChangeCents={setWarningCents}
            className="flex-1"
            ariaLabel="Valor limite do alerta de economia"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shrink-0"
          >
            {warningSaved ? 'Salvo!' : 'Salvar'}
          </button>
        </form>

        {warningCents > 0 && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
            <span>
              🟡 Atenção: <strong>≤ {formatBRL(previewThresholds.attentionAt)}</strong>
            </span>
            <span>
              🟠 Segurar: <strong>≤ {formatBRL(previewThresholds.warningAt)}</strong>
            </span>
            <span>
              🔴 Crítico: <strong>≤ {formatBRL(previewThresholds.criticalAt)}</strong>
            </span>
          </div>
        )}
      </section>

      {/* Fonte de Renda (exclusivo: Renda fixa OU Caixinha rendendo CDI) */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-emerald-600 shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">Fonte de Renda</h3>
            <p className="text-[11px] text-slate-500">
              Escolha usar uma renda fixa mensal ou vincular uma caixinha (PigBank)
            </p>
          </div>
        </div>

        <SegmentedControl
          value={selectedSourceTab}
          onChange={(next) => {
            setSelectedSourceTab(next);
            if (next === 'salary') {
              onSetIncomeSource('salary');
            } else if (piggyBanks.length > 0) {
              onSetIncomeSource('piggy_bank', state.incomePiggyBankId || piggyBanks[0].id);
            }
          }}
          options={[
            {
              id: 'salary',
              label: 'Renda fixa',
              icon: <Wallet className="w-3.5 h-3.5" />,
            },
            {
              id: 'piggy_bank',
              label: 'Caixinha (CDI)',
              icon: <PiggyBank className="w-3.5 h-3.5" />,
            },
          ]}
        />

        {selectedSourceTab === 'salary' ? (
          <form onSubmit={handleSaveSalary} className="space-y-3 pt-1">
            <p className="text-[11px] font-semibold text-slate-500">
              Valores para {formatMonthLabel(currentMonthKey)}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Renda / Salário (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={salaryInput}
                  onChange={(e) => setSalaryInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Extra / Férias / 13º (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={extraInput}
                  onChange={(e) => setExtraInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              {salarySaved ? 'Receitas salvas!' : 'Salvar receitas deste mês'}
            </button>
          </form>
        ) : (
          <div className="space-y-2.5 pt-1">
            {piggyBanks.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-center space-y-2">
                <p className="text-xs font-bold text-slate-700">
                  Você ainda não tem nenhuma caixinha criada
                </p>
                <p className="text-[11px] text-slate-500">
                  Crie uma caixinha no PigBank (com ou sem CDI) para usá-la como sua renda.
                </p>
                <button
                  type="button"
                  onClick={onGoToPiggyBank}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                >
                  <PiggyBank className="w-3.5 h-3.5" />
                  Ir para o PigBank
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  {piggyBanks.map((goal) => {
                    const p = getPiggyBankProgress(goal, cdiCache);
                    const isSelected =
                      activeIncomeSource === 'piggy_bank' && state.incomePiggyBankId === goal.id;
                    return (
                      <button
                        key={goal.id}
                        type="button"
                        onClick={() => onSetIncomeSource('piggy_bank', goal.id)}
                        className={`w-full p-3 rounded-2xl border text-left transition flex items-center justify-between gap-2.5 ${
                          isSelected
                            ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xl shrink-0">{goal.emoji}</span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-extrabold text-slate-900 truncate">
                                {goal.name}
                              </p>
                              {goal.yieldConfig?.enabled && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 tabular-nums">
                                  <TrendingUp className="w-2.5 h-2.5" />
                                  {goal.yieldConfig.cdiPercent}% CDI
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 tabular-nums mt-0.5">
                              Saldo atual: <strong>{formatBRL(p.balance)}</strong>
                              {p.netYield > 0 ? ` (+${formatBRL(p.netYield)} CDI)` : ''}
                            </p>
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                  Sua renda e sua sobra do mês acompanham automaticamente o saldo e o rendimento
                  CDI desta caixinha. Contas fixas pagas, faturas pagas e gastos no{' '}
                  <strong>Pix/Débito</strong> são descontados dela automaticamente.
                </p>
              </>
            )}
          </div>
        )}
      </section>

      {/* Backup, Exportação e Templates */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900">Backup, Planilha & Templates</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Backup JSON
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="cursor-pointer py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5">
            <Upload className="w-4 h-4" />
            Restaurar JSON
            <input
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Carregar dados fictícios de exemplo?')) {
                onLoadDemo();
              }
            }}
            className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
          >
            Carregar exemplo
          </button>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Deseja apagar os dados locais e reiniciar o onboarding como um novo usuário?'
                )
              ) {
                onResetEmpty();
              }
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            Testar do zero (reiniciar onboarding)
          </button>
        </div>
      </section>
    </div>
  );
};
