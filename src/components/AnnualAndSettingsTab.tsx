import React, { useMemo, useState } from 'react';
import { Settings, Table2 } from 'lucide-react';
import { AppTheme, CyclePreferences, FinanceState, IncomeSourceType } from '../types/finance';
import {
  calculateMonthSummary,
  makeMonthKey,
  MONTH_SHORT,
  parseMonthKey,
} from '../utils/calculations';
import { CdiRatesCache } from '../services/cdiService';
import { AnnualProjectionTable } from './settings/AnnualProjectionTable';
import { SettingsView } from './settings/SettingsView';
import { SegmentedControl } from './ui/SegmentedControl';

interface AnnualAndSettingsTabProps {
  state: FinanceState;
  currentMonthKey: string;
  cyclePrefs: CyclePreferences;
  currentTheme: AppTheme;
  cdiCache?: CdiRatesCache | null;
  onChangeTheme: (theme: AppTheme) => void;
  onOpenWelcomeTour: () => void;
  onOpenCycleConfig: () => void;
  onSetIncomeSource: (source: IncomeSourceType, piggyBankId?: string) => void;
  onGoToPiggyBank: () => void;
  onSelectMonth: (monthKey: string) => void;
  onUpdateSalary: (monthKey: string, salary: number, extraIncome: number) => void;
  onUpdateWarningThreshold: (threshold: number) => void;
  onImportState: (next: FinanceState) => void;
  onResetEmpty: () => void;
  onLoadDemo: () => void;
}

export const AnnualAndSettingsTab: React.FC<AnnualAndSettingsTabProps> = ({
  state,
  currentMonthKey,
  cyclePrefs,
  currentTheme,
  cdiCache,
  onChangeTheme,
  onOpenWelcomeTour,
  onOpenCycleConfig,
  onSetIncomeSource,
  onGoToPiggyBank,
  onSelectMonth,
  onUpdateSalary,
  onUpdateWarningThreshold,
  onImportState,
  onResetEmpty,
  onLoadDemo,
}) => {
  const [subTab, setSubTab] = useState<'settings' | 'annual'>('settings');
  const currentYear = parseMonthKey(currentMonthKey).year;

  const ownerName = state.profile.ownerName || 'Você';
  const partnerName = state.profile.partnerName || 'Parceiro(a)';
  const hasPartner = state.profile.hasPartner;

  const currentSummary = useMemo(
    () => calculateMonthSummary(state, currentMonthKey, cdiCache),
    [state, currentMonthKey, cdiCache]
  );

  const annualSummaries = useMemo(
    () =>
      Array.from({ length: 12 }, (_, idx) =>
        calculateMonthSummary(state, makeMonthKey(currentYear, idx), cdiCache)
      ),
    [state, currentYear, cdiCache]
  );

  const handleExportCsv = () => {
    const header = ['Categoria', ...MONTH_SHORT].join(';');
    const rows: string[] = [header];
    const fmt = (n: number) => `"R$ ${n.toFixed(2).replace('.', ',')}"`;

    rows.push(
      [
        'Renda + Extras',
        ...annualSummaries.map((s) => fmt(s.salary + s.extraIncome + s.scheduledIncomesTotal)),
      ].join(';')
    );
    if (hasPartner) {
      rows.push(
        [
          `Parte de ${partnerName} (abatido)`,
          ...annualSummaries.map((s) => fmt(s.partnerOwesOwner)),
        ].join(';')
      );
    }
    rows.push(
      ['Contas Fixas', ...annualSummaries.map((s) => fmt(s.fixedNonReserveTotal))].join(';')
    );

    for (const card of state.cards) {
      rows.push(
        [
          `Cartão: ${card.name}`,
          ...annualSummaries.map((s) => {
            const c = s.cardSummaries.find((x) => x.card.id === card.id);
            return fmt(c ? c.invoiceTotal : 0);
          }),
        ].join(';')
      );
    }

    rows.push(['Reserva', ...annualSummaries.map((s) => fmt(s.reserveTotal))].join(';'));
    rows.push(
      ['TOTAL CONTAS', ...annualSummaries.map((s) => fmt(s.totalOutflowsGross))].join(';')
    );
    rows.push(['SOBRA DO MÊS', ...annualSummaries.map((s) => fmt(s.remainingBudget))].join(';'));
    if (hasPartner) {
      rows.push(
        [
          `Pix Líquido ${ownerName} -> ${partnerName}`,
          ...annualSummaries.map((s) => fmt(s.netOwnerToPartner)),
        ].join(';')
      );
    }

    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `controle-financeiro-${currentYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <SegmentedControl
        value={subTab}
        onChange={setSubTab}
        options={[
          {
            id: 'settings',
            label: 'Ajustes',
            icon: <Settings className="w-4 h-4" />,
          },
          {
            id: 'annual',
            label: `Planilha ${currentYear}`,
            icon: <Table2 className="w-4 h-4" />,
          },
        ]}
      />

      {subTab === 'annual' ? (
        <AnnualProjectionTable
          state={state}
          currentYear={currentYear}
          currentMonthKey={currentMonthKey}
          annualSummaries={annualSummaries}
          onSelectMonth={onSelectMonth}
          onExportCsv={handleExportCsv}
        />
      ) : (
        <SettingsView
          state={state}
          currentMonthKey={currentMonthKey}
          currentSummary={currentSummary}
          cyclePrefs={cyclePrefs}
          currentTheme={currentTheme}
          cdiCache={cdiCache}
          onChangeTheme={onChangeTheme}
          onOpenWelcomeTour={onOpenWelcomeTour}
          onOpenCycleConfig={onOpenCycleConfig}
          onSetIncomeSource={onSetIncomeSource}
          onGoToPiggyBank={onGoToPiggyBank}
          onUpdateSalary={onUpdateSalary}
          onUpdateWarningThreshold={onUpdateWarningThreshold}
          onImportState={onImportState}
          onExportCsv={handleExportCsv}
          onResetEmpty={onResetEmpty}
          onLoadDemo={onLoadDemo}
        />
      )}
    </div>
  );
};
