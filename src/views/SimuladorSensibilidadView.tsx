import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  Building2,
  CheckCircle2,
  Coins,
  Compass,
  CreditCard,
  Globe2,
  History,
  Landmark,
  Percent,
  Repeat,
  RotateCcw,
  Sliders,
  Target,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  AssumptionChangeEvent,
  MethodologyConfig,
  SavedScenarioSnapshot,
  ScenarioAssumptions,
  ScenarioId,
  ScenarioOutput,
} from '../types/proyecciones';
import { REFERENCE_SCENARIOS } from '../data/credibancoDefaults';
import {
  calculateScenario,
  computeTornadoSensitivity,
  formatCOP,
  formatCOPM,
  formatNumber,
  formatPct,
} from '../engine/financialEngine';
import { AssumptionControl } from '../components/common/AssumptionControl';
import { TornadoChart } from '../components/charts/ProyeccionesCharts';

interface SimuladorSensibilidadViewProps {
  mode: 'simulador' | 'sensibilidad';
  scenarios: Record<ScenarioId, ScenarioAssumptions>;
  outputs: Record<ScenarioId, ScenarioOutput>;
  methodology: MethodologyConfig;
  changeHistory: AssumptionChangeEvent[];
  savedSnapshots: SavedScenarioSnapshot[];
  onUpdateAssumption: (
    scenarioId: ScenarioId,
    field: keyof ScenarioAssumptions,
    value: number
  ) => void;
  onRestoreScenario: (scenarioId: ScenarioId) => void;
  onSaveSnapshot: (nombre: string) => void;
  onLoadSnapshot: (snap: SavedScenarioSnapshot) => void;
}

export const SimuladorSensibilidadView: React.FC<SimuladorSensibilidadViewProps> = ({
  mode,
  scenarios,
  outputs,
  methodology,
  changeHistory,
  savedSnapshots,
  onUpdateAssumption,
  onRestoreScenario,
  onSaveSnapshot,
  onLoadSnapshot,
}) => {
  const [activeScenario, setActiveScenario] = useState<ScenarioId>('base');
  const [snapshotName, setSnapshotName] = useState('');
  const [variationPct, setVariationPct] = useState(15);
  const [matrixMetric, setMatrixMetric] = useState<'vpn' | 'roi'>('vpn');
  const [matrixScenario, setMatrixScenario] = useState<ScenarioId>('base');

  const currentAssump = scenarios[activeScenario];
  const refAssump = REFERENCE_SCENARIOS[activeScenario];
  const currentOut = outputs[activeScenario];
  const refOut = useMemo(
    () => calculateScenario(refAssump, methodology),
    [refAssump, methodology]
  );
  const baseOut = outputs.base;

  const sensAssump = scenarios[matrixScenario];
  const tornadoItems = useMemo(
    () => computeTornadoSensitivity(sensAssump, methodology, variationPct),
    [sensAssump, methodology, variationPct]
  );

  const whatIfQuestions = useMemo(() => {
    const b = scenarios.base;
    const bOut = outputs.base;
    const q1 = calculateScenario(
      { ...b, margenContribucionPct: Math.max(1, b.margenContribucionPct * 0.9) },
      methodology
    );
    const q2 = calculateScenario(
      { ...b, tasaAdopcion: Math.min(100, b.tasaAdopcion + 2) },
      methodology
    );
    const q3 = calculateScenario(
      { ...b, inversionInicial: b.inversionInicial * 1.2 },
      methodology
    );
    const topDriver = tornadoItems[0];

    return [
      {
        pregunta: '¿Qué pasa si el margen de contribución disminuye un 10 % relativo?',
        impacto: `VPN pasa de ${formatCOPM(bOut.vpnM, 1)} a ${formatCOPM(q1.vpnM, 1)} (Δ ${formatCOPM(q1.vpnM - bOut.vpnM, 1)}) · ROI: ${formatPct(q1.roiPct, 1)}.`,
      },
      {
        pregunta: '¿Qué pasa si la tasa de adopción aumenta 2 puntos porcentuales?',
        impacto: `Ingresos suben a ${formatCOPM(q2.ingresosTotalesM, 1)} · ROI sube a ${formatPct(q2.roiPct, 1)} · Payback: ${q2.paybackTexto}.`,
      },
      {
        pregunta: '¿Qué pasa si la inversión inicial (I₀) crece un 20 %?',
        impacto: `VPN cae a ${formatCOPM(q3.vpnM, 1)} · ROI cae a ${formatPct(q3.roiPct, 1)} · Payback: ${q3.paybackTexto}.`,
      },
      {
        pregunta: '¿Qué variable crítica tiene mayor impacto sobre el VPN?',
        impacto: topDriver
          ? `${topDriver.etiqueta} genera una oscilación total de ${formatCOPM(topDriver.swingVpn, 1)} ante ±${variationPct} % de variación.`
          : 'Sin datos suficientes.',
      },
    ];
  }, [scenarios.base, outputs.base, methodology, tornadoItems, variationPct]);

  const adopLevels = useMemo(() => {
    const baseA = sensAssump.tasaAdopcion;
    return [-4, -2, 0, 2, 4].map((d) =>
      Math.max(2, Math.min(100, Number((baseA + d).toFixed(1))))
    );
  }, [sensAssump.tasaAdopcion]);

  const ticketLevels = useMemo(() => {
    const baseT = sensAssump.ticketPromedio;
    return [0.8, 0.9, 1.0, 1.1, 1.2].map((f) => Math.round(baseT * f));
  }, [sensAssump.ticketPromedio]);

  if (mode === 'sensibilidad') {
    const sensBaseOut = outputs[matrixScenario];

    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
          <div>
            <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
              Módulo 3 · Análisis de sensibilidad univariado y bivariado
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
              Identificación de variables críticas, gráfico tornado y matriz de decisión
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-white border border-[#DDE3E1] rounded-full">
              {(['conservador', 'base', 'optimista'] as ScenarioId[]).map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => setMatrixScenario(sid)}
                  className={`px-3.5 py-1.5 text-xs font-display font-semibold rounded-full cursor-pointer transition-colors ${
                    matrixScenario === sid
                      ? 'bg-[#14E0CF] text-[#0E1116]'
                      : 'text-[#4A5358] hover:text-[#0E1116] hover:bg-[#F6F8F7]'
                  }`}
                >
                  {outputs[sid].nombre}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs text-[#4A5358] bg-white border border-[#DDE3E1] rounded-full px-4 py-1.5">
              <span>Choque tornado:</span>
              <select
                value={variationPct}
                onChange={(e) => setVariationPct(Number(e.target.value))}
                className="bg-transparent text-[#0E1116] font-mono font-bold outline-none cursor-pointer"
              >
                <option value={5} className="bg-white text-[#0E1116]">±5 %</option>
                <option value={10} className="bg-white text-[#0E1116]">±10 %</option>
                <option value={15} className="bg-white text-[#0E1116]">±15 %</option>
                <option value={20} className="bg-white text-[#0E1116]">±20 %</option>
                <option value={30} className="bg-white text-[#0E1116]">±30 %</option>
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2">
            <TornadoChart
              title={`Gráfico Tornado sobre VPN · Escenario ${sensBaseOut.nombre} (±${variationPct} %)`}
              subtitle="Ordenado de mayor a menor impacto en el Valor Presente Neto"
              baseValue={sensBaseOut.vpnM}
              items={tornadoItems.map((d) => ({
                label: d.etiqueta,
                low: d.vpnLow,
                high: d.vpnHigh,
              }))}
              exportName="tornado_vpn"
            />
          </div>

          <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-3">
            <div className="flex items-center gap-2.5 pb-2 border-b border-[#DDE3E1]">
              <div className="w-9 h-9 rounded-xl bg-[#D9FBF6] border border-[#14E0CF]/60 flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4 text-[#007D73]" />
              </div>
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                Respuestas ejecutivas (What-If)
              </h3>
            </div>
            <div className="divide-y divide-[#DDE3E1] text-xs">
              {whatIfQuestions.map((q) => (
                <div key={q.pregunta} className="py-2.5">
                  <div className="font-bold text-[#007D73]">{q.pregunta}</div>
                  <div className="text-[#0E1116] mt-1 font-mono tabular-nums text-[11px]">
                    {q.impacto}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDE3E1]">
            <h3 className="font-display text-sm font-semibold text-[#0E1116]">
              Sensibilidad individual sobre VPN, ROI y Payback (±{variationPct} %)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                <tr>
                  <th className="text-left py-2.5 px-4 font-display">Variable crítica</th>
                  <th className="text-right py-2.5 px-3 font-display">VPN (-{variationPct} %)</th>
                  <th className="text-right py-2.5 px-3 font-display">VPN (+{variationPct} %)</th>
                  <th className="text-right py-2.5 px-3 font-display">Amplitud VPN</th>
                  <th className="text-right py-2.5 px-3 font-display">ROI (- / +)</th>
                  <th className="text-right py-2.5 px-4 font-display">Payback (- / +)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                {tornadoItems.map((d) => (
                  <tr key={d.key} className="hover:bg-[#F6F8F7]">
                    <td className="py-2.5 px-4 font-sans font-bold text-[#0E1116]">{d.etiqueta}</td>
                    <td className={`py-2.5 px-3 text-right font-semibold ${d.vpnLow >= 0 ? 'text-[#007D73]' : 'text-[#C8372D]'}`}>
                      {formatCOPM(d.vpnLow, 1)}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-semibold ${d.vpnHigh >= 0 ? 'text-[#007D73]' : 'text-[#C8372D]'}`}>
                      {formatCOPM(d.vpnHigh, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#0E1116] font-bold">
                      {formatCOPM(d.swingVpn, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#4A5358]">
                      {formatPct(d.roiLow, 1)} / {formatPct(d.roiHigh, 1)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[#4A5358]">
                      {d.paybackLow ? `M${d.paybackLow}` : '>60m'} /{' '}
                      {d.paybackHigh ? `M${d.paybackHigh}` : '>60m'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                Sensibilidad de dos variables: Tasa de adopción (%) vs Ticket promedio (COP)
              </h3>
              <p className="text-xs text-[#4A5358]">
                Combinaciones con viabilidad económica positiva en Aqua (#D9FBF6) y deficitaria en Crema (#FFF1C2)
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F6F8F7] border border-[#DDE3E1] rounded-full">
              {(['vpn', 'roi'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMatrixMetric(m)}
                  className={`px-3 py-1 text-xs font-display rounded-full uppercase cursor-pointer ${
                    matrixMetric === m ? 'bg-[#14E0CF] text-[#0E1116] font-bold' : 'text-[#4A5358] hover:text-[#0E1116]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <table className="w-full text-xs font-mono tabular-nums border-collapse">
            <thead>
              <tr className="bg-[#F6F8F7] text-[#4A5358]">
                <th className="p-2.5 text-left border border-[#DDE3E1]">Adopción \ Ticket</th>
                {ticketLevels.map((tk) => (
                  <th key={tk} className="p-2.5 text-right border border-[#DDE3E1]">
                    {formatCOP(tk)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {adopLevels.map((adop) => (
                <tr key={adop}>
                  <td className="p-2.5 text-left bg-[#F6F8F7] text-[#0E1116] font-bold border border-[#DDE3E1]">
                    {formatPct(adop, 1)}
                  </td>
                  {ticketLevels.map((tk) => {
                    const out = calculateScenario(
                      { ...sensAssump, tasaAdopcion: adop, ticketPromedio: tk },
                      methodology
                    );
                    const val = matrixMetric === 'vpn' ? out.vpnM : out.roiPct;
                    const isCenter =
                      Math.abs(adop - sensAssump.tasaAdopcion) < 0.05 &&
                      tk === sensAssump.ticketPromedio;
                    const positive = val >= 0;
                    return (
                      <td
                        key={`${adop}-${tk}`}
                        className={`p-2.5 text-right border border-[#DDE3E1] font-semibold ${
                          positive
                            ? 'bg-[#D9FBF6] text-[#007D73]'
                            : 'bg-[#FFF1C2] text-[#8A5A00]'
                        } ${isCenter ? 'outline outline-2 outline-[#0E1116] font-bold' : ''}`}
                      >
                        {matrixMetric === 'vpn' ? formatCOPM(val, 1) : formatPct(val, 1)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // --- MODO: SIMULADOR DE ESCENARIOS ---
  return (
    <div className="space-y-7">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
        <div>
          <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
            Módulo 3 · Simulador dinámico en tiempo real
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
            Control interactivo de supuestos por escenario
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#DDE3E1] rounded-full">
            {(['conservador', 'base', 'optimista'] as ScenarioId[]).map((sid) => {
              const activeColors: Record<ScenarioId, string> = {
                conservador: 'bg-[#FFC21A] text-[#0E1116]',
                base: 'bg-[#1A1F24] text-white',
                optimista: 'bg-[#14E0CF] text-[#0E1116]',
              };
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => setActiveScenario(sid)}
                  className={`px-4 py-1.5 text-xs font-display font-semibold rounded-full cursor-pointer transition-colors ${
                    activeScenario === sid
                      ? activeColors[sid]
                      : 'text-[#4A5358] hover:text-[#0E1116] hover:bg-[#F6F8F7]'
                  }`}
                >
                  {outputs[sid].nombre}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onRestoreScenario(activeScenario)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-display font-semibold bg-white border-2 border-[#0E1116] text-[#0E1116] hover:bg-[#F6F8F7] rounded-full cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar {currentOut.nombre}
          </button>
        </div>
      </div>

      {/* Tira de impacto inmediato */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          {
            label: 'GMV transaccionado',
            val: formatCOPM(currentOut.valorTransaccionadoTotalM, 0),
            diffOrig: currentOut.valorTransaccionadoTotalM - refOut.valorTransaccionadoTotalM,
            diffBase: currentOut.valorTransaccionadoTotalM - baseOut.valorTransaccionadoTotalM,
            fmt: (v: number) => formatCOPM(v, 0),
            accent: 'bg-[#1A1F24]',
          },
          {
            label: 'Ingresos Credibanco',
            val: formatCOPM(currentOut.ingresosTotalesM, 1),
            diffOrig: currentOut.ingresosTotalesM - refOut.ingresosTotalesM,
            diffBase: currentOut.ingresosTotalesM - baseOut.ingresosTotalesM,
            fmt: (v: number) => formatCOPM(v, 1),
            accent: 'bg-[#14E0CF]',
          },
          {
            label: 'Margen contribución',
            val: formatCOPM(currentOut.margenContribucionTotalM, 1),
            diffOrig: currentOut.margenContribucionTotalM - refOut.margenContribucionTotalM,
            diffBase: currentOut.margenContribucionTotalM - baseOut.margenContribucionTotalM,
            fmt: (v: number) => formatCOPM(v, 1),
            accent: 'bg-[#007D73]',
          },
          {
            label: 'Flujo operativo (4a)',
            val: formatCOPM(currentOut.beneficioNetoOperativoTotalM, 1),
            diffOrig: currentOut.beneficioNetoOperativoTotalM - refOut.beneficioNetoOperativoTotalM,
            diffBase: currentOut.beneficioNetoOperativoTotalM - baseOut.beneficioNetoOperativoTotalM,
            fmt: (v: number) => formatCOPM(v, 1),
            accent: 'bg-[#FFC21A]',
          },
          {
            label: 'ROI acumulado',
            val: formatPct(currentOut.roiPct, 1),
            diffOrig: currentOut.roiPct - refOut.roiPct,
            diffBase: currentOut.roiPct - baseOut.roiPct,
            fmt: (v: number) => `${v >= 0 ? '+' : ''}${formatNumber(v, 1)} pp`,
            accent: currentOut.roiPct >= 0 ? 'bg-[#14E0CF]' : 'bg-[#C8372D]',
          },
          {
            label: `VPN (${methodology.tasaDescuentoAnual} %)`,
            val: formatCOPM(currentOut.vpnM, 1),
            diffOrig: currentOut.vpnM - refOut.vpnM,
            diffBase: currentOut.vpnM - baseOut.vpnM,
            fmt: (v: number) => formatCOPM(v, 1),
            accent: currentOut.vpnM >= 0 ? 'bg-[#14E0CF]' : 'bg-[#C8372D]',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="relative overflow-hidden bg-white border border-[#DDE3E1] rounded-[20px] p-3.5"
          >
            <div className={`absolute inset-x-0 top-0 h-1 ${kpi.accent}`} />
            <div className="text-[11px] font-bold text-[#4A5358] pt-0.5">{kpi.label}</div>
            <div className="font-display text-lg font-bold font-mono tabular-nums text-[#0E1116] mt-1">
              {kpi.val}
            </div>
            <div className="text-[10px] font-mono tabular-nums mt-1 text-[#007D73] font-bold">
              vs Orig: {Math.abs(kpi.diffOrig) < 0.01 ? '0' : kpi.fmt(kpi.diffOrig)}
            </div>
            {activeScenario !== 'base' && (
              <div className="text-[10px] font-mono tabular-nums text-[#5E6A6F]">
                vs Base: {kpi.fmt(kpi.diffBase)}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Barra Payback y Guardado */}
      <div className="px-5 py-3.5 bg-white border border-[#DDE3E1] rounded-[20px] flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2.5 text-[#0E1116]">
          <Sliders className="w-4 h-4 text-[#007D73]" />
          <span>
            Escenario activo: <strong>{currentOut.nombre}</strong> · Payback:{' '}
            <strong className="font-mono text-[#007D73]">{currentOut.paybackTexto}</strong> ·
            Comercios activos Año {methodology.horizonteAnos}:{' '}
            <strong className="font-mono">{formatNumber(currentOut.clientesActivosHorizonte)}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Nombre para guardar versión..."
            value={snapshotName}
            onChange={(e) => setSnapshotName(e.target.value)}
            className="bg-[#F6F8F7] border border-[#DDE3E1] focus:border-[#0E1116] rounded-full px-4 py-1.5 text-xs text-[#0E1116] outline-none"
          />
          <button
            type="button"
            onClick={() => {
              onSaveSnapshot(
                snapshotName.trim() || `Escenario ${new Date().toLocaleTimeString('es-CO')}`
              );
              setSnapshotName('');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14E0CF] hover:bg-[#0ECBB9] text-xs font-display font-semibold text-[#0E1116] rounded-full cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5" />
            Guardar
          </button>
        </div>
      </div>

      {/* SECCIÓN 1: VARIABLES CRÍTICAS DE DECISIÓN */}
      <section className="rounded-[24px] bg-white border border-[#DDE3E1] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#DDE3E1]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D9FBF6] border border-[#14E0CF]/60 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4 text-[#007D73]" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                1. Variables críticas del modelo ({currentOut.nombre})
              </h3>
              <p className="text-xs text-[#4A5358]">
                Palancas principales de volumen, monetización y adopción con impacto directo en ROI y Payback
              </p>
            </div>
          </div>
          <span className="text-xs font-display font-semibold text-[#007D73]">Alto impacto</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <AssumptionControl
            label="Ticket promedio (S5)"
            value={currentAssump.ticketPromedio}
            referenceValue={refAssump.ticketPromedio}
            min={30000}
            max={400000}
            step={5000}
            unit="COP"
            originTag="Supuesto"
            sourceNote="Por tx aprobada"
            icon={CreditCard}
            tone="critica"
            highlight
            onChange={(v) => onUpdateAssumption(activeScenario, 'ticketPromedio', v)}
            onReset={() =>
              onUpdateAssumption(activeScenario, 'ticketPromedio', refAssump.ticketPromedio)
            }
          />
          <AssumptionControl
            label="Margen de contribución"
            value={currentAssump.margenContribucionPct}
            referenceValue={refAssump.margenContribucionPct}
            min={20}
            max={95}
            step={1}
            decimals={1}
            unit="%"
            originTag="Supuesto"
            sourceNote="Sobre ingreso Credibanco"
            icon={Percent}
            tone="critica"
            highlight
            onChange={(v) => onUpdateAssumption(activeScenario, 'margenContribucionPct', v)}
            onReset={() =>
              onUpdateAssumption(
                activeScenario,
                'margenContribucionPct',
                refAssump.margenContribucionPct
              )
            }
          />
          <AssumptionControl
            label="Tasa de adopción (S4)"
            value={currentAssump.tasaAdopcion}
            referenceValue={refAssump.tasaAdopcion}
            min={2}
            max={60}
            step={0.5}
            decimals={1}
            unit="% SOM"
            originTag="Supuesto"
            sourceNote="Sobre SOM objetivo"
            icon={UserCheck}
            tone="critica"
            highlight
            onChange={(v) => onUpdateAssumption(activeScenario, 'tasaAdopcion', v)}
            onReset={() =>
              onUpdateAssumption(activeScenario, 'tasaAdopcion', refAssump.tasaAdopcion)
            }
          />
        </div>
      </section>

      {/* SECCIÓN 2: MERCADO Y EMBUDO (TAM · SAM · SOM) */}
      <section className="rounded-[24px] bg-white border border-[#DDE3E1] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#DDE3E1]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F6F8F7] border border-[#DDE3E1] flex items-center justify-center shrink-0">
              <Globe2 className="w-4 h-4 text-[#0E1116]" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                2. Variables de mercado y embudo (TAM → SAM → SOM)
              </h3>
              <p className="text-xs text-[#4A5358]">
                Dimensionamiento del universo de comercios sin duplicar la tasa de adopción
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold tabular-nums text-[#0E1116]">
            SOM actual: {formatNumber(currentOut.som)} comercios
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <AssumptionControl
            label="TAM (Mercado total)"
            value={currentAssump.tam}
            referenceValue={refAssump.tam}
            min={100000}
            max={3000000}
            step={50000}
            unit="com."
            originTag="Supuesto"
            sourceNote="Universo total Colombia"
            icon={Globe2}
            tone="mercado"
            onChange={(v) => onUpdateAssumption(activeScenario, 'tam', v)}
            onReset={() => onUpdateAssumption(activeScenario, 'tam', refAssump.tam)}
          />
          <AssumptionControl
            label="SAM (% del TAM)"
            value={currentAssump.samPct}
            referenceValue={refAssump.samPct}
            min={5}
            max={100}
            step={1}
            unit="%"
            originTag="Supuesto"
            sourceNote="Mercado disponible"
            icon={Compass}
            tone="mercado"
            onChange={(v) => onUpdateAssumption(activeScenario, 'samPct', v)}
            onReset={() => onUpdateAssumption(activeScenario, 'samPct', refAssump.samPct)}
          />
          <AssumptionControl
            label="SOM (% del SAM)"
            value={currentAssump.somPct}
            referenceValue={refAssump.somPct}
            min={5}
            max={100}
            step={1}
            unit="%"
            originTag="Supuesto"
            sourceNote="Mercado capturable"
            icon={Target}
            tone="mercado"
            onChange={(v) => onUpdateAssumption(activeScenario, 'somPct', v)}
            onReset={() => onUpdateAssumption(activeScenario, 'somPct', refAssump.somPct)}
          />
        </div>
      </section>

      {/* SECCIÓN 3 Y 4: OPERACIÓN Y ESTRUCTURA FINANCIERA */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="rounded-[24px] bg-white border border-[#DDE3E1] p-5 space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-[#DDE3E1]">
            <div className="w-9 h-9 rounded-xl bg-[#FFF1C2] border border-[#FFC21A] flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-[#8A5A00]" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                3. Operación y transaccionalidad
              </h3>
              <p className="text-xs text-[#4A5358]">
                Frecuencia de uso y eficiencia de autorización en red
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <AssumptionControl
              label="Frecuencia transaccional anual"
              value={currentAssump.frecuenciaAnual}
              referenceValue={refAssump.frecuenciaAnual}
              min={60}
              max={600}
              step={10}
              unit="tx/año"
              originTag="Supuesto"
              sourceNote="Por comercio activo"
              icon={Repeat}
              tone="operativa"
              onChange={(v) => onUpdateAssumption(activeScenario, 'frecuenciaAnual', v)}
              onReset={() =>
                onUpdateAssumption(activeScenario, 'frecuenciaAnual', refAssump.frecuenciaAnual)
              }
            />
            <AssumptionControl
              label="Tasa de aprobación (S6)"
              value={currentAssump.tasaAprobacion}
              referenceValue={refAssump.tasaAprobacion}
              min={75}
              max={99.5}
              step={0.5}
              decimals={1}
              unit="%"
              originTag="Supuesto"
              sourceNote="Switch transaccional"
              icon={CheckCircle2}
              tone="operativa"
              onChange={(v) => onUpdateAssumption(activeScenario, 'tasaAprobacion', v)}
              onReset={() =>
                onUpdateAssumption(activeScenario, 'tasaAprobacion', refAssump.tasaAprobacion)
              }
            />
          </div>
        </section>

        <section className="rounded-[24px] bg-white border border-[#DDE3E1] p-5 space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-[#DDE3E1]">
            <div className="w-9 h-9 rounded-xl bg-[#D9FBF6] border border-[#007D73]/30 flex items-center justify-center shrink-0">
              <Landmark className="w-4 h-4 text-[#007D73]" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                4. Monetización, costos e inversión
              </h3>
              <p className="text-xs text-[#4A5358]">
                Take rate efectivo, OPEX fijo y desembolso inicial I₀
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <AssumptionControl
              label="Ingreso efectivo"
              value={currentAssump.tasaIngresoEfectivo}
              referenceValue={refAssump.tasaIngresoEfectivo}
              min={0.1}
              max={1.5}
              step={0.02}
              decimals={2}
              unit="% GMV"
              originTag="Supuesto"
              icon={Coins}
              tone="financiera"
              onChange={(v) => onUpdateAssumption(activeScenario, 'tasaIngresoEfectivo', v)}
              onReset={() =>
                onUpdateAssumption(
                  activeScenario,
                  'tasaIngresoEfectivo',
                  refAssump.tasaIngresoEfectivo
                )
              }
            />
            <AssumptionControl
              label="Costos fijos"
              value={currentAssump.costosFijosAnuales}
              referenceValue={refAssump.costosFijosAnuales}
              min={200}
              max={3000}
              step={25}
              unit="M/año"
              originTag="Supuesto"
              icon={Building2}
              tone="financiera"
              onChange={(v) => onUpdateAssumption(activeScenario, 'costosFijosAnuales', v)}
              onReset={() =>
                onUpdateAssumption(
                  activeScenario,
                  'costosFijosAnuales',
                  refAssump.costosFijosAnuales
                )
              }
            />
            <AssumptionControl
              label="Inversión inicial I₀"
              value={currentAssump.inversionInicial}
              referenceValue={refAssump.inversionInicial}
              min={200}
              max={8000}
              step={50}
              unit="M COP"
              originTag="Supuesto"
              icon={Landmark}
              tone="financiera"
              onChange={(v) => onUpdateAssumption(activeScenario, 'inversionInicial', v)}
              onReset={() =>
                onUpdateAssumption(activeScenario, 'inversionInicial', refAssump.inversionInicial)
              }
            />
          </div>
        </section>
      </div>

      {/* Versiones guardadas + Historial de cambios */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[#0E1116] mb-2">
            <Bookmark className="w-4 h-4 text-[#007D73]" />
            Escenarios guardados ({savedSnapshots.length})
          </div>
          {savedSnapshots.length === 0 ? (
            <p className="text-xs text-[#5E6A6F]">
              Guarde configuraciones de escenarios para compararlas o restaurarlas durante la sesión ejecutiva.
            </p>
          ) : (
            <div className="divide-y divide-[#DDE3E1] text-xs">
              {savedSnapshots.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-[#0E1116]">{s.nombre}</div>
                    <div className="text-[11px] font-mono tabular-nums text-[#4A5358]">
                      Base · Ing: {formatCOPM(s.resumenBase.ingresosM, 0)} · ROI:{' '}
                      {formatPct(s.resumenBase.roiPct, 1)} · {s.resumenBase.paybackTexto}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLoadSnapshot(s)}
                    className="px-3.5 py-1.5 bg-[#14E0CF] hover:bg-[#0ECBB9] text-[#0E1116] rounded-full text-[11px] font-display font-semibold cursor-pointer"
                  >
                    Cargar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[#0E1116] mb-2">
            <History className="w-4 h-4 text-[#007D73]" />
            Historial de cambios en supuestos ({changeHistory.length})
          </div>
          {changeHistory.length === 0 ? (
            <p className="text-xs text-[#5E6A6F]">
              Los ajustes realizados en los controles aparecerán aquí con su marca de tiempo y variación.
            </p>
          ) : (
            <div className="divide-y divide-[#DDE3E1] text-xs max-h-52 overflow-y-auto">
              {changeHistory.slice(0, 15).map((ev) => (
                <div key={ev.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#0E1116] capitalize">{ev.escenario}</span> ·{' '}
                    <span className="text-[#007D73] font-bold">{ev.variable}</span>
                  </div>
                  <div className="font-mono tabular-nums text-[#4A5358]">
                    {formatNumber(ev.valorAnterior, 2)} →{' '}
                    <span className="text-[#0E1116] font-bold">{formatNumber(ev.valorNuevo, 2)}</span>{' '}
                    {ev.unidad}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
