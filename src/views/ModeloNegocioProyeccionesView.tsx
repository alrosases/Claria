import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  Coins,
  Compass,
  CreditCard,
  GitBranch,
  Globe2,
  Percent,
  RotateCcw,
  ShieldCheck,
  Target,
  TrendingUp,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  ConsistencyTestResult,
  Granularity,
  MethodologyConfig,
  ScenarioId,
  ScenarioOutput,
  SectorConfig,
  ValidationReport,
} from '../types/proyecciones';
import {
  formatCOP,
  formatCOPM,
  formatNumber,
  formatPct,
  getEquivalentMonthlyRate,
} from '../engine/financialEngine';
import { MarketFunnelChart } from '../components/charts/ProyeccionesCharts';
import { FormulaDetail } from '../components/common/FormulaPopover';

interface ModeloNegocioProyeccionesViewProps {
  mode: 'modelo_negocio' | 'proyecciones';
  outputs: Record<ScenarioId, ScenarioOutput>;
  methodology: MethodologyConfig;
  sector: SectorConfig;
  validation: ValidationReport;
  consistencyTests: ConsistencyTestResult[];
  onInspectFormula: (d: FormulaDetail) => void;
  onRestoreOriginalModel: () => void;
  onNavigate: (view: string) => void;
}

export const ModeloNegocioProyeccionesView: React.FC<ModeloNegocioProyeccionesViewProps> = ({
  mode,
  outputs,
  methodology,
  sector,
  validation,
  consistencyTests,
  onInspectFormula,
  onRestoreOriginalModel,
  onNavigate,
}) => {
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>('base');
  const [granularity, setGranularity] = useState<Granularity>('anual');

  const out = outputs[selectedScenario];
  const monthlyRate = getEquivalentMonthlyRate(
    methodology.tasaDescuentoAnual,
    methodology.convencionMensual
  );

  // --- VISTA: MODELO DE NEGOCIO ---
  if (mode === 'modelo_negocio') {
    const a = out.assumptions;
    const ultimoAno = out.anual[out.anual.length - 1];

    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
          <div>
            <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
              Módulo 2 · Estructura matemática de dependencias ({sector.empresa} · {sector.sector})
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
              Modelo de negocio: mercado (TAM, SAM, SOM, Adopción) y economía unitaria
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-[#DDE3E1] rounded-full">
            {(['conservador', 'base', 'optimista'] as ScenarioId[]).map((sid) => (
              <button
                key={sid}
                type="button"
                onClick={() => setSelectedScenario(sid)}
                className={`px-3.5 py-1.5 text-xs font-display font-semibold rounded-full cursor-pointer transition-colors ${
                  selectedScenario === sid
                    ? 'bg-[#14E0CF] text-[#0E1116]'
                    : 'text-[#4A5358] hover:text-[#0E1116] hover:bg-[#F6F8F7]'
                }`}
              >
                {outputs[sid].nombre}
              </button>
            ))}
          </div>
        </div>

        {/* Sección 3: Diferenciación de mercado TAM, SAM, SOM, Adopción */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <MarketFunnelChart
            tam={out.tam}
            sam={out.sam}
            som={out.som}
            adopted={out.clientesActivosHorizonte}
            samPct={a.samPct}
            somPct={a.somPct}
            adopcionPct={a.tasaAdopcion}
          />

          <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-3">
            <div className="flex items-center gap-3 pb-2 border-b border-[#DDE3E1]">
              <div className="w-9 h-9 rounded-xl bg-[#F6F8F7] border border-[#DDE3E1] flex items-center justify-center shrink-0">
                <GitBranch className="w-4 h-4 text-[#0E1116]" />
              </div>
              <div>
                <h4 className="font-display text-sm font-semibold text-[#0E1116]">
                  Definiciones independientes y fórmulas de mercado
                </h4>
                <p className="text-xs text-[#4A5358]">
                  Separación estricta entre tamaño total, disponibilidad y adopción
                </p>
              </div>
            </div>
            <div className="divide-y divide-[#DDE3E1] text-xs">
              {[
                {
                  sigla: 'TAM',
                  nombre: 'Mercado total direccionable',
                  formula: `Universo base = ${formatNumber(out.tam)} comercios`,
                  def: 'Total de comercios elegibles en Colombia para soluciones de pago electrónico.',
                  icon: Globe2,
                  color: 'text-[#0E1116]',
                },
                {
                  sigla: 'SAM',
                  nombre: 'Mercado disponible para el producto',
                  formula: `SAM = TAM × ${formatPct(a.samPct, 1)} = ${formatNumber(out.sam)} comercios`,
                  def: 'Porción del TAM con conectividad y perfil operativo compatible con la solución.',
                  icon: Compass,
                  color: 'text-[#007D73]',
                },
                {
                  sigla: 'SOM',
                  nombre: 'Mercado que se espera capturar (techo objetivo)',
                  formula: `SOM = SAM × ${formatPct(a.somPct, 1)} = ${formatNumber(out.som)} comercios`,
                  def: 'Subconjunto alcanzable por cobertura comercial. No incluye aún la tasa de adopción.',
                  icon: Target,
                  color: 'text-[#007D73]',
                },
                {
                  sigla: 'Adopción',
                  nombre: 'Población objetivo que utiliza efectivamente la solución',
                  formula: `Activos(t) = SOM × ${formatPct(a.tasaAdopcion, 1)} × Rampa(t) = ${formatNumber(out.clientesActivosHorizonte)} comercios (Año ${methodology.horizonteAnos})`,
                  def: 'Se aplica exclusivamente sobre el SOM para evitar duplicar factores de penetración.',
                  icon: UserCheck,
                  color: 'text-[#8A5A00]',
                },
              ].map((m) => {
                const MIcon = m.icon;
                return (
                  <div key={m.sigla} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-bold text-[#0E1116]">
                        <MIcon className={`w-3.5 h-3.5 shrink-0 ${m.color}`} />
                        {m.sigla} · {m.nombre}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-[#007D73] text-right">
                        {m.formula}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4A5358] mt-0.5 pl-5">{m.def}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sección 4: Diferenciación de indicadores económicos */}
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DDE3E1] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#D9FBF6] border border-[#14E0CF]/60 flex items-center justify-center shrink-0">
                <Coins className="w-4 h-4 text-[#007D73]" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#0E1116]">
                  Cascada económica y monetización · Escenario {out.nombre} (Año {methodology.horizonteAnos} y Acumulado)
                </h3>
                <p className="text-xs text-[#4A5358] mt-0.5">
                  Separación estricta entre valor transaccionado (GMV), ingreso efectivo de {sector.empresa}, costos variables, margen de contribución sobre ingresos y flujo de caja.
                </p>
              </div>
            </div>
            <span className="text-xs text-[#007D73] font-bold font-mono tabular-nums">
              Take rate: {formatPct(a.tasaIngresoEfectivo, 2)} · Margen s/ ingreso: {formatPct(a.margenContribucionPct, 1)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                <tr>
                  <th className="text-left py-2.5 px-4 font-display">Concepto en cascada</th>
                  <th className="text-left py-2.5 px-3 font-display">Relación matemática auditable</th>
                  <th className="text-right py-2.5 px-4 font-display">Año {methodology.horizonteAnos}</th>
                  <th className="text-right py-2.5 px-4 font-display">Acumulado {methodology.horizonteAnos} años</th>
                  <th className="text-right py-2.5 px-3 font-display">Fórmula</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                {[
                  {
                    concepto: '1. Transacciones procesadas',
                    rel: 'Clientes activos × Frecuencia anual',
                    anoVal: formatNumber(ultimoAno.transaccionesProcesadas, 0),
                    totVal: formatNumber(
                      out.anual.reduce((s, y) => s + y.transaccionesProcesadas, 0),
                      0
                    ),
                    formula: 'Tx_proc = Clientes_activos × Frecuencia_anual',
                    nota: 'Volumen total antes del filtro de autorización.',
                    icon: Activity,
                    tone: 'text-[#8A5A00]',
                  },
                  {
                    concepto: '2. Transacciones aprobadas',
                    rel: `Tx procesadas × ${formatPct(a.tasaAprobacion, 1)} (aplicada 1 sola vez)`,
                    anoVal: formatNumber(ultimoAno.transaccionesAprobadas, 0),
                    totVal: formatNumber(out.transaccionesAprobadasTotal, 0),
                    formula: 'Tx_aprob = Tx_proc × (Tasa_aprobación / 100)',
                    nota: 'No se aplica una segunda tasa de aprobación.',
                    icon: CheckCircle2,
                    tone: 'text-[#007D73]',
                  },
                  {
                    concepto: '3. Valor total de las compras (GMV)',
                    rel: `Tx aprobadas × Ticket (${formatCOP(a.ticketPromedio)})`,
                    anoVal: formatCOPM(ultimoAno.valorTransaccionadoM, 0),
                    totVal: formatCOPM(out.valorTransaccionadoTotalM, 0),
                    formula: 'GMV = Tx_aprob × Ticket_promedio',
                    nota: 'Valor bruto procesado en los comercios; NO constituye ingreso propio.',
                    icon: CreditCard,
                    tone: 'text-[#0E1116]',
                  },
                  {
                    concepto: `4. Ingreso efectivo de ${sector.empresa}`,
                    rel: `GMV × Tasa monetización (${formatPct(a.tasaIngresoEfectivo, 2)})`,
                    anoVal: formatCOPM(ultimoAno.ingresosCredibancoM, 1),
                    totVal: formatCOPM(out.ingresosTotalesM, 1),
                    formula: 'Ingresos = GMV × (Tasa_ingreso_efectivo / 100)',
                    nota: `Ingreso unitario equivalente: ${formatCOP(out.ingresoPorTransaccionCOP)} por transacción aprobada.`,
                    icon: Coins,
                    tone: 'text-[#007D73]',
                  },
                  {
                    concepto: '5. (-) Costos variables de procesamiento',
                    rel: `Ingresos × (1 - ${formatPct(a.margenContribucionPct, 1)})`,
                    anoVal: formatCOPM(-ultimoAno.costosVariablesM, 1),
                    totVal: formatCOPM(-out.costosVariablesTotalM, 1),
                    formula: 'Costos_var = Ingresos × (1 - Margen_contribución_%)',
                    nota: 'Incluye costos de red, autorización y prevención de fraude asociados al ingreso.',
                    icon: Percent,
                    tone: 'text-[#C8372D]',
                  },
                  {
                    concepto: '6. (=) Margen de contribución',
                    rel: 'Ingresos efectivos - Costos variables',
                    anoVal: formatCOPM(ultimoAno.margenContribucionM, 1),
                    totVal: formatCOPM(out.margenContribucionTotalM, 1),
                    formula: 'Margen_contribución = Ingresos - Costos_variables',
                    nota: `Calculado sobre ingresos de ${sector.empresa}, nunca directamente sobre el GMV total.`,
                    icon: Wallet,
                    tone: 'text-[#007D73]',
                  },
                  {
                    concepto: '7. (-) Costos fijos operativos',
                    rel: 'Estructura tecnológica, soporte y operación',
                    anoVal: formatCOPM(-ultimoAno.costosFijosM, 1),
                    totVal: formatCOPM(-out.costosFijosTotalM, 1),
                    formula: 'Costos_fijos = Presupuesto anual fijo operativo',
                    nota: 'No incluye inversión inicial I₀ para evitar doble contabilización.',
                    icon: Building2,
                    tone: 'text-[#C8372D]',
                  },
                  {
                    concepto: '8. (=) Flujo de caja operativo (FCₜ)',
                    rel: 'Margen de contribución - Costos fijos',
                    anoVal: formatCOPM(ultimoAno.flujoCajaOperativoM, 1),
                    totVal: formatCOPM(out.beneficioNetoOperativoTotalM, 1),
                    formula: 'FCₜ = Margen_contribuciónₜ - Costos_fijosₜ - Impuestosₜ',
                    nota: 'Base para ROI acumulado, VPN (12 %) y recuperación mensual (Payback).',
                    icon: TrendingUp,
                    tone: 'text-[#007D73]',
                  },
                ].map((row) => {
                  const RIcon = row.icon;
                  return (
                    <tr key={row.concepto} className="hover:bg-[#F6F8F7]">
                      <td className="py-2.5 px-4 font-sans font-bold text-[#0E1116]">
                        <span className="inline-flex items-center gap-2">
                          <RIcon className={`w-3.5 h-3.5 shrink-0 ${row.tone}`} />
                          {row.concepto}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-sans text-[#4A5358]">{row.rel}</td>
                      <td className="py-2.5 px-4 text-right text-[#0E1116]">{row.anoVal}</td>
                      <td className="py-2.5 px-4 text-right text-[#007D73] font-bold">
                        {row.totVal}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onInspectFormula({
                              titulo: row.concepto,
                              formula: row.formula,
                              variables: [
                                { nombre: `Año ${methodology.horizonteAnos}`, valor: row.anoVal },
                                { nombre: `Acumulado ${methodology.horizonteAnos} años`, valor: row.totVal },
                              ],
                              resultado: row.totVal,
                              unidad: 'Según indicador',
                              periodo: `Horizonte ${methodology.horizonteAnos} años`,
                              nota: row.nota,
                            })
                          }
                          className="text-[#4A5358] hover:text-[#0E1116] p-1.5 rounded-full hover:bg-[#D9FBF6] cursor-pointer"
                          title="Ver fórmula"
                        >
                          <Calculator className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // --- VISTA: PROYECCIONES FINANCIERAS Y VALIDACIÓN ---
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
        <div>
          <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
            Módulo 3 · Validación metodológica, pruebas de consistencia y flujos de caja
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
            Proyecciones financieras y «Validación del modelo original»
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRestoreOriginalModel}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-display font-semibold bg-white border-2 border-[#0E1116] text-[#0E1116] hover:bg-[#F6F8F7] rounded-full cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar Base original
          </button>
          <button
            type="button"
            onClick={() => onNavigate('configuracion')}
            className="px-4 py-2 text-xs font-display font-semibold bg-[#14E0CF] hover:bg-[#0ECBB9] text-[#0E1116] rounded-full cursor-pointer"
          >
            Configurar metodología
          </button>
        </div>
      </div>

      {/* Advertencias de consistencia en datos de entrada (Claria Crema) */}
      {out.advertencias.length > 0 && (
        <div className="p-4 rounded-[20px] bg-[#FFF1C2] border border-[#8A5A00]/40 text-xs text-[#8A5A00] space-y-1">
          <div className="font-display font-semibold text-[#0E1116] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#8A5A00]" />
            Advertencia en supuestos del escenario {out.nombre}
          </div>
          {out.advertencias.map((w, i) => (
            <div key={i}>• {w}</div>
          ))}
        </div>
      )}

      {/* MÓDULO DE VALIDACIÓN CONTRA EL BUSINESS CASE ORIGINAL */}
      <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDE3E1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            {validation.esModeloOriginalValido ? (
              <ShieldCheck className="w-5 h-5 text-[#007D73] shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-[#8A5A00] shrink-0 mt-0.5" />
            )}
            <div>
              <h3 className="font-display text-base font-semibold text-[#0E1116]">
                Validación del modelo original (Escenario Base vs Documento de referencia)
              </h3>
              <p className="text-xs text-[#4A5358] mt-0.5">{validation.resumenDiagnostico}</p>
            </div>
          </div>
          <span
            className={`text-xs font-display font-semibold whitespace-nowrap ${
              validation.esModeloOriginalValido ? 'text-[#007D73]' : 'text-[#8A5A00]'
            }`}
          >
            {validation.esModeloOriginalValido ? 'Validado al 100 %' : 'Con desviaciones explicadas'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
              <tr>
                <th className="text-left py-2.5 px-4 font-display">Control de validación</th>
                <th className="text-right py-2.5 px-4 font-display">Resultado del documento</th>
                <th className="text-right py-2.5 px-4 font-display">Calculado por aplicación</th>
                <th className="text-right py-2.5 px-4 font-display">Diferencia absoluta</th>
                <th className="text-right py-2.5 px-4 font-display">Diferencia %</th>
                <th className="text-left py-2.5 px-4 font-display">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
              {validation.comparaciones.map((c) => (
                <tr key={c.indicador}>
                  <td className="py-3 px-4 font-sans text-[#0E1116] font-bold">
                    {c.indicador}
                    <div className="text-[11px] text-[#5E6A6F] font-normal">
                      {c.documentoReferencia}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right text-[#0E1116]">
                    {c.valorDocumento} {c.unidad}
                  </td>
                  <td className="py-3 px-4 text-right text-[#007D73] font-bold">
                    {c.valorCalculado === -1 ? 'No recupera' : `${c.valorCalculado} ${c.unidad}`}
                  </td>
                  <td className="py-3 px-4 text-right text-[#4A5358]">
                    {c.valorCalculado === -1
                      ? 'N/A'
                      : `${c.diferenciaAbsoluta >= 0 ? '+' : ''}${c.diferenciaAbsoluta} ${c.unidad}`}
                  </td>
                  <td className="py-3 px-4 text-right text-[#4A5358]">
                    {c.diferenciaPorcentual !== null && c.valorCalculado !== -1
                      ? `${c.diferenciaPorcentual >= 0 ? '+' : ''}${c.diferenciaPorcentual} %`
                      : 'N/A'}
                  </td>
                  <td className="py-3 px-4 font-sans font-bold">
                    {c.coincide ? (
                      <span className="text-[#007D73]">Coincide</span>
                    ) : (
                      <span className="text-[#8A5A00]">Difiere</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(validation.variablesModificadas.length > 0 ||
          validation.diferenciasMetodologicas.length > 0) && (
          <div className="p-4 bg-[#F6F8F7] border-t border-[#DDE3E1] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-display font-semibold text-[#0E1116] mb-1.5">
                Variables responsables de la diferencia
              </div>
              {validation.variablesModificadas.length === 0 ? (
                <p className="text-[#4A5358]">Ningún supuesto del escenario Base difiere del original.</p>
              ) : (
                <ul className="space-y-1 text-[#4A5358]">
                  {validation.variablesModificadas.map((v) => (
                    <li key={v.variable}>
                      <strong className="text-[#0E1116]">{v.variable}</strong>: Ref. {v.valorReferencia} → Actual{' '}
                      <span className="text-[#007D73] font-bold">{v.valorActual}</span> ({v.impacto})
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <div className="font-display font-semibold text-[#0E1116] mb-1.5">
                Posibles diferencias metodológicas
              </div>
              {validation.diferenciasMetodologicas.length === 0 ? (
                <p className="text-[#4A5358]">
                  Criterios alineados: 4 años, ROI sin descontar, VPN al 12 % anual y Payback mensual interpolado.
                </p>
              ) : (
                <ul className="space-y-1 text-[#8A5A00]">
                  {validation.diferenciasMetodologicas.map((d, idx) => (
                    <li key={idx}>• {d}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Proyecciones por escenario y granularidad */}
      <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDE3E1] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0E1116]">
              Tabla de flujos proyectados · Escenario {out.nombre}
            </h3>
            <p className="text-xs text-[#4A5358] mt-0.5">
              VPN anual ({methodology.tasaDescuentoAnual} %): {formatCOPM(out.vpnM, 2)} · VPN mensual equivalente (
              {(monthlyRate * 100).toFixed(4)} %/mes): {formatCOPM(out.vpnMensualM, 2)} · Payback:{' '}
              {out.paybackTexto}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#F6F8F7] border border-[#DDE3E1] rounded-full">
              {(['conservador', 'base', 'optimista'] as ScenarioId[]).map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => setSelectedScenario(sid)}
                  className={`px-3 py-1 text-xs font-display font-semibold rounded-full cursor-pointer ${
                    selectedScenario === sid
                      ? 'bg-[#14E0CF] text-[#0E1116]'
                      : 'text-[#4A5358] hover:text-[#0E1116]'
                  }`}
                >
                  {outputs[sid].nombre}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F6F8F7] border border-[#DDE3E1] rounded-full">
              {(['anual', 'trimestral', 'mensual'] as Granularity[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`px-3 py-1 text-xs font-display font-semibold rounded-full capitalize cursor-pointer ${
                    granularity === g
                      ? 'bg-[#1A1F24] text-white'
                      : 'text-[#4A5358] hover:text-[#0E1116]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px]">
          {granularity === 'anual' && (
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                <tr>
                  <th className="text-left py-2.5 px-3 font-display">Periodo</th>
                  <th className="text-right py-2.5 px-3 font-display">Comercios</th>
                  <th className="text-right py-2.5 px-3 font-display">GMV (M)</th>
                  <th className="text-right py-2.5 px-3 font-display">Ingresos (M)</th>
                  <th className="text-right py-2.5 px-3 font-display">C. Var (M)</th>
                  <th className="text-right py-2.5 px-3 font-display">Margen (M)</th>
                  <th className="text-right py-2.5 px-3 font-display">C. Fijos (M)</th>
                  <th className="text-right py-2.5 px-3 font-display">FC Operativo</th>
                  <th className="text-right py-2.5 px-3 font-display">FC Descontado</th>
                  <th className="text-right py-2.5 px-3 font-display">Acumulado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                <tr>
                  <td className="py-2.5 px-3 font-sans text-[#4A5358]">Año 0 (I₀)</td>
                  <td className="py-2.5 px-3 text-right text-[#5E6A6F]">—</td>
                  <td className="py-2.5 px-3 text-right text-[#5E6A6F]">—</td>
                  <td className="py-2.5 px-3 text-right text-[#5E6A6F]">—</td>
                  <td className="py-2.5 px-3 text-right text-[#5E6A6F]">—</td>
                  <td className="py-2.5 px-3 text-right text-[#5E6A6F]">—</td>
                  <td className="py-2.5 px-3 text-right text-[#5E6A6F]">—</td>
                  <td className="py-2.5 px-3 text-right text-[#C8372D] font-bold">
                    {formatCOPM(-out.inversionTotalInicialM, 1)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#C8372D] font-bold">
                    {formatCOPM(-out.inversionTotalInicialM, 1)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#C8372D] font-bold">
                    {formatCOPM(-out.inversionTotalInicialM, 1)}
                  </td>
                </tr>
                {out.anual.map((y) => (
                  <tr key={y.ano} className="hover:bg-[#F6F8F7]">
                    <td className="py-2.5 px-3 font-sans font-bold text-[#0E1116]">
                      Año {y.ano}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#0E1116]">
                      {formatNumber(y.clientesActivos, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#4A5358]">
                      {formatCOPM(y.valorTransaccionadoM, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#0E1116]">
                      {formatCOPM(y.ingresosCredibancoM, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#4A5358]">
                      {formatCOPM(y.costosVariablesM, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#007D73] font-bold">
                      {formatCOPM(y.margenContribucionM, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#4A5358]">
                      {formatCOPM(y.costosFijosM, 1)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold ${
                        y.flujoCajaOperativoM >= 0 ? 'text-[#007D73]' : 'text-[#C8372D]'
                      }`}
                    >
                      {formatCOPM(y.flujoCajaOperativoM, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#4A5358]">
                      {formatCOPM(y.flujoCajaDescontadoM, 1)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold ${
                        y.flujoAcumuladoM >= 0 ? 'text-[#007D73]' : 'text-[#C8372D]'
                      }`}
                    >
                      {formatCOPM(y.flujoAcumuladoM, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {granularity === 'trimestral' && (
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                <tr>
                  <th className="text-left py-2.5 px-4 font-display">Trimestre</th>
                  <th className="text-right py-2.5 px-4 font-display">Ingresos (M)</th>
                  <th className="text-right py-2.5 px-4 font-display">Margen (M)</th>
                  <th className="text-right py-2.5 px-4 font-display">Flujo operativo (M)</th>
                  <th className="text-right py-2.5 px-4 font-display">Flujo acumulado (M)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                {out.anual.flatMap((y) =>
                  [1, 2, 3, 4].map((q) => {
                    const mEndIdx = (y.ano - 1) * 12 + q * 3 - 1;
                    const acumQ = out.mensual[mEndIdx]?.flujoAcumuladoM ?? y.flujoAcumuladoM;
                    return (
                      <tr key={`${y.ano}-Q${q}`} className="hover:bg-[#F6F8F7]">
                        <td className="py-2 px-4 font-sans text-[#0E1116] font-bold">
                          Año {y.ano} · T{q}
                        </td>
                        <td className="py-2 px-4 text-right text-[#0E1116]">
                          {formatCOPM(y.ingresosCredibancoM / 4, 2)}
                        </td>
                        <td className="py-2 px-4 text-right text-[#007D73] font-bold">
                          {formatCOPM(y.margenContribucionM / 4, 2)}
                        </td>
                        <td className="py-2 px-4 text-right text-[#0E1116]">
                          {formatCOPM(y.flujoCajaOperativoM / 4, 2)}
                        </td>
                        <td
                          className={`py-2 px-4 text-right font-bold ${
                            acumQ >= 0 ? 'text-[#007D73]' : 'text-[#C8372D]'
                          }`}
                        >
                          {formatCOPM(acumQ, 2)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {granularity === 'mensual' && (
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                <tr>
                  <th className="text-left py-2.5 px-4 font-display">Mes</th>
                  <th className="text-left py-2.5 px-3 font-display">Año</th>
                  <th className="text-right py-2.5 px-4 font-display">Flujo mensual uniforme</th>
                  <th className="text-right py-2.5 px-4 font-display">Flujo descontado mensual</th>
                  <th className="text-right py-2.5 px-4 font-display">Flujo acumulado (desde -I₀)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                {out.mensual.map((m) => {
                  const isPaybackMonth = m.mes === out.paybackMesDiscreto;
                  return (
                    <tr
                      key={m.mes}
                      className={
                        isPaybackMonth
                          ? 'bg-[#D9FBF6] font-bold'
                          : 'hover:bg-[#F6F8F7]'
                      }
                    >
                      <td className="py-2 px-4 font-sans text-[#0E1116]">
                        Mes {m.mes}
                        {isPaybackMonth && (
                          <span className="ml-2 text-[#007D73] font-bold text-[11px]">(Payback)</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-[#4A5358]">Año {m.ano}</td>
                      <td className="py-2 px-4 text-right text-[#0E1116]">
                        {formatCOPM(m.flujoMensualM, 2)}
                      </td>
                      <td className="py-2 px-4 text-right text-[#4A5358]">
                        {formatCOPM(m.flujoDescontadoM, 2)}
                      </td>
                      <td
                        className={`py-2 px-4 text-right ${
                          m.flujoAcumuladoM >= 0 ? 'text-[#007D73]' : 'text-[#C8372D]'
                        }`}
                      >
                        {formatCOPM(m.flujoAcumuladoM, 2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Pruebas automáticas de consistencia */}
      <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDE3E1] flex items-center justify-between">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#0E1116]">
              Pruebas automáticas de consistencia financiera
            </h3>
            <p className="text-xs text-[#4A5358]">
              Verificación continua de reproducibilidad, no doble contabilización, descuento VPN y recuperación mensual
            </p>
          </div>
          <span className="text-xs font-bold font-mono tabular-nums text-[#007D73]">
            {consistencyTests.filter((t) => t.estado === 'aprobado').length}/{consistencyTests.length} aprobadas
          </span>
        </div>
        <div className="divide-y divide-[#DDE3E1] text-xs">
          {consistencyTests.map((t) => (
            <div key={t.id} className="px-6 py-3 flex items-start justify-between gap-4">
              <div className="flex items-start gap-2.5">
                {t.estado === 'aprobado' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#007D73] shrink-0 mt-0.5" />
                ) : t.estado === 'advertencia' ? (
                  <AlertTriangle className="w-4 h-4 text-[#8A5A00] shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-[#C8372D] shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold text-[#0E1116]">{t.nombre}</div>
                  <div className="text-[#4A5358] mt-0.5">{t.detalle}</div>
                </div>
              </div>
              <span className="text-[11px] text-[#5E6A6F] whitespace-nowrap">{t.categoria}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
