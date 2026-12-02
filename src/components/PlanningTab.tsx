import React, { useMemo, useState } from 'react';
import { BarChart3, Calendar } from 'lucide-react';
import { CyclePreferences, FinanceState, FixedBill, IncomeEntry } from '../types/finance';
import {
  calculateMonthSummary,
  makeMonthKey,
  MONTH_SHORT,
  MonthSummary,
  parseMonthKey,
} from '../utils/calculations';
import { CdiRatesCache } from '../services/cdiService';
import { DueCalendarView } from './planning/DueCalendarView';
import { AnnualOverviewView } from './planning/AnnualOverviewView';
import { SegmentedControl } from './ui/SegmentedControl';

interface PlanningTabProps {
  state: FinanceState;
  summary: MonthSummary;
  cyclePrefs: CyclePreferences;
  cdiCache?: CdiRatesCache | null;
  onSelectMonth: (monthKey: string) => void;
  onToggleBillPaid: (billId: string) => void;
  onToggleCardPaid: (cardId: string) => void;
  onToggleIncomeReceived: (incomeId: string) => void;
  onEditFixedBill: (bill: FixedBill) => void;
  onEditIncome: (income: IncomeEntry) => void;
  onGoToCard: (cardId: string) => void;
}

export const PlanningTab: React.FC<PlanningTabProps> = ({
  state,
  summary,
  cyclePrefs,
  cdiCache,
  onSelectMonth,
  onToggleBillPaid,
  onToggleCardPaid,
  onToggleIncomeReceived,
  onEditFixedBill,
  onEditIncome,
  onGoToCard,
}) => {
  const [subTab, setSubTab] = useState<'calendar' | 'annual'>('calendar');
  const currentYear = parseMonthKey(summary.monthKey).year;

  const ownerName = state.profile.ownerName || 'Você';
  const partnerName = state.profile.partnerName || 'Parceiro(a)';
  const hasPartner = state.profile.hasPartner;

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
            id: 'calendar',
            label: 'Calendário',
            icon: <Calendar className="w-3.5 h-3.5" />,
          },
          {
            id: 'annual',
            label: `12 Meses (${currentYear})`,
            icon: <BarChart3 className="w-3.5 h-3.5" />,
          },
        ]}
      />

      <div key={subTab} className="animate-tab-enter">
        {subTab === 'calendar' ? (
          <DueCalendarView
            summary={summary}
            cyclePrefs={cyclePrefs}
            onToggleBillPaid={onToggleBillPaid}
            onToggleCardPaid={onToggleCardPaid}
            onToggleIncomeReceived={onToggleIncomeReceived}
            onEditFixedBill={onEditFixedBill}
            onEditIncome={onEditIncome}
            onGoToCard={onGoToCard}
          />
        ) : (
          <AnnualOverviewView
            state={state}
            currentYear={currentYear}
            currentMonthKey={summary.monthKey}
            annualSummaries={annualSummaries}
            onSelectMonth={onSelectMonth}
            onExportCsv={handleExportCsv}
          />
        )}
      </div>
    </div>
  );
};
