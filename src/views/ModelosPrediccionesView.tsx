import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  DatasetState,
  PredictionRecord,
  RegressionModelResult,
  ScenarioAssumptions,
  ScenarioId,
} from '../types/proyecciones';
import {
  predictWithModel,
  trainLinearRegressionModel,
} from '../engine/statisticsEngine';
import { formatNumber } from '../engine/financialEngine';
import {
  HistogramChart,
  ScatterPlotChart,
} from '../components/charts/ProyeccionesCharts';

interface ModelosPrediccionesViewProps {
  mode: 'modelos' | 'predicciones';
  dataset: DatasetState;
  models: RegressionModelResult[];
  activeModelId: string | null;
  onAddModel: (m: RegressionModelResult) => void;
  onSelectModel: (id: string) => void;
  predictions: PredictionRecord[];
  onAddPrediction: (p: PredictionRecord) => void;
  onApplyPredictionToScenario: (
    scenarioId: ScenarioId,
    field: keyof ScenarioAssumptions,
    value: number
  ) => void;
  onNavigate: (view: string) => void;
}

export const ModelosPrediccionesView: React.FC<ModelosPrediccionesViewProps> = ({
  mode,
  dataset,
  models,
  activeModelId,
  onAddModel,
  onSelectModel,
  predictions,
  onAddPrediction,
  onApplyPredictionToScenario,
  onNavigate,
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

  const defaultY = numericCols.includes('ingreso_credibanco_m_cop')
    ? 'ingreso_credibanco_m_cop'
    : (numericCols[numericCols.length - 1] ?? '');
  const defaultXs = numericCols.includes('transacciones_aprobadas') && numericCols.includes('ticket_promedio_cop')
    ? ['transacciones_aprobadas', 'ticket_promedio_cop']
    : numericCols.filter((c) => c !== defaultY).slice(0, 2);

  const [modelName, setModelName] = useState('Modelo OLS Ingreso Credibanco');
  const [targetY, setTargetY] = useState(defaultY);
  const [selectedXs, setSelectedXs] = useState<string[]>(defaultXs);
  const [modelType, setModelType] = useState<'simple' | 'multiple'>('multiple');
  const [trainPct, setTrainPct] = useState(80);
  const [splitMode, setSplitMode] = useState<'aleatorio' | 'cronologico'>('cronologico');
  const [seed, setSeed] = useState(2026);
  const [includeIntercept, setIncludeIntercept] = useState(true);
  const [trainError, setTrainError] = useState<string | null>(null);

  const activeModel = models.find((m) => m.id === activeModelId) ?? models[0] ?? null;

  const [predInputs, setPredInputs] = useState<Record<string, number>>({});
  const [targetScenarioApply, setTargetScenarioApply] = useState<ScenarioId>('base');
  const [targetFieldApply, setTargetFieldApply] = useState<keyof ScenarioAssumptions>('ticketPromedio');
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  const toggleX = (col: string) => {
    if (modelType === 'simple') {
      setSelectedXs([col]);
      return;
    }
    setSelectedXs((prev) =>
      prev.includes(col) ? prev.filter((x) => x !== col) : [...prev, col]
    );
  };

  const handleTrain = () => {
    const xs = modelType === 'simple' ? selectedXs.slice(0, 1) : selectedXs;
    const { model, error } = trainLinearRegressionModel({
      dataset,
      nombre: modelName.trim() || `Modelo ${targetY}`,
      targetY,
      predictorsX: xs,
      includeIntercept,
      splitMode,
      trainPct,
      seed,
    });
    if (error || !model) {
      setTrainError(error ?? 'No se pudo entrenar el modelo.');
      return;
    }
    setTrainError(null);
    onAddModel(model);
  };

  const getInputVal = (col: string): number => {
    if (col in predInputs) return predInputs[col];
    const nums = dataset.rows
      .map((r) => r[col])
      .filter((v) => typeof v === 'number') as number[];
    if (nums.length === 0) return 0;
    return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
  };

  const handleGeneratePrediction = () => {
    if (!activeModel) return;
    const inputsObj: Record<string, number> = {};
    activeModel.predictorsX.forEach((x) => {
      inputsObj[x] = getInputVal(x);
    });
    const res = predictWithModel(activeModel, inputsObj, dataset);
    onAddPrediction({
      id: `pred-${Date.now()}`,
      modeloId: activeModel.id,
      modeloNombre: activeModel.nombre,
      targetY: activeModel.targetY,
      inputs: inputsObj,
      predictedY: res.predictedY,
      piLower: res.piLower,
      piUpper: res.piUpper,
      fueraDeRango: res.fueraDeRango,
      createdAt: new Date().toISOString(),
    });
  };

  const exportPredictionsCsv = () => {
    if (predictions.length === 0) return;
    const header = 'fecha,modelo,variable_y,estimado_y,ic_95_inf,ic_95_sup,fuera_de_rango,inputs\n';
    const body = predictions
      .map(
        (p) =>
          `${p.createdAt},"${p.modeloNombre}",${p.targetY},${p.predictedY.toFixed(4)},${p.piLower.toFixed(4)},${p.piUpper.toFixed(4)},${p.fueraDeRango},"${JSON.stringify(p.inputs).replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'predicciones_proyecciones.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'predicciones') {
    const latestPred = predictions[0] ?? null;

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
          <div>
            <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
              Módulo 1 · Generación de predicciones e integración al modelo de negocio
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
              Simulador de predicciones estadísticas con intervalos de confianza
            </h2>
          </div>
          {predictions.length > 0 && (
            <button
              type="button"
              onClick={exportPredictionsCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-display font-semibold bg-white border-2 border-[#0E1116] text-[#0E1116] hover:bg-[#F6F8F7] rounded-full cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar predicciones CSV
            </button>
          )}
        </div>

        {!activeModel ? (
          <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-8 text-center space-y-3">
            <p className="font-display text-sm font-semibold text-[#0E1116]">
              No hay ningún modelo estadístico entrenado todavía.
            </p>
            <p className="text-xs text-[#4A5358]">
              Entrene un modelo de regresión lineal simple o múltiple primero para generar predicciones trazables.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('modelos')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-display font-semibold bg-[#14E0CF] hover:bg-[#0ECBB9] text-[#0E1116] rounded-full cursor-pointer"
            >
              Ir a Modelos predictivos
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-4">
              <div>
                <label className="block text-xs text-[#4A5358] mb-1">Modelo aplicado</label>
                <select
                  value={activeModel.id}
                  onChange={(e) => onSelectModel(e.target.value)}
                  className="w-full bg-white border border-[#DDE3E1] rounded-xl px-3 py-2 text-xs text-[#0E1116]"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre} (R² test: {(m.r2Test * 100).toFixed(1)} %)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#DDE3E1]">
                <div className="font-display text-xs font-semibold text-[#0E1116]">
                  Valores de variables independientes (X)
                </div>
                {activeModel.predictorsX.map((col) => (
                  <div key={col}>
                    <label className="block text-xs text-[#4A5358] mb-1">{col}</label>
                    <input
                      type="number"
                      step="any"
                      value={getInputVal(col)}
                      onChange={(e) =>
                        setPredInputs((prev) => ({
                          ...prev,
                          [col]: Number(e.target.value),
                        }))
                      }
                      className="w-full bg-[#F6F8F7] border border-[#DDE3E1] focus:border-[#0E1116] rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-[#0E1116] outline-none"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleGeneratePrediction}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-display font-semibold bg-[#14E0CF] hover:bg-[#0ECBB9] text-[#0E1116] rounded-full cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Calcular predicción de {activeModel.targetY}
              </button>
            </div>

            <div className="xl:col-span-2 space-y-4">
              {latestPred ? (
                <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#DDE3E1]">
                    <div>
                      <div className="text-xs text-[#007D73] font-bold">
                        Última predicción · {latestPred.modeloNombre}
                      </div>
                      <div className="font-display text-2xl font-bold font-mono tabular-nums text-[#0E1116] mt-1">
                        {latestPred.targetY} estimado:{' '}
                        <span className="claria-highlight">{formatNumber(latestPred.predictedY, 2)}</span>
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-xs text-[#4A5358]">
                      <div>Intervalo de predicción 95 %</div>
                      <div className="text-[#0E1116] font-bold text-sm mt-0.5">
                        [{formatNumber(latestPred.piLower, 2)} , {formatNumber(latestPred.piUpper, 2)}]
                      </div>
                    </div>
                  </div>

                  {latestPred.fueraDeRango && (
                    <div className="p-3.5 rounded-[16px] bg-[#FFF1C2] border border-[#8A5A00]/40 text-xs text-[#8A5A00] flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#8A5A00] shrink-0" />
                      <span>
                        Advertencia de extrapolación: al menos una variable de entrada está fuera del rango histórico observado en la muestra de entrenamiento.
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#DDE3E1] flex flex-wrap items-end gap-3">
                    <div>
                      <label className="block text-[11px] text-[#4A5358] mb-1">
                        Inyectar predicción en escenario
                      </label>
                      <select
                        value={targetScenarioApply}
                        onChange={(e) => setTargetScenarioApply(e.target.value as ScenarioId)}
                        className="bg-white border border-[#DDE3E1] rounded-xl px-2.5 py-1.5 text-xs text-[#0E1116]"
                      >
                        <option value="conservador">Conservador</option>
                        <option value="base">Base</option>
                        <option value="optimista">Optimista</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#4A5358] mb-1">
                        Variable destino del modelo financiero
                      </label>
                      <select
                        value={targetFieldApply}
                        onChange={(e) =>
                          setTargetFieldApply(e.target.value as keyof ScenarioAssumptions)
                        }
                        className="bg-white border border-[#DDE3E1] rounded-xl px-2.5 py-1.5 text-xs text-[#0E1116]"
                      >
                        <option value="ticketPromedio">Ticket promedio (COP)</option>
                        <option value="tasaAdopcion">Tasa de adopción (%)</option>
                        <option value="tasaAprobacion">Tasa de aprobación (%)</option>
                        <option value="tasaIngresoEfectivo">Ingreso efectivo (%)</option>
                        <option value="frecuenciaAnual">Frecuencia anual (tx/año)</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onApplyPredictionToScenario(
                          targetScenarioApply,
                          targetFieldApply,
                          Number(latestPred.predictedY.toFixed(2))
                        );
                        setAppliedBanner(
                          `Valor ${formatNumber(latestPred.predictedY, 2)} aplicado a ${targetFieldApply} en escenario ${targetScenarioApply}.`
                        );
                      }}
                      className="px-4 py-2 text-xs font-display font-semibold bg-[#FFC21A] hover:bg-[#F0B40D] text-[#0E1116] rounded-full cursor-pointer"
                    >
                      Aplicar al simulador financiero
                    </button>
                  </div>

                  {appliedBanner && (
                    <div className="text-xs text-[#007D73] font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {appliedBanner}
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-6 text-xs text-[#4A5358]">
                  Ingrese valores en el panel izquierdo y presione «Calcular predicción» para evaluar un escenario.
                </div>
              )}

              {predictions.length > 0 && (
                <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#DDE3E1]">
                    <h4 className="font-display text-sm font-semibold text-[#0E1116]">
                      Historial y comparación de predicciones ({predictions.length})
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                        <tr>
                          <th className="text-left py-2 px-3 font-display">Modelo / Y</th>
                          <th className="text-left py-2 px-3 font-display">Entradas X</th>
                          <th className="text-right py-2 px-3 font-display">Estimado Y</th>
                          <th className="text-right py-2 px-3 font-display">IC 95 %</th>
                          <th className="text-left py-2 px-3 font-display">Rango</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                        {predictions.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2 px-3 font-sans text-[#0E1116]">
                              {p.modeloNombre} · <span className="text-[#007D73] font-bold">{p.targetY}</span>
                            </td>
                            <td className="py-2 px-3 text-[#4A5358] text-[11px]">
                              {Object.entries(p.inputs)
                                .map(([k, v]) => `${k}=${formatNumber(v, 1)}`)
                                .join(', ')}
                            </td>
                            <td className="py-2 px-3 text-right text-[#0E1116] font-bold">
                              {formatNumber(p.predictedY, 2)}
                            </td>
                            <td className="py-2 px-3 text-right text-[#4A5358]">
                              [{formatNumber(p.piLower, 1)}, {formatNumber(p.piUpper, 1)}]
                            </td>
                            <td className={`py-2 px-3 font-sans font-bold ${p.fueraDeRango ? 'text-[#8A5A00]' : 'text-[#007D73]'}`}>
                              {p.fueraDeRango ? 'Extrapolación' : 'En rango'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- MODO: MODELOS PREDICTIVOS ---
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
        <div>
          <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
            Módulo 1 · Modelación estadística (Regresión Lineal Simple y Múltiple)
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
            Entrenamiento, validación Train/Test y diagnóstico estadístico
          </h2>
        </div>
        {activeModel && (
          <button
            type="button"
            onClick={() => onNavigate('predicciones')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-display font-semibold bg-[#14E0CF] hover:bg-[#0ECBB9] text-[#0E1116] rounded-full cursor-pointer whitespace-nowrap"
          >
            Usar modelo para predecir
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Constructor del modelo */}
      <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-[#4A5358] mb-1">Nombre del modelo</label>
            <input
              type="text"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              className="w-full bg-[#F6F8F7] border border-[#DDE3E1] rounded-xl px-3 py-2 text-xs text-[#0E1116] outline-none focus:border-[#0E1116]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#4A5358] mb-1">Tipo de regresión</label>
            <select
              value={modelType}
              onChange={(e) => {
                const next = e.target.value as 'simple' | 'multiple';
                setModelType(next);
                if (next === 'simple' && selectedXs.length > 1) {
                  setSelectedXs(selectedXs.slice(0, 1));
                }
              }}
              className="w-full bg-white border border-[#DDE3E1] rounded-xl px-3 py-2 text-xs text-[#0E1116]"
            >
              <option value="simple">Regresión lineal simple (1 X)</option>
              <option value="multiple">Regresión lineal múltiple (k X)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#4A5358] mb-1">Variable dependiente (Y)</label>
            <select
              value={targetY}
              onChange={(e) => setTargetY(e.target.value)}
              className="w-full bg-white border border-[#DDE3E1] rounded-xl px-3 py-2 text-xs text-[#0E1116]"
            >
              {numericCols.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#4A5358] mb-1">Validación y partición</label>
            <select
              value={splitMode}
              onChange={(e) => setSplitMode(e.target.value as 'aleatorio' | 'cronologico')}
              className="w-full bg-white border border-[#DDE3E1] rounded-xl px-3 py-2 text-xs text-[#0E1116]"
            >
              <option value="cronologico">Cronológica (evita fuga temporal)</option>
              <option value="aleatorio">Aleatoria reproducible (semilla)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
          <div className="lg:col-span-2">
            <label className="block text-xs text-[#4A5358] mb-1.5">
              Variables independientes (X) · {modelType === 'simple' ? 'seleccione 1' : 'seleccione 1 o más'}
            </label>
            <div className="flex flex-wrap gap-2">
              {numericCols
                .filter((c) => c !== targetY)
                .map((c) => {
                  const active = selectedXs.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleX(c)}
                      className={`px-3 py-1.5 text-xs rounded-full border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#14E0CF] border-[#007D73] text-[#0E1116] font-bold'
                          : 'bg-[#F6F8F7] border-[#DDE3E1] text-[#4A5358] hover:text-[#0E1116]'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 items-end">
            <div>
              <label className="block text-xs text-[#4A5358] mb-1">% Train</label>
              <input
                type="number"
                min={50}
                max={95}
                value={trainPct}
                onChange={(e) => setTrainPct(Number(e.target.value))}
                className="w-full bg-[#F6F8F7] border border-[#DDE3E1] rounded-xl px-2.5 py-2 text-xs font-mono text-[#0E1116]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#4A5358] mb-1">Semilla</label>
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value))}
                className="w-full bg-[#F6F8F7] border border-[#DDE3E1] rounded-xl px-2.5 py-2 text-xs font-mono text-[#0E1116]"
              />
            </div>
            <label className="flex items-center gap-1.5 text-xs text-[#4A5358] pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeIntercept}
                onChange={(e) => setIncludeIntercept(e.target.checked)}
                className="accent-[#007D73]"
              />
              Intercepto
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-[#4A5358]">
            División: {trainPct} % entrenamiento / {100 - trainPct} % prueba
          </span>
          <button
            type="button"
            onClick={handleTrain}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-display font-semibold bg-[#14E0CF] hover:bg-[#0ECBB9] text-[#0E1116] rounded-full cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Entrenar y validar modelo OLS
          </button>
        </div>

        {trainError && (
          <div className="p-3.5 rounded-[16px] bg-[#FFF1C2] border border-[#8A5A00]/40 text-xs text-[#8A5A00]">
            {trainError}
          </div>
        )}
      </div>

      {/* Comparación de modelos entrenados */}
      {models.length > 0 && (
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDE3E1]">
            <h3 className="font-display text-sm font-semibold text-[#0E1116]">
              Comparación de modelos entrenados (seleccione uno para inspeccionar)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                <tr>
                  <th className="text-left py-2.5 px-3 font-display">Modelo</th>
                  <th className="text-left py-2.5 px-3 font-display">Ecuación Y ~ X</th>
                  <th className="text-right py-2.5 px-3 font-display">R² Train</th>
                  <th className="text-right py-2.5 px-3 font-display">R² Aj.</th>
                  <th className="text-right py-2.5 px-3 font-display">R² Test</th>
                  <th className="text-right py-2.5 px-3 font-display">RMSE Test</th>
                  <th className="text-right py-2.5 px-3 font-display">MAE Test</th>
                  <th className="text-right py-2.5 px-3 font-display">MAPE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                {models.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => onSelectModel(m.id)}
                    className={`cursor-pointer hover:bg-[#F6F8F7] ${
                      activeModel?.id === m.id ? 'bg-[#D9FBF6]/55' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-sans font-bold text-[#0E1116]">
                      {m.nombre}
                    </td>
                    <td className="py-2.5 px-3 text-[#4A5358] text-[11px]">
                      {m.targetY} ~ {m.predictorsX.join(' + ')}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#0E1116]">
                      {(m.r2Train * 100).toFixed(1)} %
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#4A5358]">
                      {(m.adjR2Train * 100).toFixed(1)} %
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#007D73] font-bold">
                      {(m.r2Test * 100).toFixed(1)} %
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#0E1116]">
                      {formatNumber(m.rmseTest, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#4A5358]">
                      {formatNumber(m.maeTest, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#4A5358]">
                      {m.mapeTest !== null ? `${m.mapeTest.toFixed(1)} %` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detalle del modelo activo */}
      {activeModel && (
        <div className="space-y-6">
          <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDE3E1] flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-sm font-semibold text-[#0E1116]">
                Coeficientes estimados, significancia y multicolinealidad (VIF)
              </h4>
              <span className="text-xs font-mono tabular-nums text-[#4A5358]">
                Train n={activeModel.nTrain} · Test n={activeModel.nTest} · MSE Test={formatNumber(activeModel.mseTest, 3)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                  <tr>
                    <th className="text-left py-2.5 px-4 font-display">Término</th>
                    <th className="text-right py-2.5 px-3 font-display">Coeficiente β</th>
                    <th className="text-right py-2.5 px-3 font-display">Error est.</th>
                    <th className="text-right py-2.5 px-3 font-display">Estadístico t</th>
                    <th className="text-right py-2.5 px-3 font-display">p-valor</th>
                    <th className="text-right py-2.5 px-3 font-display">IC 95 %</th>
                    <th className="text-right py-2.5 px-4 font-display">VIF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                  {activeModel.intercept && (
                    <tr>
                      <td className="py-2.5 px-4 font-sans text-[#4A5358]">Intercepto (β₀)</td>
                      <td className="py-2.5 px-3 text-right text-[#0E1116]">
                        {activeModel.intercept.estimate.toFixed(4)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5358]">
                        {activeModel.intercept.stdError.toFixed(4)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5358]">
                        {activeModel.intercept.tStat.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5358]">
                        {activeModel.intercept.pValue.toFixed(4)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5358]">
                        [{activeModel.intercept.ciLower.toFixed(2)}, {activeModel.intercept.ciUpper.toFixed(2)}]
                      </td>
                      <td className="py-2.5 px-4 text-right text-[#5E6A6F]">—</td>
                    </tr>
                  )}
                  {activeModel.coefficients.map((c) => (
                    <tr key={c.variable}>
                      <td className="py-2.5 px-4 font-sans text-[#0E1116] font-bold">{c.variable}</td>
                      <td className="py-2.5 px-3 text-right text-[#007D73] font-bold">
                        {c.estimate.toFixed(4)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5358]">{c.stdError.toFixed(4)}</td>
                      <td className="py-2.5 px-3 text-right text-[#0E1116]">{c.tStat.toFixed(2)}</td>
                      <td
                        className={`py-2.5 px-3 text-right font-bold ${
                          c.pValue < 0.05 ? 'text-[#007D73]' : 'text-[#8A5A00]'
                        }`}
                      >
                        {c.pValue < 0.0001 ? '< 0,0001' : c.pValue.toFixed(4)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5358]">
                        [{c.ciLower.toFixed(3)}, {c.ciUpper.toFixed(3)}]
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-bold ${
                          c.vif !== null && c.vif > 5 ? 'text-[#C8372D]' : 'text-[#4A5358]'
                        }`}
                      >
                        {c.vif !== null ? c.vif.toFixed(2) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Gráficos de diagnóstico */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <ScatterPlotChart
              title="Real vs Estimado (Conjunto de prueba)"
              subtitle="La línea verde punteada representa ajuste perfecto Y = Ŷ"
              points={activeModel.testPoints.map((p) => ({ x: p.actual, y: p.predicted }))}
              xLabel={`${activeModel.targetY} real`}
              yLabel={`${activeModel.targetY} estimado`}
              showTrendLine={false}
              showIdentityLine
              exportName="modelo_real_vs_estimado"
            />
            <ScatterPlotChart
              title="Diagnóstico de residuos vs Estimado"
              subtitle={`Heterocedasticidad |r| = ${Math.abs(activeModel.heteroscedasticityCorr).toFixed(2)}`}
              points={activeModel.trainPoints.map((p) => ({ x: p.predicted, y: p.residual }))}
              xLabel="Valor estimado Ŷ"
              yLabel="Residuo (Y - Ŷ)"
              showTrendLine={false}
              exportName="modelo_residuos"
            />
            <HistogramChart
              title="Distribución de errores (Residuos Test)"
              values={activeModel.testPoints.map((p) => p.residual)}
              bins={10}
              exportName="modelo_hist_errores"
            />
          </div>

          {/* Asistente de interpretación automática */}
          <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-3">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-[#0E1116]">
              <Sparkles className="w-4 h-4 text-[#007D73]" />
              Interpretación automática para el negocio
            </div>
            <p className="text-xs text-[#0E1116]">{activeModel.interpretacionNegocio.resumenEjecutivo}</p>
            <p className="text-xs text-[#007D73] font-bold">{activeModel.interpretacionNegocio.capacidadExplicativa}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs text-[#4A5358]">
              <div>
                <div className="font-display font-semibold text-[#0E1116] mb-1">Lectura de coeficientes</div>
                <ul className="space-y-1 list-disc list-inside">
                  {activeModel.interpretacionNegocio.variablesClave.map((v, i) => (
                    <li key={i}>{v}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-display font-semibold text-[#0E1116] mb-1">Confiabilidad y limitaciones</div>
                <p className="mb-1.5 text-[#007D73] font-bold">{activeModel.interpretacionNegocio.confiabilidad}</p>
                <ul className="space-y-1 list-disc list-inside">
                  {activeModel.interpretacionNegocio.limitaciones.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                  {activeModel.interpretacionNegocio.implicacionesNegocio.map((im, i) => (
                    <li key={`im-${i}`}>{im}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
