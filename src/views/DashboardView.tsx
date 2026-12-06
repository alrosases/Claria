import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Database,
  Globe2,
  Landmark,
  Percent,
  ShieldCheck,
  Store,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  BaselineIndicator,
  DatasetState,
  MethodologyConfig,
  ScenarioId,
  ScenarioOutput,
  SectorConfig,
  ValidationReport,
} from '../types/proyecciones';
import { formatCOP, formatCOPM, formatNumber, formatPct } from '../engine/financialEngine';
import {
  GroupedBarChart,
  MarketFunnelChart,
  MultiSeriesLineChart,
} from '../components/charts/ProyeccionesCharts';
import { FormulaDetail } from '../components/common/FormulaPopover';
import { ClariaRingMark, ClariaWordmark } from '../components/common/ClariaBrandMark';

interface DashboardViewProps {
  outputs: Record<ScenarioId, ScenarioOutput>;
  methodology: MethodologyConfig;
  sector: SectorConfig;
  validation: ValidationReport;
  dataset: DatasetState;
  baseline: BaselineIndicator[];
  onNavigate: (viewId: string) => void;
  onInspectFormula: (detail: FormulaDetail) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  outputs,
  methodology,
  sector,
  validation,
  dataset,
  baseline,
  onNavigate,
  onInspectFormula,
}) => {
  const cons = outputs.conservador;
  const base = outputs.base;
  const opt = outputs.optimista;

  const monthlyLabels = base.mensual.map((m) => `M${m.mes}`);
  const realIndicatorsCount = baseline.filter((b) => b.estado === 'real').length;

  const openBaseFormula = (tipo: 'roi' | 'vpn' | 'payback' | 'ingresos') => {
    if (tipo === 'roi') {
      onInspectFormula({
        titulo: `ROI acumulado (${methodology.horizonteAnos} años) · Escenario Base`,
        formula: 'ROI = [(Beneficios netos acumulados - Inversión inicial I₀) / I₀] × 100',
        variables: [
          {
            nombre: `Flujos operativos acumulados (Años 1–${methodology.horizonteAnos})`,
            valor: formatCOPM(base.beneficioNetoOperativoTotalM, 2),
          },
          { nombre: 'Inversión inicial total (I₀)', valor: formatCOPM(base.inversionTotalInicialM, 2) },
          { nombre: 'Beneficio neto después de inversión', valor: formatCOPM(base.flujoNetoFinalM, 2) },
        ],
        resultado: formatPct(base.roiPct, 2),
        unidad: '%',
        periodo: `${methodology.horizonteAnos} años`,
        nota: methodology.roiDescontado
          ? 'Calculado con flujos descontados según configuración actual.'
          : 'Calculado sin descontar flujos operativos, conforme a la metodología de referencia.',
      });
    } else if (tipo === 'vpn') {
      onInspectFormula({
        titulo: `Valor Presente Neto (VPN) · Escenario Base`,
        formula: `VPN = -I₀ + Σ [FCₜ / (1 + ${(methodology.tasaDescuentoAnual / 100).toFixed(2)})ᵗ]`,
        variables: [
          { nombre: 'Inversión inicial (-I₀)', valor: formatCOPM(-base.inversionTotalInicialM, 2) },
          { nombre: 'Tasa de descuento anual', valor: `${methodology.tasaDescuentoAnual} %` },
          ...base.anual.map((y) => ({
            nombre: `VP Año ${y.ano} (FC = ${formatCOPM(y.flujoCajaOperativoM, 1)})`,
            valor: formatCOPM(y.flujoCajaDescontadoM, 2),
          })),
        ],
        resultado: formatCOPM(base.vpnM, 2),
        unidad: 'Millones COP',
        periodo: `${methodology.horizonteAnos} años`,
      });
    } else if (tipo === 'payback') {
      onInspectFormula({
        titulo: 'Periodo de recuperación (Payback mensual)',
        formula: 'Mes exacto = (m - 1) + |Acumulado_{m-1}| / (FC_año / 12)',
        variables: [
          { nombre: 'Inversión inicial a recuperar', valor: formatCOPM(base.inversionTotalInicialM, 2) },
          {
            nombre: 'Acumulado al cierre del Año 4 (Mes 48)',
            valor: formatCOPM(base.mensual[47]?.flujoAcumuladoM ?? 0, 2),
          },
          {
            nombre: 'Primer mes con flujo acumulado ≥ 0',
            valor: base.paybackMesDiscreto ? `Mes ${base.paybackMesDiscreto}` : 'No recupera en 60m',
          },
        ],
        resultado: base.paybackTexto,
        unidad: 'Meses',
        periodo: 'Flujo mensual uniforme dentro de cada año',
      });
    } else {
      onInspectFormula({
        titulo: `Ingresos efectivos de ${sector.empresa} · Escenario Base`,
        formula: 'Ingresos = Transacciones aprobadas × Ticket promedio × Tasa de ingreso efectivo',
        variables: [
          {
            nombre: `Transacciones aprobadas (${methodology.horizonteAnos} años)`,
            valor: formatNumber(base.transaccionesAprobadasTotal, 0),
          },
          { nombre: 'Ticket promedio', valor: formatCOP(base.assumptions.ticketPromedio) },
          { nombre: 'Valor transaccionado (GMV)', valor: formatCOPM(base.valorTransaccionadoTotalM, 1) },
          { nombre: 'Tasa de ingreso efectivo', valor: `${base.assumptions.tasaIngresoEfectivo} %` },
        ],
        resultado: formatCOPM(base.ingresosTotalesM, 2),
        unidad: 'Millones COP',
        periodo: `${methodology.horizonteAnos} años`,
      });
    }
  };

  const matrixRows: {
    nombre: string;
    categoria: 'Mercado' | 'Comercial' | 'Financiero';
    tipo: string;
    icon: React.ComponentType<{ className?: string }>;
    c: string;
    b: string;
    o: string;
    delta: string;
    pos: boolean;
  }[] = [
    {
      nombre: 'Tasa de adopción (sobre SOM)',
      categoria: 'Mercado',
      tipo: 'Supuesto S4',
      icon: UserCheck,
      c: formatPct(cons.assumptions.tasaAdopcion, 1),
      b: formatPct(base.assumptions.tasaAdopcion, 1),
      o: formatPct(opt.assumptions.tasaAdopcion, 1),
      delta: `+${formatNumber(opt.assumptions.tasaAdopcion - base.assumptions.tasaAdopcion, 1)} pp`,
      pos: true,
    },
    {
      nombre: 'Comercios activos (Año final)',
      categoria: 'Mercado',
      tipo: 'Proyectado',
      icon: Store,
      c: formatNumber(cons.clientesActivosHorizonte, 0),
      b: formatNumber(base.clientesActivosHorizonte, 0),
      o: formatNumber(opt.clientesActivosHorizonte, 0),
      delta: `+${formatNumber(opt.clientesActivosHorizonte - base.clientesActivosHorizonte, 0)}`,
      pos: true,
    },
    {
      nombre: 'Participación TAM / Cobertura SAM',
      categoria: 'Mercado',
      tipo: 'Proyectado',
      icon: Globe2,
      c: `${formatPct(cons.participacionFinalPct, 2)} / ${formatPct(cons.coberturaFinalPct, 2)}`,
      b: `${formatPct(base.participacionFinalPct, 2)} / ${formatPct(base.coberturaFinalPct, 2)}`,
      o: `${formatPct(opt.participacionFinalPct, 2)} / ${formatPct(opt.coberturaFinalPct, 2)}`,
      delta: `+${formatNumber(opt.participacionFinalPct - base.participacionFinalPct, 2)} pp`,
      pos: true,
    },
    {
      nombre: 'Ticket promedio transaccional',
      categoria: 'Comercial',
      tipo: 'Supuesto S5',
      icon: CreditCard,
      c: formatCOP(cons.assumptions.ticketPromedio),
      b: formatCOP(base.assumptions.ticketPromedio),
      o: formatCOP(opt.assumptions.ticketPromedio),
      delta: `+${formatNumber(opt.assumptions.ticketPromedio - base.assumptions.ticketPromedio)} COP`,
      pos: opt.assumptions.ticketPromedio >= base.assumptions.ticketPromedio,
    },
    {
      nombre: `Valor transaccionado GMV (${methodology.horizonteAnos}a)`,
      categoria: 'Comercial',
      tipo: 'Proyectado',
      icon: Activity,
      c: formatCOPM(cons.valorTransaccionadoTotalM, 0),
      b: formatCOPM(base.valorTransaccionadoTotalM, 0),
      o: formatCOPM(opt.valorTransaccionadoTotalM, 0),
      delta: formatCOPM(opt.valorTransaccionadoTotalM - base.valorTransaccionadoTotalM, 0),
      pos: true,
    },
    {
      nombre: 'Margen de contribución (% ingresos)',
      categoria: 'Financiero',
      tipo: 'Supuesto',
      icon: Percent,
      c: formatPct(cons.assumptions.margenContribucionPct, 1),
      b: formatPct(base.assumptions.margenContribucionPct, 1),
      o: formatPct(opt.assumptions.margenContribucionPct, 1),
      delta: `+${formatNumber(opt.assumptions.margenContribucionPct - base.assumptions.margenContribucionPct, 1)} pp`,
      pos: true,
    },
    {
      nombre: `Ingresos efectivos ${sector.empresa} (${methodology.horizonteAnos}a)`,
      categoria: 'Financiero',
      tipo: 'Proyectado',
      icon: Coins,
      c: formatCOPM(cons.ingresosTotalesM, 1),
      b: formatCOPM(base.ingresosTotalesM, 1),
      o: formatCOPM(opt.ingresosTotalesM, 1),
      delta: formatCOPM(opt.ingresosTotalesM - base.ingresosTotalesM, 1),
      pos: true,
    },
    {
      nombre: `Margen de contribución total ($)`,
      categoria: 'Financiero',
      tipo: 'Proyectado',
      icon: Wallet,
      c: formatCOPM(cons.margenContribucionTotalM, 1),
      b: formatCOPM(base.margenContribucionTotalM, 1),
      o: formatCOPM(opt.margenContribucionTotalM, 1),
      delta: formatCOPM(opt.margenContribucionTotalM - base.margenContribucionTotalM, 1),
      pos: true,
    },
    {
      nombre: `Flujo operativo acumulado (${methodology.horizonteAnos}a)`,
      categoria: 'Financiero',
      tipo: 'Proyectado',
      icon: TrendingUp,
      c: formatCOPM(cons.beneficioNetoOperativoTotalM, 1),
      b: formatCOPM(base.beneficioNetoOperativoTotalM, 1),
      o: formatCOPM(opt.beneficioNetoOperativoTotalM, 1),
      delta: formatCOPM(opt.beneficioNetoOperativoTotalM - base.beneficioNetoOperativoTotalM, 1),
      pos: true,
    },
    {
      nombre: `ROI acumulado (${methodology.horizonteAnos}a)`,
      categoria: 'Financiero',
      tipo: 'Proyectado',
      icon: TrendingUp,
      c: formatPct(cons.roiPct, 2),
      b: formatPct(base.roiPct, 2),
      o: formatPct(opt.roiPct, 2),
      delta: `+${formatNumber(opt.roiPct - base.roiPct, 1)} pp`,
      pos: opt.roiPct >= base.roiPct,
    },
    {
      nombre: `VPN (${methodology.tasaDescuentoAnual} % anual)`,
      categoria: 'Financiero',
      tipo: 'Proyectado',
      icon: Landmark,
      c: formatCOPM(cons.vpnM, 1),
      b: formatCOPM(base.vpnM, 1),
      o: formatCOPM(opt.vpnM, 1),
      delta: formatCOPM(opt.vpnM - base.vpnM, 1),
      pos: opt.vpnM >= base.vpnM,
    },
    {
      nombre: 'Payback (Recuperación mensual)',
      categoria: 'Financiero',
      tipo: 'Proyectado',
      icon: Clock,
      c: cons.paybackTexto,
      b: base.paybackTexto,
      o: opt.paybackTexto,
      delta:
        opt.paybackMesDiscreto && base.paybackMesDiscreto
          ? `${opt.paybackMesDiscreto - base.paybackMesDiscreto} meses`
          : 'Más rápido',
      pos: true,
    },
  ];

  const getCategoryAccent = (cat: 'Mercado' | 'Comercial' | 'Financiero') => {
    if (cat === 'Mercado') return 'text-[#0E1116]';
    if (cat === 'Comercial') return 'text-[#8A5A00]';
    return 'text-[#007D73]';
  };

  return (
    <div className="space-y-7">
      {/* Hero Bento Claria */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 rounded-[28px] bg-white border border-[#DDE3E1] p-6 lg:p-7 flex flex-col justify-between gap-5">
          <div>
            <div className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
              {sector.empresa} · {sector.pais} · {sector.sector}
            </div>
            <h2 className="font-display text-2xl lg:text-[28px] font-semibold text-[#0E1116] mt-2 leading-[1.15]">
              ¿Cómo se comportaría el negocio y cuál sería su rentabilidad bajo los tres escenarios?
            </h2>
            <p className="text-sm text-[#4A5358] mt-2.5">
              Horizonte {methodology.horizonteAnos} años · Tasa de descuento {methodology.tasaDescuentoAnual} % anual ·{' '}
              {dataset.isSimulation ? 'Base demostrativa (Simulación)' : `Base activa: ${dataset.name}`} ·{' '}
              {realIndicatorsCount}/{baseline.length} indicadores históricos calculados
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('simulador')}
              className="inline-flex items-center gap-2 px-6 py-3 text-xs font-display font-semibold text-[#0E1116] bg-[#14E0CF] hover:bg-[#0ECBB9] rounded-full transition-colors whitespace-nowrap cursor-pointer"
            >
              Simular supuestos
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('proyecciones')}
              className="inline-flex items-center gap-2 px-6 py-3 text-xs font-display font-semibold text-[#0E1116] bg-white hover:bg-[#F6F8F7] border-2 border-[#0E1116] rounded-full transition-colors whitespace-nowrap cursor-pointer"
            >
              Validación original
            </button>
          </div>
        </div>

        <div className="xl:col-span-4 rounded-[28px] bg-[#1A1F24] text-white p-6 flex flex-col justify-between gap-4 relative overflow-hidden">
          <div
            className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full opacity-25"
            style={{ background: 'radial-gradient(circle, #14E0CF 0%, transparent 70%)' }}
          />
          <div className="flex items-center justify-between gap-3 relative">
            <ClariaWordmark sizeClass="text-2xl" onDark />
            <ClariaRingMark size={44} onDark />
          </div>
          <div className="relative">
            <p className="font-display text-lg font-semibold leading-snug text-white">
              Pagar por su cuenta y con certeza.
            </p>
            <p className="text-xs text-[#D9FBF6] mt-1.5">
              Evaluación financiera integral, embudo de mercado y sensibilidad en tiempo real con respaldo de Credibanco.
            </p>
          </div>
        </div>
      </div>

      {/* 4 KPIs Principales con jerarquía Claria */}
      <section aria-label="Indicadores financieros clave">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* KPI 1: Ingresos */}
          <div className="relative overflow-hidden bg-white border border-[#DDE3E1] rounded-[24px] p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D9FBF6] border border-[#14E0CF]/60 flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4 text-[#007D73]" />
                </div>
                <div>
                  <div className="font-display text-xs font-semibold text-[#0E1116]">
                    Ingresos {sector.empresa}
                  </div>
                  <div className="text-[11px] font-bold text-[#007D73]">
                    Escenario Base · {methodology.horizonteAnos} años
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openBaseFormula('ingresos')}
                title="Consultar fórmula"
                className="text-[#4A5358] hover:text-[#0E1116] p-1.5 rounded-full hover:bg-[#F6F8F7] cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-4">
              <span className="font-display text-3xl font-bold font-mono tabular-nums text-[#0E1116] claria-highlight">
                {formatCOPM(base.ingresosTotalesM, 1)}
              </span>
            </div>
            <div className="mt-4 pt-3 border-t border-[#DDE3E1] flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-[#C8372D] font-semibold">Cons: {formatCOPM(cons.ingresosTotalesM, 0)}</span>
              <span className="text-[#007D73] font-semibold">Opt: {formatCOPM(opt.ingresosTotalesM, 0)}</span>
            </div>
          </div>

          {/* KPI 2: ROI */}
          <div className="relative overflow-hidden bg-white border border-[#DDE3E1] rounded-[24px] p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                    base.roiPct >= 0
                      ? 'bg-[#D9FBF6] border-[#14E0CF]/60'
                      : 'bg-[#FFF1C2] border-[#FFC21A]'
                  }`}
                >
                  <TrendingUp
                    className={`w-4 h-4 ${base.roiPct >= 0 ? 'text-[#007D73]' : 'text-[#8A5A00]'}`}
                  />
                </div>
                <div>
                  <div className="font-display text-xs font-semibold text-[#0E1116]">
                    ROI acumulado
                  </div>
                  <div className="text-[11px] text-[#4A5358]">
                    {methodology.roiDescontado ? 'Flujos descontados' : 'Sin descontar · Ref -5 %'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openBaseFormula('roi')}
                title="Consultar fórmula"
                className="text-[#4A5358] hover:text-[#0E1116] p-1.5 rounded-full hover:bg-[#F6F8F7] cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-4">
              <span
                className={`font-display text-3xl font-bold font-mono tabular-nums ${
                  base.roiPct >= 0 ? 'text-[#007D73] claria-highlight' : 'text-[#C8372D] claria-highlight-yellow'
                }`}
              >
                {formatPct(base.roiPct, 1)}
              </span>
            </div>
            <div className="mt-4 pt-3 border-t border-[#DDE3E1] flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-[#C8372D] font-semibold">Cons: {formatPct(cons.roiPct, 1)}</span>
              <span className="text-[#007D73] font-semibold">Opt: {formatPct(opt.roiPct, 1)}</span>
            </div>
          </div>

          {/* KPI 3: VPN */}
          <div className="relative overflow-hidden bg-white border border-[#DDE3E1] rounded-[24px] p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FFF1C2] border border-[#FFC21A] flex items-center justify-center shrink-0">
                  <Landmark className="w-4 h-4 text-[#8A5A00]" />
                </div>
                <div>
                  <div className="font-display text-xs font-semibold text-[#0E1116]">
                    VPN ({methodology.tasaDescuentoAnual} % anual)
                  </div>
                  <div className="text-[11px] text-[#4A5358]">Valor presente de flujos</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openBaseFormula('vpn')}
                title="Consultar fórmula"
                className="text-[#4A5358] hover:text-[#0E1116] p-1.5 rounded-full hover:bg-[#F6F8F7] cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-4">
              <span
                className={`font-display text-3xl font-bold font-mono tabular-nums ${
                  base.vpnM >= 0 ? 'text-[#0E1116] claria-highlight' : 'text-[#C8372D] claria-highlight-yellow'
                }`}
              >
                {formatCOPM(base.vpnM, 1)}
              </span>
            </div>
            <div className="mt-4 pt-3 border-t border-[#DDE3E1] flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-[#C8372D] font-semibold">Cons: {formatCOPM(cons.vpnM, 0)}</span>
              <span className="text-[#007D73] font-semibold">Opt: {formatCOPM(opt.vpnM, 0)}</span>
            </div>
          </div>

          {/* KPI 4: Payback */}
          <div className="relative overflow-hidden bg-white border border-[#DDE3E1] rounded-[24px] p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F6F8F7] border border-[#DDE3E1] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-[#0E1116]" />
                </div>
                <div>
                  <div className="font-display text-xs font-semibold text-[#0E1116]">
                    Payback (Recuperación)
                  </div>
                  <div className="text-[11px] text-[#4A5358]">Mensual uniforme · Ref Mes 51</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openBaseFormula('payback')}
                title="Consultar fórmula"
                className="text-[#4A5358] hover:text-[#0E1116] p-1.5 rounded-full hover:bg-[#F6F8F7] cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-4">
              <span className="font-display text-3xl font-bold font-mono tabular-nums text-[#0E1116] claria-highlight-yellow">
                {base.paybackMesDiscreto ? `Mes ${base.paybackMesDiscreto}` : 'No recupera'}
              </span>
            </div>
            <div className="mt-4 pt-3 border-t border-[#DDE3E1] flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-[#4A5358]">
                Exacto: {base.paybackMesExacto ? `${base.paybackMesExacto.toFixed(1)} m` : '> 60 m'}
              </span>
              <span className="text-[#007D73] font-semibold">
                Opt: {opt.paybackMesDiscreto ? `Mes ${opt.paybackMesDiscreto}` : '> 60 m'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Validación del modelo original (Estados Claria: Aqua o Crema) */}
      <div
        className={`flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4 rounded-[20px] border ${
          validation.esModeloOriginalValido
            ? 'bg-[#D9FBF6]/55 border-[#007D73]/30'
            : 'bg-[#FFF1C2] border-[#8A5A00]/35'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
              validation.esModeloOriginalValido
                ? 'bg-[#14E0CF] border-[#007D73]/30'
                : 'bg-[#FFC21A] border-[#8A5A00]/30'
            }`}
          >
            {validation.esModeloOriginalValido ? (
              <ShieldCheck className="w-4 h-4 text-[#0E1116]" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#0E1116]" />
            )}
          </div>
          <div>
            <div className="font-display text-sm font-semibold text-[#0E1116]">
              Validación del modelo original:{' '}
              <span className={validation.esModeloOriginalValido ? 'text-[#007D73]' : 'text-[#8A5A00]'}>
                {validation.esModeloOriginalValido
                  ? 'Controles verificados contra documento base'
                  : 'Desviación detectada frente al modelo original'}
              </span>
            </div>
            <p className="text-xs text-[#4A5358] mt-0.5">{validation.resumenDiagnostico}</p>
          </div>
        </div>
        <div className="flex items-center gap-5 text-xs font-mono tabular-nums shrink-0">
          <div>
            <span className="text-[#4A5358]">ROI Ref -5 % → </span>
            <span className={validation.comparaciones[0]?.coincide ? 'text-[#007D73] font-bold' : 'text-[#8A5A00] font-bold'}>
              {formatPct(base.roiPct, 1)}
            </span>
          </div>
          <div>
            <span className="text-[#4A5358]">Payback Ref M51 → </span>
            <span className={validation.comparaciones[1]?.coincide ? 'text-[#007D73] font-bold' : 'text-[#8A5A00] font-bold'}>
              {base.paybackMesDiscreto ? `Mes ${base.paybackMesDiscreto}` : 'N/R'}
            </span>
          </div>
        </div>
      </div>

      {/* Matriz comparativa de los tres escenarios */}
      <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDE3E1] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0E1116]">
              Matriz comparativa: Mercado, Comercial y Financiero
            </h3>
            <p className="text-xs text-[#4A5358] mt-0.5">
              Indicadores agrupados por dominio y evaluados con un único motor ({methodology.horizonteAnos} años)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('simulador')}
            className="text-xs font-display font-semibold text-[#007D73] hover:text-[#0E1116] hover:underline whitespace-nowrap cursor-pointer"
          >
            Ajustar supuestos en simulador →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F6F8F7] text-xs text-[#4A5358] border-b border-[#DDE3E1]">
                <th className="text-left font-display font-semibold py-3 px-4">Indicador</th>
                <th className="text-left font-display font-semibold py-3 px-3">Dominio</th>
                <th className="text-left font-display font-semibold py-3 px-3">Origen</th>
                <th className="text-right font-display font-semibold py-3 px-4 text-[#C8372D]">Conservador</th>
                <th className="text-right font-display font-semibold py-3 px-4 text-[#0E1116] bg-[#D9FBF6]/55">
                  Base
                </th>
                <th className="text-right font-display font-semibold py-3 px-4 text-[#007D73]">Optimista</th>
                <th className="text-right font-display font-semibold py-3 px-4">Δ Opt vs Base</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums text-xs">
              {matrixRows.map((row) => {
                const Icon = row.icon;
                return (
                  <tr key={row.nombre} className="hover:bg-[#F6F8F7] transition-colors">
                    <td className="py-2.5 px-4 font-sans text-[#0E1116] font-bold">
                      <span className="inline-flex items-center gap-2">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${getCategoryAccent(row.categoria)}`} />
                        {row.nombre}
                      </span>
                    </td>
                    <td className={`py-2.5 px-3 font-sans font-bold ${getCategoryAccent(row.categoria)}`}>
                      {row.categoria}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-[#5E6A6F]">{row.tipo}</td>
                    <td className="py-2.5 px-4 text-right text-[#4A5358]">{row.c}</td>
                    <td className="py-2.5 px-4 text-right text-[#0E1116] font-bold bg-[#D9FBF6]/30">
                      {row.b}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[#0E1116]">{row.o}</td>
                    <td className={`py-2.5 px-4 text-right font-bold ${row.pos ? 'text-[#007D73]' : 'text-[#C8372D]'}`}>
                      {row.delta}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Gráficos principales */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <MultiSeriesLineChart
          title="Flujo de caja acumulado mensual (60 meses) y punto de Payback"
          subtitle="Distribución mensual uniforme dentro de cada año a partir de -I₀"
          xLabels={monthlyLabels}
          showZeroLine
          markerXIndex={base.paybackMesDiscreto ? base.paybackMesDiscreto - 1 : null}
          markerLabel={
            base.paybackMesDiscreto
              ? `Payback Base: Mes ${base.paybackMesDiscreto} (${base.paybackMesExacto?.toFixed(1)} m)`
              : undefined
          }
          series={[
            {
              name: 'Conservador',
              color: '#C8372D',
              values: cons.mensual.map((m) => m.flujoAcumuladoM),
              dashed: true,
            },
            {
              name: 'Base',
              color: '#0E1116',
              values: base.mensual.map((m) => m.flujoAcumuladoM),
            },
            {
              name: 'Optimista',
              color: '#007D73',
              values: opt.mensual.map((m) => m.flujoAcumuladoM),
            },
          ]}
          exportName="flujo_acumulado_escenarios"
        />

        <GroupedBarChart
          title={`Ingresos efectivos de ${sector.empresa} por año (M COP)`}
          subtitle="Comparación anual entre Conservador, Base y Optimista"
          categories={base.anual.map((y) => `Año ${y.ano}`)}
          series={[
            {
              name: 'Conservador',
              color: '#FFC21A',
              values: cons.anual.map((y) => y.ingresosCredibancoM),
            },
            {
              name: 'Base',
              color: '#1A1F24',
              values: base.anual.map((y) => y.ingresosCredibancoM),
            },
            {
              name: 'Optimista',
              color: '#14E0CF',
              values: opt.anual.map((y) => y.ingresosCredibancoM),
            },
          ]}
          exportName="ingresos_anuales_escenarios"
        />
      </div>

      {/* Embudo de mercado + Calidad de línea base */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <MarketFunnelChart
          tam={base.tam}
          sam={base.sam}
          som={base.som}
          adopted={base.clientesActivosHorizonte}
          samPct={base.assumptions.samPct}
          somPct={base.assumptions.somPct}
          adopcionPct={base.assumptions.tasaAdopcion}
        />

        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 pb-3 border-b border-[#DDE3E1]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#D9FBF6] border border-[#14E0CF]/60 flex items-center justify-center shrink-0">
                  <Database className="w-4 h-4 text-[#007D73]" />
                </div>
                <div>
                  <h4 className="font-display text-sm font-semibold text-[#0E1116]">
                    Calidad de la línea base y origen de datos
                  </h4>
                  <p className="text-xs text-[#4A5358] mt-0.5">
                    Trazabilidad entre datos históricos ({dataset.name}) y supuestos S4–S6
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('datos')}
                className="text-xs font-display font-semibold text-[#007D73] hover:text-[#0E1116] hover:underline cursor-pointer whitespace-nowrap"
              >
                Calibrar S4/S5/S6 →
              </button>
            </div>

            <div className="divide-y divide-[#DDE3E1] text-xs">
              {baseline.slice(0, 5).map((ind) => (
                <div key={ind.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[#0E1116] font-bold">{ind.nombre}</div>
                    <div className="text-[11px] text-[#5E6A6F]">
                      {ind.periodoReferencia} · {ind.registrosUtilizados} registros ·{' '}
                      {dataset.isSimulation ? 'Simulación demo' : 'Dato histórico'}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-[#0E1116] font-semibold">
                      {ind.valorHistorico !== null ? formatNumber(ind.valorHistorico, 2) : 'N/D'} {ind.unidad}
                    </div>
                    <div
                      className={`text-[11px] flex items-center justify-end gap-1 font-bold ${
                        ind.calidadDisponibilidad === 'Alta'
                          ? 'text-[#007D73]'
                          : ind.calidadDisponibilidad === 'Media'
                          ? 'text-[#8A5A00]'
                          : 'text-[#C8372D]'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Calidad {ind.calidadDisponibilidad}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
