import React from 'react';
import { Download } from 'lucide-react';
import { FinanceState } from '../../types/finance';
import { formatBRL, MONTH_SHORT, MonthSummary } from '../../utils/calculations';

interface AnnualProjectionTableProps {
  state: FinanceState;
  currentYear: number;
  currentMonthKey: string;
  annualSummaries: MonthSummary[];
  onSelectMonth: (monthKey: string) => void;
  onExportCsv: () => void;
}

export const AnnualProjectionTable: React.FC<AnnualProjectionTableProps> = ({
  state,
  currentYear,
  currentMonthKey,
  annualSummaries,
  onSelectMonth,
  onExportCsv,
}) => {
  const partnerName = state.profile.partnerName || 'Parceiro(a)';
  const hasPartner = state.profile.hasPartner;

  return (
    <section className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-xs">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Projeção Anual {currentYear}</h3>
          <p className="text-[11px] text-slate-500">
            Toque em qualquer mês para abrir · arraste para o lado
          </p>
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-xl hover:bg-emerald-100 transition"
        >
          <Download className="w-3.5 h-3.5" />
          CSV
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="sticky left-0 z-10 bg-slate-50 text-left py-2.5 px-3 font-bold text-slate-700 min-w-[130px] border-r border-slate-200">
                Linha
              </th>
              {annualSummaries.map((s, idx) => {
                const isActive = s.monthKey === currentMonthKey;
                return (
                  <th key={s.monthKey} className="p-0">
                    <button
                      type="button"
                      onClick={() => onSelectMonth(s.monthKey)}
                      className={`w-full py-2.5 px-2.5 font-bold text-right transition min-w-[86px] ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {MONTH_SHORT[idx]}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            <tr>
              <td className="sticky left-0 bg-white py-2 px-3 font-semibold text-slate-700 border-r border-slate-100">
                Contas Fixas
              </td>
              {annualSummaries.map((s) => (
                <td key={s.monthKey} className="py-2 px-2.5 text-right text-slate-700">
                  {formatBRL(s.fixedNonReserveTotal)}
                </td>
              ))}
            </tr>

            {state.cards.map((card) => (
              <tr key={card.id}>
                <td className="sticky left-0 bg-white py-2 px-3 text-slate-600 border-r border-slate-100">
                  {card.name}
                </td>
                {annualSummaries.map((s) => {
                  const cs = s.cardSummaries.find((x) => x.card.id === card.id);
                  const val = cs ? cs.invoiceTotal : 0;
                  return (
                    <td
                      key={s.monthKey}
                      className={`py-2 px-2.5 text-right ${
                        val > 0 ? 'text-slate-800' : 'text-slate-300'
                      }`}
                    >
                      {val > 0 ? formatBRL(val) : '—'}
                    </td>
                  );
                })}
              </tr>
            ))}

            <tr>
              <td className="sticky left-0 bg-white py-2 px-3 font-semibold text-indigo-700 border-r border-slate-100">
                Reserva
              </td>
              {annualSummaries.map((s) => (
                <td key={s.monthKey} className="py-2 px-2.5 text-right text-indigo-700">
                  {formatBRL(s.reserveTotal)}
                </td>
              ))}
            </tr>

            <tr className="bg-slate-50 font-bold">
              <td className="sticky left-0 bg-slate-50 py-2.5 px-3 text-slate-900 border-r border-slate-200">
                TOTAL CONTAS
              </td>
              {annualSummaries.map((s) => (
                <td key={s.monthKey} className="py-2.5 px-2.5 text-right text-slate-900">
                  {formatBRL(s.totalOutflowsGross)}
                </td>
              ))}
            </tr>

            <tr>
              <td className="sticky left-0 bg-white py-2 px-3 font-semibold text-slate-700 border-r border-slate-100">
                Renda + Extras
              </td>
              {annualSummaries.map((s) => (
                <td key={s.monthKey} className="py-2 px-2.5 text-right text-slate-700">
                  {formatBRL(s.salary + s.extraIncome + s.scheduledIncomesTotal)}
                </td>
              ))}
            </tr>

            {hasPartner && (
              <tr>
                <td className="sticky left-0 bg-white py-2 px-3 font-semibold text-emerald-700 border-r border-slate-100">
                  Parte {partnerName}
                </td>
                {annualSummaries.map((s) => (
                  <td key={s.monthKey} className="py-2 px-2.5 text-right text-emerald-700">
                    {formatBRL(s.partnerOwesOwner)}
                  </td>
                ))}
              </tr>
            )}

            <tr className="bg-emerald-50/70 font-extrabold">
              <td className="sticky left-0 bg-emerald-50 py-2.5 px-3 text-emerald-950 border-r border-emerald-200">
                SOBRA
              </td>
              {annualSummaries.map((s) => (
                <td
                  key={s.monthKey}
                  className={`py-2.5 px-2.5 text-right ${
                    s.remainingBudget >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatBRL(s.remainingBudget)}
                </td>
              ))}
            </tr>

            {hasPartner && (
              <tr className="bg-indigo-50/50 font-semibold">
                <td className="sticky left-0 bg-indigo-50 py-2 px-3 text-indigo-950 border-r border-indigo-200">
                  Pix → {partnerName}
                </td>
                {annualSummaries.map((s) => (
                  <td key={s.monthKey} className="py-2 px-2.5 text-right text-indigo-900">
                    {formatBRL(s.netOwnerToPartner)}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
