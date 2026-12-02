import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CreditCard as CardIcon,
  Palette,
  Settings,
} from 'lucide-react';
import { AppTheme, CyclePreferences } from '../../types/finance';
import { APP_THEMES } from '../../services/storage';
import {
  addMonths,
  formatMonthLabel,
  formatMonthShort,
  MonthSummary,
  ResolvedCycleMonths,
} from '../../utils/calculations';
import { SyncStatus } from '../../hooks/useCloudSync';

interface AppHeaderProps {
  ownerName: string;
  cloudReady: boolean;
  syncStatus: SyncStatus;
  monthKey: string;
  onChangeMonth: (monthKey: string) => void;
  cycle: ResolvedCycleMonths;
  cyclePrefs: CyclePreferences;
  paymentMonthSummary: MonthSummary;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  isSettingsActive: boolean;
  onOpenSettings: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  ownerName,
  cloudReady,
  syncStatus,
  monthKey,
  onChangeMonth,
  cycle,
  cyclePrefs,
  paymentMonthSummary,
  theme,
  onChangeTheme,
  isSettingsActive,
  onOpenSettings,
}) => {
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const showDualCycleBar = cycle.openCardMonth !== cycle.paymentMonth;

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 pt-safe shadow-2xs">
      <div className="max-w-xl mx-auto px-3.5 sm:px-4 pb-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-[15px] sm:text-base font-extrabold tracking-tight text-slate-900 leading-tight whitespace-nowrap">
            Contas AP
          </h1>
          <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
            {cloudReady ? (
              <>
                <Cloud
                  className={`w-3 h-3 shrink-0 ${
                    syncStatus === 'error'
                      ? 'text-rose-500'
                      : syncStatus === 'syncing'
                      ? 'text-amber-500 animate-pulse'
                      : 'text-emerald-600'
                  }`}
                />
                <span className="truncate">
                  {ownerName} · {syncStatus === 'error' ? 'Erro nuvem' : 'Nuvem'}
                </span>
              </>
            ) : (
              <span className="truncate">{ownerName}</span>
            )}
          </div>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-0.5 sm:gap-1 bg-slate-100 rounded-2xl p-1 shrink-0">
          <button
            type="button"
            onClick={() => onChangeMonth(addMonths(monthKey, -1))}
            className="p-1.5 rounded-xl hover:bg-white text-slate-700 transition"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(cycle.defaultMonth)}
            className="px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold text-slate-900 min-w-[92px] sm:min-w-[112px] text-center whitespace-nowrap"
            title="Toque para voltar ao seu mês principal"
          >
            {formatMonthLabel(monthKey)}
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(addMonths(monthKey, 1))}
            className="p-1.5 rounded-xl hover:bg-white text-slate-700 transition"
            aria-label="Próximo mês"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Barra inteligente de alternância: Pagar vs Gastar */}
      <div className="max-w-xl mx-auto px-4 pb-2.5 flex items-center gap-2">
        {showDualCycleBar ? (
          <div className="flex-1 grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => onChangeMonth(cycle.paymentMonth)}
              className={`py-1.5 px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                monthKey === cycle.paymentMonth
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white/70'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                Pagar · {formatMonthShort(cycle.paymentMonth)}
                {paymentMonthSummary.payableCount > 0
                  ? ` (${paymentMonthSummary.paidCount}/${paymentMonthSummary.payableCount})`
                  : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onChangeMonth(cycle.openCardMonth)}
              className={`py-1.5 px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                monthKey === cycle.openCardMonth
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white/70'
              }`}
            >
              <CardIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                Gastar · {formatMonthShort(cycle.openCardMonth)}
              </span>
            </button>
          </div>
        ) : (
          <div className="flex-1 text-[11px] text-slate-500 font-medium px-1">
            Ciclo: salário dia {String(cyclePrefs.payday).padStart(2, '0')} · cartões viram dia{' '}
            {String(cyclePrefs.cardClosingDay).padStart(2, '0')}
          </div>
        )}

        <div className="relative flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsThemeMenuOpen((v) => !v)}
            className={`p-2 rounded-xl transition shrink-0 ${
              isThemeMenuOpen
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
            title="Escolher tema do aplicativo"
            aria-label="Escolher tema do aplicativo"
          >
            <Palette className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsThemeMenuOpen(false);
              onOpenSettings();
            }}
            className={`p-2 rounded-xl transition shrink-0 ${
              isSettingsActive
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
            title="Ajustes e Planilha anual"
            aria-label="Abrir Ajustes"
          >
            <Settings className="w-4 h-4" />
          </button>

          {isThemeMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsThemeMenuOpen(false)}
              />
              <div className="absolute right-0 top-11 z-50 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl p-2 space-y-1">
                <p className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Tema do aplicativo
                </p>
                {APP_THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onChangeTheme(t.id);
                        setIsThemeMenuOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left transition ${
                        active
                          ? 'bg-emerald-50 text-emerald-900'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex -space-x-1 shrink-0">
                          {t.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="w-4 h-4 rounded-full border border-white/80 shadow-xs"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold leading-tight truncate">{t.name}</p>
                          <p className="text-[10px] text-slate-500 truncate">{t.subtitle}</p>
                        </div>
                      </div>
                      {active && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
