import React, { useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { DatasetState } from '../types/proyecciones';
import {
  computeCorrelationMatrix,
  computeDescriptiveStats,
  pearsonCorrelation,
} from '../engine/statisticsEngine';
import { formatNumber } from '../engine/financialEngine';
import {
  GroupedBarChart,
  HistogramChart,
  MultiSeriesLineChart,
  ScatterPlotChart,
} from '../components/charts/ProyeccionesCharts';

interface ExploracionDescriptivaViewProps {
  mode: 'exploracion' | 'estadistica' | 'correlaciones';
  dataset: DatasetState;
}

export const ExploracionDescriptivaView: React.FC<ExploracionDescriptivaViewProps> = ({
  mode,
  dataset,
}) => {
  const numericCols = useMemo(
    () =>
      dataset.columns
        .filter(
          (c) =>
            c.included &&
            (c.manualType === 'numerica_continua' ||
              c.manualType === 'numerica_discreta' ||
              c.manualType === 'binaria')
        )
        .map((c) => c.name),
    [dataset.columns]
  );

  const categoricalCols = useMemo(
    () =>
      dataset.columns
        .filter(
          (c) =>
            c.included &&
            (c.manualType === 'categorica_nominal' || c.manualType === 'categorica_ordinal')
        )
        .map((c) => c.name),
    [dataset.columns]
  );

  const dateCol = useMemo(
    () => dataset.columns.find((c) => c.manualType === 'fecha')?.name ?? '',
    [dataset.columns]
  );

  const [selectedX, setSelectedX] = useState(numericCols[0] ?? '');
  const [selectedY, setSelectedY] = useState(numericCols[1] ?? numericCols[0] ?? '');
  const [selectedCat, setSelectedCat] = useState(categoricalCols[0] ?? '');
  const [filterCategory, setFilterCategory] = useState('');
  const [corrMethod, setCorrMethod] = useState<'pearson' | 'spearman'>('pearson');
  const [statFocusCol, setStatFocusCol] = useState(numericCols[0] ?? '');

  const activeX = numericCols.includes(selectedX) ? selectedX : (numericCols[0] ?? '');
  const activeY = numericCols.includes(selectedY) ? selectedY : (numericCols[1] ?? numericCols[0] ?? '');
  const activeCat = categoricalCols.includes(selectedCat) ? selectedCat : (categoricalCols[0] ?? '');
  const activeStatCol = numericCols.includes(statFocusCol) ? statFocusCol : (numericCols[0] ?? '');

  const filteredRows = useMemo(() => {
    if (!activeCat || !filterCategory) return dataset.rows;
    return dataset.rows.filter((r) => String(r[activeCat] ?? '') === filterCategory);
  }, [dataset.rows, activeCat, filterCategory]);

  const categoryValues = useMemo(() => {
    if (!activeCat) return [];
    return Array.from(
      new Set(dataset.rows.map((r) => String(r[activeCat] ?? '')).filter(Boolean))
    );
  }, [dataset.rows, activeCat]);

  const allStats = useMemo(
    () => numericCols.map((col) => computeDescriptiveStats(dataset, col)).filter(Boolean),
    [dataset, numericCols]
  );

  const focusStats = useMemo(
    () => (activeStatCol ? computeDescriptiveStats(dataset, activeStatCol) : null),
    [dataset, activeStatCol]
  );

  const corrCols = numericCols.slice(0, 10);
  const corrMatrix = useMemo(
    () => computeCorrelationMatrix(dataset, corrCols, corrMethod),
    [dataset, corrCols, corrMethod]
  );

  if (numericCols.length === 0) {
    return (
      <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-8 text-center">
        <p className="font-display text-sm font-semibold text-[#0E1116]">
          No hay variables numéricas activas en la base actual.
        </p>
        <p className="text-xs text-[#4A5358] mt-1">
          Habilite variables numéricas en el módulo «Datos y línea base» para explorar distribuciones y correlaciones.
        </p>
      </div>
    );
  }

  // --- MODO: ESTADÍSTICA DESCRIPTIVA ---
  if (mode === 'estadistica') {
    const focusVals = dataset.rows
      .map((r) => r[activeStatCol])
      .filter((v) => typeof v === 'number') as number[];

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
          <div>
            <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
              Módulo 1 · Estadística descriptiva
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
              Resumen de tendencia central, dispersión y percentiles
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#4A5358]">Profundizar variable:</label>
            <select
              value={activeStatCol}
              onChange={(e) => setStatFocusCol(e.target.value)}
              className="bg-white border border-[#DDE3E1] rounded-full px-3.5 py-1.5 text-xs text-[#0E1116]"
            >
              {numericCols.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {focusStats && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                Perfil estadístico · {focusStats.column}
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                {[
                  ['Media', formatNumber(focusStats.mean, 2)],
                  ['Mediana', formatNumber(focusStats.median, 2)],
                  ['Moda', focusStats.mode !== null ? formatNumber(focusStats.mode, 2) : 'N/A'],
                  ['Desv. estándar', formatNumber(focusStats.stdDev, 2)],
                  ['Varianza', formatNumber(focusStats.variance, 2)],
                  ['Coef. variación', focusStats.cv !== null ? `${formatNumber(focusStats.cv, 1)} %` : 'N/A'],
                  ['Mínimo / Máximo', `${formatNumber(focusStats.min, 1)} / ${formatNumber(focusStats.max, 1)}`],
                  ['Q1 / Q3 (RIC)', `${formatNumber(focusStats.q1, 1)} / ${formatNumber(focusStats.q3, 1)}`],
                  ['P5 / P95', `${formatNumber(focusStats.p5, 1)} / ${formatNumber(focusStats.p95, 1)}`],
                  ['Válidos / Faltantes', `${focusStats.count} / ${focusStats.missing}`],
                ].map(([k, v]) => (
                  <div key={k} className="bg-[#F6F8F7] border border-[#DDE3E1] rounded-xl p-2.5">
                    <div className="font-sans text-[11px] text-[#4A5358]">{k}</div>
                    <div className="text-[#0E1116] font-bold mt-0.5">{v}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="xl:col-span-2">
              <HistogramChart
                title={`Distribución de frecuencias · ${activeStatCol}`}
                values={focusVals}
                bins={14}
                exportName={`histograma_${activeStatCol}`}
              />
            </div>
          </div>
        )}

        {/* Tabla completa */}
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDE3E1]">
            <h3 className="font-display text-sm font-semibold text-[#0E1116]">
              Tabla descriptiva de todas las variables numéricas
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                <tr>
                  <th className="text-left py-2.5 px-3 font-display">Variable</th>
                  <th className="text-right py-2.5 px-2 font-display">n</th>
                  <th className="text-right py-2.5 px-2 font-display">Falt.</th>
                  <th className="text-right py-2.5 px-2 font-display">Media</th>
                  <th className="text-right py-2.5 px-2 font-display">Mediana</th>
                  <th className="text-right py-2.5 px-2 font-display">DE</th>
                  <th className="text-right py-2.5 px-2 font-display">Mín</th>
                  <th className="text-right py-2.5 px-2 font-display">Q1</th>
                  <th className="text-right py-2.5 px-2 font-display">Q3</th>
                  <th className="text-right py-2.5 px-2 font-display">Máx</th>
                  <th className="text-right py-2.5 px-3 font-display">CV %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                {allStats.map((s) =>
                  s ? (
                    <tr
                      key={s.column}
                      onClick={() => setStatFocusCol(s.column)}
                      className={`hover:bg-[#F6F8F7] cursor-pointer ${
                        s.column === activeStatCol ? 'bg-[#D9FBF6]/55' : ''
                      }`}
                    >
                      <td className="py-2 px-3 font-sans text-[#0E1116] font-bold">{s.column}</td>
                      <td className="py-2 px-2 text-right text-[#4A5358]">{s.count}</td>
                      <td className="py-2 px-2 text-right text-[#4A5358]">{s.missing}</td>
                      <td className="py-2 px-2 text-right text-[#0E1116]">{formatNumber(s.mean, 2)}</td>
                      <td className="py-2 px-2 text-right text-[#0E1116]">{formatNumber(s.median, 2)}</td>
                      <td className="py-2 px-2 text-right text-[#4A5358]">{formatNumber(s.stdDev, 2)}</td>
                      <td className="py-2 px-2 text-right text-[#4A5358]">{formatNumber(s.min, 1)}</td>
                      <td className="py-2 px-2 text-right text-[#4A5358]">{formatNumber(s.q1, 1)}</td>
                      <td className="py-2 px-2 text-right text-[#4A5358]">{formatNumber(s.q3, 1)}</td>
                      <td className="py-2 px-2 text-right text-[#4A5358]">{formatNumber(s.max, 1)}</td>
                      <td className="py-2 px-3 text-right text-[#007D73] font-bold">
                        {s.cv !== null ? `${formatNumber(s.cv, 1)} %` : '—'}
                      </td>
                    </tr>
                  ) : null
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // --- MODO: CORRELACIONES ---
  if (mode === 'correlaciones') {
    const pairs: { a: string; b: string; r: number }[] = [];
    for (let i = 0; i < corrCols.length; i++) {
      for (let j = i + 1; j < corrCols.length; j++) {
        pairs.push({ a: corrCols[i], b: corrCols[j], r: corrMatrix[i][j] });
      }
    }
    pairs.sort((p1, p2) => Math.abs(p2.r) - Math.abs(p1.r));

    const scatterPts = dataset.rows
      .filter((r) => typeof r[activeX] === 'number' && typeof r[activeY] === 'number')
      .map((r) => ({ x: Number(r[activeX]), y: Number(r[activeY]) }));
    const pairR = pearsonCorrelation(
      scatterPts.map((p) => p.x),
      scatterPts.map((p) => p.y)
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
          <div>
            <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
              Módulo 1 · Matriz de correlaciones y mapa de calor
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
              Relaciones estadísticas entre variables
            </h2>
          </div>
          <div className="flex items-center gap-1 p-1 bg-white border border-[#DDE3E1] rounded-full">
            {(['pearson', 'spearman'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setCorrMethod(m)}
                className={`px-3.5 py-1.5 text-xs font-display font-semibold rounded-full cursor-pointer ${
                  corrMethod === m
                    ? 'bg-[#14E0CF] text-[#0E1116]'
                    : 'text-[#4A5358] hover:text-[#0E1116] hover:bg-[#F6F8F7]'
                }`}
              >
                {m === 'pearson' ? 'Pearson (lineal)' : 'Spearman (monotónica)'}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-[20px] bg-[#FFF1C2] border border-[#8A5A00]/35 text-xs text-[#8A5A00] flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-[#8A5A00] shrink-0" />
          <span>
            Rigor analítico: Una correlación alta indica asociación estadística en los datos observados, pero{' '}
            <strong className="text-[#0E1116]">no implica causalidad directa</strong>. Verifique posibles variables de confusión antes de modificar supuestos.
          </span>
        </div>

        {/* Mapa de calor */}
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 overflow-x-auto">
          <h3 className="font-display text-sm font-semibold text-[#0E1116] mb-3">
            Mapa de calor de correlaciones ({corrMethod === 'pearson' ? 'Pearson r' : 'Spearman ρ'})
          </h3>
          <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
            <thead>
              <tr>
                <th className="p-2 text-left text-[#4A5358]" />
                {corrCols.map((c) => (
                  <th key={c} className="p-2 text-center text-[#4A5358] font-medium max-w-[90px] truncate" title={c}>
                    {c.slice(0, 12)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {corrCols.map((rowCol, i) => (
                <tr key={rowCol}>
                  <td className="p-2 text-left font-sans text-xs font-bold text-[#0E1116] whitespace-nowrap">
                    {rowCol}
                  </td>
                  {corrCols.map((colCol, j) => {
                    const val = corrMatrix[i][j];
                    const abs = Math.abs(val);
                    const bg =
                      i === j
                        ? 'rgba(20, 224, 207, 0.38)'
                        : val >= 0
                        ? `rgba(0, 125, 115, ${(0.06 + abs * 0.30).toFixed(2)})`
                        : `rgba(200, 55, 45, ${(0.06 + abs * 0.30).toFixed(2)})`;
                    return (
                      <td
                        key={colCol}
                        onClick={() => {
                          setSelectedX(rowCol);
                          setSelectedY(colCol);
                        }}
                        style={{ backgroundColor: bg }}
                        className="p-2 text-center border border-[#DDE3E1] text-[#0E1116] font-semibold cursor-pointer hover:outline hover:outline-2 hover:outline-[#0E1116]"
                        title={`${rowCol} × ${colCol}: ${val.toFixed(3)}`}
                      >
                        {val.toFixed(2)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <ScatterPlotChart
            title={`Dispersión: ${activeX} vs ${activeY} (r = ${pairR.toFixed(3)})`}
            subtitle="Haga clic en cualquier celda del mapa de calor para inspeccionar el par"
            points={scatterPts}
            xLabel={activeX}
            yLabel={activeY}
            exportName={`corr_${activeX}_${activeY}`}
          />

          <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
            <h3 className="font-display text-sm font-semibold text-[#0E1116] mb-3">
              Pares con mayor magnitud de asociación
            </h3>
            <div className="divide-y divide-[#DDE3E1] text-xs">
              {pairs.slice(0, 8).map((p) => (
                <button
                  key={`${p.a}-${p.b}`}
                  type="button"
                  onClick={() => {
                    setSelectedX(p.a);
                    setSelectedY(p.b);
                  }}
                  className="w-full py-2.5 flex items-center justify-between text-left hover:bg-[#F6F8F7] px-2 rounded-lg cursor-pointer"
                >
                  <span className="text-[#0E1116] font-bold">
                    {p.a} ↔ {p.b}
                  </span>
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      p.r >= 0 ? 'text-[#007D73]' : 'text-[#C8372D]'
                    }`}
                  >
                    {p.r.toFixed(3)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- MODO: EXPLORACIÓN VISUAL ---
  const xVals = filteredRows.map((r) => r[activeX]).filter((v) => typeof v === 'number') as number[];
  const scatterPoints = filteredRows
    .filter((r) => typeof r[activeX] === 'number' && typeof r[activeY] === 'number')
    .map((r) => ({ x: Number(r[activeX]), y: Number(r[activeY]) }));

  const timeAgg = new Map<string, number[]>();
  if (dateCol) {
    filteredRows.forEach((r) => {
      const d = String(r[dateCol] ?? '');
      const v = r[activeY];
      if (d && typeof v === 'number') {
        const list = timeAgg.get(d) ?? [];
        list.push(v);
        timeAgg.set(d, list);
      }
    });
  }
  const timeLabels = Array.from(timeAgg.keys()).sort();
  const timeValues = timeLabels.map((d) => {
    const arr = timeAgg.get(d) ?? [0];
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  });

  const catStats = categoryValues.slice(0, 6).map((cat) => {
    const vals = dataset.rows
      .filter((r) => String(r[activeCat] ?? '') === cat && typeof r[activeY] === 'number')
      .map((r) => Number(r[activeY]))
      .sort((a, b) => a - b);
    const n = vals.length;
    const mean = n > 0 ? vals.reduce((a, b) => a + b, 0) / n : 0;
    const min = vals[0] ?? 0;
    const max = vals[n - 1] ?? 0;
    const q1 = vals[Math.floor(n * 0.25)] ?? 0;
    const med = vals[Math.floor(n * 0.5)] ?? 0;
    const q3 = vals[Math.floor(n * 0.75)] ?? 0;
    return { cat, mean, min, q1, med, q3, max, n };
  });

  const boxGlobalMin = Math.min(...catStats.map((c) => c.min), 0);
  const boxGlobalMax = Math.max(...catStats.map((c) => c.max), 1);
  const boxRange = boxGlobalMax - boxGlobalMin || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
        <div>
          <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
            Módulo 1 · Exploración visual e interactiva de datos
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
            Distribuciones, dispersión, diagramas de caja y evolución temporal
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={activeX}
            onChange={(e) => setSelectedX(e.target.value)}
            className="bg-white border border-[#DDE3E1] rounded-full px-3.5 py-1.5 text-[#0E1116]"
            aria-label="Variable eje X"
          >
            {numericCols.map((c) => (
              <option key={c} value={c}>X: {c}</option>
            ))}
          </select>
          <select
            value={activeY}
            onChange={(e) => setSelectedY(e.target.value)}
            className="bg-white border border-[#DDE3E1] rounded-full px-3.5 py-1.5 text-[#0E1116]"
            aria-label="Variable eje Y"
          >
            {numericCols.map((c) => (
              <option key={c} value={c}>Y: {c}</option>
            ))}
          </select>
          {activeCat && (
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-white border border-[#DDE3E1] rounded-full px-3.5 py-1.5 text-[#0E1116]"
              aria-label="Filtro por categoría"
            >
              <option value="">Todas ({activeCat})</option>
              {categoryValues.map((cv) => (
                <option key={cv} value={cv}>{cv}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <HistogramChart
          title={`Histograma de ${activeX}`}
          values={xVals}
          bins={12}
          exportName={`hist_${activeX}`}
        />
        <ScatterPlotChart
          title={`Dispersión: ${activeX} vs ${activeY}`}
          subtitle="La línea indica ajuste lineal exploratorio (correlación ≠ causalidad)"
          points={scatterPoints}
          xLabel={activeX}
          yLabel={activeY}
          exportName={`scatter_${activeX}_${activeY}`}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {timeLabels.length > 1 ? (
          <MultiSeriesLineChart
            title={`Evolución temporal promedio · ${activeY}`}
            subtitle={`Agrupado por ${dateCol}`}
            xLabels={timeLabels}
            yUnit=""
            series={[{ name: activeY, color: '#007D73', values: timeValues }]}
            exportName={`evolucion_${activeY}`}
          />
        ) : (
          <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-6 text-xs text-[#4A5358]">
            No se detectó columna de fecha para graficar evolución temporal.
          </div>
        )}

        {catStats.length > 0 && (
          <GroupedBarChart
            title={`Promedio de ${activeY} por ${activeCat}`}
            subtitle="Comparación entre categorías activas"
            categories={catStats.map((c) => c.cat.slice(0, 14))}
            yUnit=""
            series={[{ name: activeY, color: '#14E0CF', values: catStats.map((c) => c.mean) }]}
            exportName={`categorias_${activeY}`}
          />
        )}
      </div>

      {/* Diagrama de caja (Boxplot) por categoría */}
      {catStats.length > 0 && (
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="font-display text-sm font-semibold text-[#0E1116]">
                Diagrama de caja (Mín, Q1, Mediana, Q3, Máx) · {activeY} por {activeCat}
              </h4>
              <p className="text-xs text-[#4A5358]">
                Visualiza dispersión intercuartílica y asimetrías entre segmentos
              </p>
            </div>
            <select
              value={activeCat}
              onChange={(e) => {
                setSelectedCat(e.target.value);
                setFilterCategory('');
              }}
              className="bg-white border border-[#DDE3E1] rounded-full px-3 py-1 text-xs text-[#0E1116]"
            >
              {categoricalCols.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="space-y-3 mt-4">
            {catStats.map((c) => {
              const pMin = ((c.min - boxGlobalMin) / boxRange) * 100;
              const pQ1 = ((c.q1 - boxGlobalMin) / boxRange) * 100;
              const pMed = ((c.med - boxGlobalMin) / boxRange) * 100;
              const pQ3 = ((c.q3 - boxGlobalMin) / boxRange) * 100;
              const pMax = ((c.max - boxGlobalMin) / boxRange) * 100;
              return (
                <div key={c.cat} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-3 truncate text-[#0E1116] font-bold" title={c.cat}>
                    {c.cat}
                  </div>
                  <div className="col-span-6 relative h-7 bg-[#F6F8F7] rounded-lg border border-[#DDE3E1]">
                    <div
                      className="absolute top-1/2 -translate-y-1/2 h-0.5 bg-[#5E6A6F]"
                      style={{ left: `${pMin}%`, width: `${Math.max(1, pMax - pMin)}%` }}
                    />
                    <div
                      className="absolute top-1 bottom-1 bg-[#D9FBF6] border border-[#007D73] rounded"
                      style={{ left: `${pQ1}%`, width: `${Math.max(2, pQ3 - pQ1)}%` }}
                    />
                    <div
                      className="absolute top-0.5 bottom-0.5 w-1 bg-[#0E1116]"
                      style={{ left: `${pMed}%` }}
                    />
                  </div>
                  <div className="col-span-3 text-right font-mono tabular-nums text-[11px] text-[#4A5358]">
                    Med: {formatNumber(c.med, 1)} (n={c.n})
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
