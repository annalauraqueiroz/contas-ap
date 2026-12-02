import React, { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { formatBRL, PiggyEvolutionPoint } from '../../utils/calculations';

interface PiggyEvolutionChartProps {
  series: PiggyEvolutionPoint[];
  targetAmount: number | null;
}

/**
 * Gráfico SVG leve e responsivo de evolução do saldo acumulado na caixinha.
 * Suporta linha pontilhada de meta (quando configurada) e toque nos pontos para ver data/valor.
 */
export const PiggyEvolutionChart: React.FC<PiggyEvolutionChartProps> = ({
  series,
  targetAmount,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (series.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs text-center space-y-1">
        <div className="flex items-center justify-center gap-1.5 text-slate-700">
          <TrendingUp className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">Evolução da caixinha</h3>
        </div>
        <p className="text-xs text-slate-400 py-3">
          Faça o primeiro depósito para acompanhar seu gráfico de evolução aqui.
        </p>
      </div>
    );
  }

  // Inclui um ponto inicial 0 se houver apenas 1 movimentação para desenhar a curva subindo
  const chartPoints =
    series.length === 1
      ? [
          { id: 'origin', date: '', label: 'Início', balance: 0, delta: 0, type: 'deposit' as const },
          series[0],
        ]
      : series;

  const maxDataVal = Math.max(...chartPoints.map((p) => p.balance), 1);
  const maxY = targetAmount
    ? Math.max(maxDataVal, targetAmount) * 1.1
    : maxDataVal * 1.15;

  const width = 320;
  const height = 148;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 16;
  const padBottom = 24;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const coords = chartPoints.map((pt, idx) => {
    const x =
      chartPoints.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (chartPoints.length - 1)) * innerW;
    const y = padTop + innerH - (pt.balance / maxY) * innerH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padTop + innerH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  const targetY =
    targetAmount && targetAmount > 0
      ? padTop + innerH - (targetAmount / maxY) * innerH
      : null;

  const activePoint =
    selectedIdx !== null && coords[selectedIdx]
      ? coords[selectedIdx]
      : coords[coords.length - 1];

  return (
    <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <TrendingUp className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">Evolução</h3>
        </div>
        <div className="text-right tabular-nums">
          <span className="text-[11px] text-slate-500 mr-1.5">
            {activePoint.type === 'yield'
              ? `${activePoint.label} · CDI`
              : activePoint.label}
          </span>
          <span className="text-xs font-extrabold text-emerald-700">
            {formatBRL(activePoint.balance)}
          </span>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label="Gráfico de evolução da caixinha"
        >
          <defs>
            <linearGradient id="piggyAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-emerald-500, #10b981)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--color-emerald-500, #10b981)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Linha base */}
          <line
            x1={padLeft}
            y1={padTop + innerH}
            x2={width - padRight}
            y2={padTop + innerH}
            stroke="currentColor"
            className="text-slate-200"
            strokeWidth="1"
          />

          {/* Linha pontilhada da meta */}
          {targetY !== null && (
            <g>
              <line
                x1={padLeft}
                y1={targetY}
                x2={width - padRight}
                y2={targetY}
                stroke="var(--color-emerald-500, #10b981)"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                opacity="0.65"
              />
              <text
                x={width - padRight}
                y={Math.max(10, targetY - 4)}
                textAnchor="end"
                fontSize="9"
                fontWeight="700"
                fill="var(--color-emerald-700, #047857)"
              >
                Meta {formatBRL(targetAmount!)}
              </text>
            </g>
          )}

          {/* Área preenchida */}
          <path d={areaPath} fill="url(#piggyAreaGrad)" />

          {/* Linha de evolução */}
          <path
            d={linePath}
            fill="none"
            stroke="var(--color-emerald-500, #10b981)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Pontos interativos */}
          {coords.map((pt, idx) => {
            const isSelected = activePoint.id === pt.id;
            return (
              <g
                key={pt.id}
                onClick={() => setSelectedIdx(idx)}
                className="cursor-pointer"
              >
                <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? '4.5' : pt.type === 'yield' ? '4' : '3'}
                  fill={
                    pt.type === 'withdraw' && pt.id !== 'origin'
                      ? '#f43f5e'
                      : pt.type === 'yield'
                      ? '#10b981'
                      : 'var(--color-emerald-600, #059669)'
                  }
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}

          {/* Rótulos de data nas extremidades */}
          <text
            x={coords[0].x}
            y={height - 6}
            textAnchor="start"
            fontSize="9.5"
            className="fill-slate-400"
          >
            {coords[0].label}
          </text>
          {coords.length > 2 && (
            <text
              x={coords[Math.floor(coords.length / 2)].x}
              y={height - 6}
              textAnchor="middle"
              fontSize="9.5"
              className="fill-slate-400"
            >
              {coords[Math.floor(coords.length / 2)].label}
            </text>
          )}
          <text
            x={coords[coords.length - 1].x}
            y={height - 6}
            textAnchor="end"
            fontSize="9.5"
            className="fill-slate-400"
          >
            {coords[coords.length - 1].label}
          </text>
        </svg>
      </div>
    </section>
  );
};
