import React, { useRef, useState } from 'react';
import { Compass, Download, Globe2, Target, UserCheck } from 'lucide-react';
import { exportSvgAsPng } from '../../engine/exportEngine';
import { formatCOPM, formatNumber } from '../../engine/financialEngine';

interface ChartHeaderProps {
  title: string;
  subtitle?: string;
  svgRef: React.RefObject<SVGSVGElement | null>;
  exportName: string;
}

const ChartHeader: React.FC<ChartHeaderProps> = ({ title, subtitle, svgRef, exportName }) => (
  <div className="flex items-start justify-between gap-4 mb-3">
    <div>
      <h4 className="font-display text-sm font-semibold text-[#0E1116]">{title}</h4>
      {subtitle && <p className="text-xs text-[#4A5358] mt-0.5">{subtitle}</p>}
    </div>
    <button
      type="button"
      onClick={() => exportSvgAsPng(svgRef.current, `${exportName}.png`)}
      title="Exportar gráfico como imagen PNG"
      className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-[#0E1116] hover:bg-[#D9FBF6] bg-[#F6F8F7] border border-[#DDE3E1] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      <Download className="w-3.5 h-3.5" />
      PNG
    </button>
  </div>
);

// 1. Gráfico de líneas multi-escenario (e.g. Flujo acumulado mensual con punto de Payback)
export const MultiSeriesLineChart: React.FC<{
  title: string;
  subtitle?: string;
  xLabels: string[];
  series: { name: string; color: string; values: number[]; dashed?: boolean }[];
  yUnit?: string;
  showZeroLine?: boolean;
  markerXIndex?: number | null;
  markerLabel?: string;
  exportName?: string;
}> = ({
  title,
  subtitle,
  xLabels,
  series,
  yUnit = 'M COP',
  showZeroLine = false,
  markerXIndex = null,
  markerLabel,
  exportName = 'grafico_lineas',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const w = 720;
  const h = 280;
  const pad = { top: 20, right: 24, bottom: 38, left: 68 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const allVals = series.flatMap((s) => s.values);
  if (showZeroLine) allVals.push(0);
  const minVal = Math.min(...allVals, 0);
  const maxVal = Math.max(...allVals, 1);
  const range = maxVal - minVal || 1;
  const yMin = minVal - range * 0.08;
  const yMax = maxVal + range * 0.08;

  const getX = (i: number) =>
    pad.left + (xLabels.length <= 1 ? plotW / 2 : (i / (xLabels.length - 1)) * plotW);
  const getY = (v: number) => pad.top + ((yMax - v) / (yMax - yMin)) * plotH;

  const yTicks = 5;
  const tickValues = Array.from({ length: yTicks }, (_, i) => yMin + ((yMax - yMin) * i) / (yTicks - 1));

  return (
    <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
      <ChartHeader title={title} subtitle={subtitle} svgRef={svgRef} exportName={exportName} />
      <div className="flex flex-wrap items-center gap-5 mb-3 text-xs text-[#4A5358]">
        {series.map((s) => (
          <div key={s.name} className="flex items-center gap-2">
            <span className="inline-block w-3.5 h-1 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="font-bold text-[#0E1116]">{s.name}</span>
          </div>
        ))}
        {markerXIndex !== null && markerLabel && (
          <span className="text-[#007D73] font-bold font-mono tabular-nums">{markerLabel}</span>
        )}
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {tickValues.map((tv, idx) => {
            const y = getY(tv);
            return (
              <g key={idx}>
                <line x1={pad.left} y1={y} x2={w - pad.right} y2={y} stroke="#E4EAE8" strokeDasharray="3 3" />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#4A5358"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {formatNumber(tv, Math.abs(tv) < 10 ? 1 : 0)}
                </text>
              </g>
            );
          })}

          {showZeroLine && (
            <line
              x1={pad.left}
              y1={getY(0)}
              x2={w - pad.right}
              y2={getY(0)}
              stroke="#007D73"
              strokeWidth="1.4"
              strokeDasharray="5 4"
            />
          )}

          {markerXIndex !== null && markerXIndex >= 0 && markerXIndex < xLabels.length && (
            <g>
              <line
                x1={getX(markerXIndex)}
                y1={pad.top}
                x2={getX(markerXIndex)}
                y2={h - pad.bottom}
                stroke="#0E1116"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <circle
                cx={getX(markerXIndex)}
                cy={getY(0)}
                r="5.5"
                fill="#FFC21A"
                stroke="#0E1116"
                strokeWidth="2"
              />
            </g>
          )}

          {xLabels.map((lbl, i) => {
            const step = Math.max(1, Math.ceil(xLabels.length / 10));
            if (i % step !== 0 && i !== xLabels.length - 1) return null;
            return (
              <text
                key={i}
                x={getX(i)}
                y={h - 12}
                textAnchor="middle"
                fill="#4A5358"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {lbl}
              </text>
            );
          })}

          {series.map((s) => {
            const pts = s.values.map((v, i) => `${getX(i)},${getY(v)}`).join(' ');
            return (
              <polyline
                key={s.name}
                fill="none"
                stroke={s.color}
                strokeWidth={s.name === 'Base' ? 2.6 : 2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                points={pts}
              />
            );
          })}

          {hoverIdx !== null && (
            <g>
              <line
                x1={getX(hoverIdx)}
                y1={pad.top}
                x2={getX(hoverIdx)}
                y2={h - pad.bottom}
                stroke="#5E6A6F"
                strokeOpacity="0.6"
              />
              {series.map((s) => (
                <circle
                  key={s.name}
                  cx={getX(hoverIdx)}
                  cy={getY(s.values[hoverIdx])}
                  r="4.2"
                  fill={s.color}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              ))}
            </g>
          )}

          {xLabels.map((_, i) => {
            const bw = plotW / Math.max(1, xLabels.length);
            return (
              <rect
                key={i}
                x={getX(i) - bw / 2}
                y={pad.top}
                width={bw}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>

        {hoverIdx !== null && (
          <div className="mt-2 flex flex-wrap items-center gap-4 px-3.5 py-2 bg-[#F6F8F7] border border-[#DDE3E1] rounded-xl text-xs font-mono tabular-nums">
            <span className="text-[#0E1116] font-semibold">{xLabels[hoverIdx]}</span>
            {series.map((s) => (
              <span key={s.name} style={{ color: s.color }} className="font-semibold">
                {s.name}: {formatNumber(s.values[hoverIdx], 1)} {yUnit}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// 2. Gráfico de barras agrupadas por escenario
export const GroupedBarChart: React.FC<{
  title: string;
  subtitle?: string;
  categories: string[];
  series: { name: string; color: string; values: number[] }[];
  yUnit?: string;
  exportName?: string;
}> = ({ title, subtitle, categories, series, yUnit = 'M COP', exportName = 'comparativo_barras' }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const w = 680;
  const h = 260;
  const pad = { top: 20, right: 20, bottom: 38, left: 68 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const allVals = [...series.flatMap((s) => s.values), 0];
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals, 1);
  const range = maxVal - minVal || 1;
  const yMin = minVal < 0 ? minVal - range * 0.1 : 0;
  const yMax = maxVal + range * 0.1;
  const getY = (v: number) => pad.top + ((yMax - v) / (yMax - yMin)) * plotH;
  const zeroY = getY(0);

  const groupW = plotW / Math.max(1, categories.length);
  const barW = Math.min(28, (groupW * 0.72) / Math.max(1, series.length));

  return (
    <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
      <ChartHeader title={title} subtitle={subtitle} svgRef={svgRef} exportName={exportName} />
      <div className="flex flex-wrap items-center gap-5 mb-2 text-xs text-[#4A5358]">
        {series.map((s) => (
          <div key={s.name} className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="font-bold text-[#0E1116]">{s.name}</span>
          </div>
        ))}
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const val = yMin + (yMax - yMin) * t;
          const y = getY(val);
          return (
            <g key={idx}>
              <line x1={pad.left} y1={y} x2={w - pad.right} y2={y} stroke="#E4EAE8" strokeDasharray="3 3" />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fill="#4A5358"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {formatNumber(val, 0)}
              </text>
            </g>
          );
        })}
        <line x1={pad.left} y1={zeroY} x2={w - pad.right} y2={zeroY} stroke="#5E6A6F" strokeWidth="1" />
        {categories.map((cat, ci) => {
          const cx = pad.left + ci * groupW + groupW / 2;
          const totalBarsW = series.length * barW + (series.length - 1) * 4;
          const startX = cx - totalBarsW / 2;
          return (
            <g key={cat}>
              {series.map((s, si) => {
                const val = s.values[ci] ?? 0;
                const yVal = getY(val);
                const rectY = val >= 0 ? yVal : zeroY;
                const rectH = Math.max(2, Math.abs(zeroY - yVal));
                return (
                  <g key={s.name}>
                    <rect
                      x={startX + si * (barW + 4)}
                      y={rectY}
                      width={barW}
                      height={rectH}
                      rx="4"
                      fill={s.color}
                    >
                      <title>{`${cat} · ${s.name}: ${formatNumber(val, 1)} ${yUnit}`}</title>
                    </rect>
                  </g>
                );
              })}
              <text x={cx} y={h - 12} textAnchor="middle" fill="#4A5358" fontSize="10">
                {cat}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

// 3. Embudo de mercado TAM -> SAM -> SOM -> Adopción (Colores oficiales Claria)
export const MarketFunnelChart: React.FC<{
  tam: number;
  sam: number;
  som: number;
  adopted: number;
  samPct: number;
  somPct: number;
  adopcionPct: number;
}> = ({ tam, sam, som, adopted, samPct, somPct, adopcionPct }) => {
  const stages = [
    {
      label: 'TAM · Mercado total direccionable',
      value: tam,
      formula: '100 % universo base',
      widthPct: 100,
      bg: '#1A1F24',
      textColor: '#FFFFFF',
      icon: Globe2,
      textAccent: 'text-[#0E1116]',
    },
    {
      label: 'SAM · Mercado disponible',
      value: sam,
      formula: `TAM × ${formatNumber(samPct, 1)} %`,
      widthPct: Math.max(24, Math.min(92, samPct * 1.4)),
      bg: '#007D73',
      textColor: '#FFFFFF',
      icon: Compass,
      textAccent: 'text-[#007D73]',
    },
    {
      label: 'SOM · Mercado capturable objetivo',
      value: som,
      formula: `SAM × ${formatNumber(somPct, 1)} %`,
      widthPct: Math.max(22, Math.min(72, (samPct * somPct) / 15)),
      bg: '#14E0CF',
      textColor: '#0E1116',
      icon: Target,
      textAccent: 'text-[#007D73]',
    },
    {
      label: 'Adopción efectiva (Comercios activos)',
      value: adopted,
      formula: `SOM × ${formatNumber(adopcionPct, 1)} %`,
      widthPct: Math.max(20, Math.min(56, ((samPct * somPct) / 100) * (adopcionPct / 100) * 3.5)),
      bg: '#FFC21A',
      textColor: '#0E1116',
      icon: UserCheck,
      textAccent: 'text-[#8A5A00]',
    },
  ];

  return (
    <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
      <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-[#DDE3E1]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#D9FBF6] border border-[#14E0CF]/60 flex items-center justify-center shrink-0">
            <Globe2 className="w-4 h-4 text-[#007D73]" />
          </div>
          <div>
            <h4 className="font-display text-sm font-semibold text-[#0E1116]">
              Embudo de mercado: TAM → SAM → SOM → Adopción
            </h4>
            <p className="text-xs text-[#4A5358] mt-0.5">
              Estructura multiplicativa independiente sin duplicación de penetración
            </p>
          </div>
        </div>
      </div>
      <div className="space-y-3.5">
        {stages.map((st) => {
          const Icon = st.icon;
          return (
            <div key={st.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="flex items-center gap-2 text-[#0E1116] font-bold">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${st.textAccent}`} />
                  {st.label}
                </span>
                <span className="font-mono tabular-nums text-[#4A5358] whitespace-nowrap">
                  {st.formula} · <strong className="text-[#0E1116]">{formatNumber(st.value, 0)}</strong>
                </span>
              </div>
              <div className="w-full h-8 bg-[#F6F8F7] border border-[#DDE3E1] rounded-xl overflow-hidden flex items-center">
                <div
                  className="h-full rounded-r-xl transition-all duration-200 flex items-center px-3 text-[11px] font-mono tabular-nums font-bold whitespace-nowrap"
                  style={{ width: `${st.widthPct}%`, backgroundColor: st.bg, color: st.textColor }}
                >
                  {formatNumber(st.value, 0)} comercios
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 4. Gráfico Tornado de sensibilidad
export const TornadoChart: React.FC<{
  title: string;
  subtitle?: string;
  baseValue: number;
  items: { label: string; low: number; high: number }[];
  unit?: string;
  exportName?: string;
}> = ({ title, subtitle, baseValue, items, unit = 'M COP', exportName = 'tornado_sensibilidad' }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const w = 700;
  const rowH = 34;
  const pad = { top: 24, right: 32, bottom: 28, left: 190 };
  const h = pad.top + pad.bottom + Math.max(1, items.length) * rowH;

  const allVals = [baseValue, ...items.flatMap((i) => [i.low, i.high])];
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const span = maxVal - minVal || 1;
  const xMin = minVal - span * 0.1;
  const xMax = maxVal + span * 0.1;
  const plotW = w - pad.left - pad.right;
  const getX = (v: number) => pad.left + ((v - xMin) / (xMax - xMin)) * plotW;
  const baseX = getX(baseValue);

  return (
    <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
      <ChartHeader title={title} subtitle={subtitle} svgRef={svgRef} exportName={exportName} />
      <div className="flex flex-wrap items-center gap-5 text-xs text-[#4A5358] mb-2">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 inline-block bg-[#FFC21A] border border-[#8A5A00] rounded-full" /> Escenario bajo (-%)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 inline-block bg-[#14E0CF] border border-[#007D73] rounded-full" /> Escenario alto (+%)
        </span>
        <span className="font-mono tabular-nums text-[#007D73] font-bold">
          Línea base: {formatCOPM(baseValue, 1)}
        </span>
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
        <line x1={baseX} y1={pad.top - 6} x2={baseX} y2={h - pad.bottom} stroke="#0E1116" strokeWidth="1.5" />
        {items.map((item, idx) => {
          const y = pad.top + idx * rowH + 6;
          const xLow = getX(item.low);
          const xHigh = getX(item.high);
          const leftBarX = Math.min(xLow, baseX);
          const leftBarW = Math.max(2, Math.abs(baseX - xLow));
          const rightBarX = Math.min(xHigh, baseX);
          const rightBarW = Math.max(2, Math.abs(xHigh - baseX));

          return (
            <g key={item.label}>
              <text x={pad.left - 10} y={y + 14} textAnchor="end" fill="#0E1116" fontSize="11">
                {item.label}
              </text>
              <rect
                x={leftBarX}
                y={y}
                width={leftBarW}
                height={18}
                rx="4"
                fill={item.low < baseValue ? '#FFC21A' : '#14E0CF'}
                stroke={item.low < baseValue ? '#8A5A00' : '#007D73'}
                strokeWidth="0.7"
              >
                <title>{`${item.label} (-): ${formatNumber(item.low, 1)} ${unit}`}</title>
              </rect>
              <rect
                x={rightBarX}
                y={y}
                width={rightBarW}
                height={18}
                rx="4"
                fill={item.high >= baseValue ? '#14E0CF' : '#FFC21A'}
                stroke={item.high >= baseValue ? '#007D73' : '#8A5A00'}
                strokeWidth="0.7"
              >
                <title>{`${item.label} (+): ${formatNumber(item.high, 1)} ${unit}`}</title>
              </rect>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

// 5. Histograma
export const HistogramChart: React.FC<{
  title: string;
  values: number[];
  bins?: number;
  exportName?: string;
}> = ({ title, values, bins = 12, exportName = 'histograma' }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  if (values.length === 0) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = (max - min) / bins || 1;
  const counts = new Array(bins).fill(0);
  values.forEach((v) => {
    const idx = Math.min(bins - 1, Math.floor((v - min) / step));
    counts[idx]++;
  });
  const maxCount = Math.max(...counts, 1);

  const w = 640;
  const h = 230;
  const pad = { top: 18, right: 16, bottom: 32, left: 46 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const bw = plotW / bins;

  return (
    <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
      <ChartHeader
        title={title}
        subtitle={`n = ${values.length} observaciones · ${bins} intervalos`}
        svgRef={svgRef}
        exportName={exportName}
      />
      <svg ref={svgRef} viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
        {counts.map((c, i) => {
          const barH = (c / maxCount) * plotH;
          const x = pad.left + i * bw;
          const y = pad.top + plotH - barH;
          const bStart = min + i * step;
          const bEnd = bStart + step;
          return (
            <rect
              key={i}
              x={x + 1.5}
              y={y}
              width={Math.max(2, bw - 3)}
              height={barH}
              rx="4"
              fill="#14E0CF"
              stroke="#007D73"
              strokeWidth="0.8"
            >
              <title>{`[${formatNumber(bStart, 1)} – ${formatNumber(bEnd, 1)}]: ${c} registros`}</title>
            </rect>
          );
        })}
        <text x={pad.left} y={h - 10} fill="#4A5358" fontSize="10" fontFamily="IBM Plex Mono, monospace">
          {formatNumber(min, 1)}
        </text>
        <text
          x={w - pad.right}
          y={h - 10}
          textAnchor="end"
          fill="#4A5358"
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
        >
          {formatNumber(max, 1)}
        </text>
      </svg>
    </div>
  );
};

// 6. Diagrama de dispersión con recta de tendencia opcional
export const ScatterPlotChart: React.FC<{
  title: string;
  subtitle?: string;
  points: { x: number; y: number; label?: string }[];
  xLabel: string;
  yLabel: string;
  showTrendLine?: boolean;
  showIdentityLine?: boolean;
  exportName?: string;
}> = ({
  title,
  subtitle,
  points,
  xLabel,
  yLabel,
  showTrendLine = true,
  showIdentityLine = false,
  exportName = 'dispersion',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  if (points.length === 0) return null;

  const w = 640;
  const h = 260;
  const pad = { top: 18, right: 20, bottom: 38, left: 64 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const rX = maxX - minX || 1;
  const rY = maxY - minY || 1;

  const getX = (x: number) => pad.left + ((x - minX) / rX) * plotW;
  const getY = (y: number) => pad.top + ((maxY - y) / rY) * plotH;

  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += Math.pow(xs[i] - mx, 2);
  }
  const slope = den > 0 ? num / den : 0;
  const intercept = my - slope * mx;

  return (
    <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
      <ChartHeader title={title} subtitle={subtitle} svgRef={svgRef} exportName={exportName} />
      <svg ref={svgRef} viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
        <line x1={pad.left} y1={pad.top} x2={pad.left} y2={h - pad.bottom} stroke="#DDE3E1" />
        <line x1={pad.left} y1={h - pad.bottom} x2={w - pad.right} y2={h - pad.bottom} stroke="#DDE3E1" />

        {showIdentityLine && (
          <line
            x1={getX(Math.max(minX, minY))}
            y1={getY(Math.max(minX, minY))}
            x2={getX(Math.min(maxX, maxY))}
            y2={getY(Math.min(maxX, maxY))}
            stroke="#007D73"
            strokeDasharray="4 4"
            strokeWidth="1.6"
          />
        )}

        {showTrendLine && !showIdentityLine && (
          <line
            x1={getX(minX)}
            y1={getY(slope * minX + intercept)}
            x2={getX(maxX)}
            y2={getY(slope * maxX + intercept)}
            stroke="#0E1116"
            strokeWidth="1.8"
          />
        )}

        {points.slice(0, 400).map((p, idx) => (
          <circle
            key={idx}
            cx={getX(p.x)}
            cy={getY(p.y)}
            r="3.6"
            fill="#007D73"
            fillOpacity="0.82"
          >
            <title>{`${xLabel}: ${formatNumber(p.x, 2)} | ${yLabel}: ${formatNumber(p.y, 2)}`}</title>
          </circle>
        ))}

        <text x={pad.left + plotW / 2} y={h - 8} textAnchor="middle" fill="#4A5358" fontSize="10">
          {xLabel}
        </text>
        <text
          x={14}
          y={pad.top + plotH / 2}
          textAnchor="middle"
          fill="#4A5358"
          fontSize="10"
          transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
        >
          {yLabel}
        </text>
      </svg>
    </div>
  );
};
