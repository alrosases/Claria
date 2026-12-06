export type ScenarioId = 'conservador' | 'base' | 'optimista';

export type Granularity = 'mensual' | 'trimestral' | 'anual';

export type DataOriginType = 'real' | 'supuesto' | 'proyectado';

export interface MethodologyConfig {
  horizonteAnos: number; // Default: 4
  tasaDescuentoAnual: number; // Default: 12 (%)
  convencionMensual: 'equivalente_compuesta' | 'nominal_lineal'; // (1+r)^(1/12)-1 vs r/12
  roiDescontado: boolean; // Default: false (sin descontar flujos)
  paybackMensualInterpolado: boolean; // Default: true (flujo uniforme mensual + interpolación)
  moneda: 'COP_M' | 'COP'; // COP_M = Millones de COP
}

export interface SectorConfig {
  empresa: string;
  pais: string;
  sector: string;
  industria: string;
  tasaMonetizacionTipica: string;
  indicadoresClave: string[];
}

export interface ScenarioAssumptions {
  id: ScenarioId;
  nombre: string;
  descripcion: string;
  // Mercado (TAM -> SAM -> SOM -> Adopción)
  tam: number; // Comercios totales direccionables
  samPct: number; // % del TAM disponible para el producto
  somPct: number; // % del SAM objetivo a capturar
  tasaAdopcion: number; // % del SOM que adopta efectivamente al 100% de despliegue
  rampaAdopcion: [number, number, number, number, number]; // Factor de despliegue Años 1..5
  // Comercial y Operativo
  ticketPromedio: number; // COP por transacción
  frecuenciaAnual: number; // Transacciones procesadas/año por comercio activo
  tasaAprobacion: number; // % transacciones aprobadas (0-100)
  tasaRetencion: number; // % retención anual de comercios
  tasaReclamacion: number; // % transacciones con reclamación/contracargo
  // Económico y Financiero
  tasaIngresoEfectivo: number; // % sobre valor transaccionado aprobado (Take rate / MDR neto)
  margenContribucionPct: number; // % sobre ingreso efectivo de Credibanco (1 - % costo variable)
  costosFijosAnuales: number; // Millones COP / año
  inversionInicial: number; // Millones COP en t=0
  gastosImplementacion: number; // Millones COP adicionales en t=0 (0 si incluidos en inversión)
  tasaImpuestos: number; // % impuesto sobre flujo operativo positivo (0% en modelo operativo base)
}

export interface VariableMetadata {
  key: keyof ScenarioAssumptions;
  etiqueta: string;
  unidad: string;
  fuente: string;
  periodoReferencia: string;
  tipoDato: DataOriginType;
  categoria: 'mercado' | 'comercial' | 'operativa' | 'financiera';
  formulaExplicacion: string;
}

export interface YearlyProjection {
  ano: number;
  factorRampa: number;
  tam: number;
  sam: number;
  som: number;
  clientesActivos: number;
  participacionMercadoPct: number; // Clientes activos / TAM (%)
  coberturaSamPct: number; // Clientes activos / SAM (%)
  transaccionesProcesadas: number;
  transaccionesAprobadas: number;
  transaccionesRechazadas: number;
  reclamacionesEstimadas: number;
  valorTransaccionadoM: number; // Millones COP
  ingresosCredibancoM: number; // Millones COP
  costosVariablesM: number; // Millones COP
  margenContribucionM: number; // Millones COP
  costosFijosM: number; // Millones COP
  impuestosM: number; // Millones COP
  flujoCajaOperativoM: number; // Millones COP (sin descontar)
  flujoCajaDescontadoM: number; // Millones COP (a tasa descuento)
  flujoAcumuladoM: number; // Millones COP (incluye -I0)
  rentabilidadAcumuladaPct: number;
}

export interface MonthlyCashFlow {
  mes: number; // 1..60
  ano: number; // 1..5
  mesEnAno: number; // 1..12
  flujoMensualM: number;
  flujoAcumuladoM: number;
  flujoDescontadoM: number;
}

export interface ScenarioOutput {
  id: ScenarioId;
  nombre: string;
  assumptions: ScenarioAssumptions;
  // Embudo de mercado al cierre del horizonte
  tam: number;
  sam: number;
  som: number;
  clientesActivosHorizonte: number;
  participacionFinalPct: number;
  coberturaFinalPct: number;
  // Agregados en horizonte (e.g. 4 años)
  transaccionesAprobadasTotal: number;
  valorTransaccionadoTotalM: number;
  ingresosTotalesM: number;
  costosVariablesTotalM: number;
  margenContribucionTotalM: number;
  costosFijosTotalM: number;
  inversionTotalInicialM: number;
  beneficioNetoOperativoTotalM: number; // Sum(FC_t) t=1..H
  flujoNetoFinalM: number; // Sum(FC_t) - I_0
  // Indicadores unitarios
  ingresoPorTransaccionCOP: number;
  margenPorTransaccionCOP: number;
  margenEfectivoSobreGmvPct: number;
  // Métricas financieras clave
  roiPct: number;
  vpnM: number;
  vpnMensualM: number;
  paybackMesDiscreto: number | null; // Primer mes con acumulado >= 0 (ej: 51)
  paybackMesExacto: number | null; // Interpolado exacto (ej: 50.12)
  paybackTexto: string;
  // Series
  anual: YearlyProjection[];
  mensual: MonthlyCashFlow[];
  advertencias: string[];
}

export interface ValidationComparison {
  indicador: string;
  documentoReferencia: string;
  valorDocumento: number;
  valorCalculado: number;
  diferenciaAbsoluta: number;
  diferenciaPorcentual: number | null;
  coincide: boolean;
  unidad: string;
}

export interface ValidationReport {
  esModeloOriginalValido: boolean;
  comparaciones: ValidationComparison[];
  variablesModificadas: {
    variable: string;
    valorReferencia: string;
    valorActual: string;
    impacto: string;
  }[];
  diferenciasMetodologicas: string[];
  resumenDiagnostico: string;
}

export interface ConsistencyTestResult {
  id: string;
  nombre: string;
  categoria: string;
  estado: 'aprobado' | 'fallido' | 'advertencia';
  detalle: string;
}

export interface AssumptionChangeEvent {
  id: string;
  timestamp: string;
  escenario: ScenarioId;
  variable: string;
  valorAnterior: number;
  valorNuevo: number;
  unidad: string;
  origen: 'manual' | 'calibracion' | 'prediccion' | 'restauracion';
}

export interface SavedScenarioSnapshot {
  id: string;
  nombre: string;
  fecha: string;
  escenarios: Record<ScenarioId, ScenarioAssumptions>;
  resumenBase: {
    ingresosM: number;
    roiPct: number;
    vpnM: number;
    paybackTexto: string;
  };
}

// --- DATOS, LÍNEA BASE Y CALIBRACIÓN S4 / S5 / S6 ---
export type VariableType =
  | 'numerica_continua'
  | 'numerica_discreta'
  | 'categorica_nominal'
  | 'categorica_ordinal'
  | 'fecha'
  | 'binaria';

export interface ColumnProfile {
  name: string;
  detectedType: VariableType;
  manualType: VariableType;
  included: boolean;
  missingCount: number;
  uniqueCount: number;
  outlierCount: number;
  sampleValues: string[];
  piiMasked: boolean;
}

export interface DatasetState {
  id: string;
  name: string;
  sourceKind: 'demo_credibanco' | 'csv' | 'xlsx' | 'joined';
  isSimulation: boolean;
  uploadedAt: string;
  rows: Record<string, string | number | boolean | null>[];
  columns: ColumnProfile[];
  duplicateRows: number;
  inconsistencyNotes: string[];
}

export interface BaselineIndicator {
  id: string;
  nombre: string;
  valorHistorico: number | null;
  unidad: string;
  periodoReferencia: string;
  formulaCalculo: string;
  registrosUtilizados: number;
  fuenteDato: string;
  calidadDisponibilidad: 'Alta' | 'Media' | 'Insuficiente';
  estado: 'real' | 'supuesto';
}

export interface CalibrationAssumptionItem {
  codigo: 'S4' | 'S5' | 'S6';
  nombre: string;
  targetField: keyof ScenarioAssumptions;
  unidad: string;
  supuestoOriginal: number;
  valorHistorico: number | null;
  diferenciaAbs: number | null;
  diferenciaPct: number | null;
  fuente: string;
  periodo: string;
  estado: 'Estimado' | 'Real' | 'Validado';
  comparable: boolean;
  notaComparabilidad: string;
  valorAplicado: number;
}

export interface CalibrationLogEntry {
  id: string;
  fecha: string;
  codigo: string;
  valorAnterior: number;
  valorNuevo: number;
  accion: 'Reemplazado con histórico' | 'Mantenido supuesto original';
  fuente: string;
}

// --- ESTADÍSTICA Y MODELOS ---
export interface DescriptiveStats {
  column: string;
  count: number;
  missing: number;
  mean: number;
  median: number;
  mode: number | null;
  stdDev: number;
  variance: number;
  min: number;
  max: number;
  range: number;
  q1: number;
  q3: number;
  p5: number;
  p95: number;
  iqr: number;
  cv: number | null;
}

export interface PredictorCoefficient {
  variable: string;
  estimate: number;
  stdError: number;
  tStat: number;
  pValue: number;
  ciLower: number;
  ciUpper: number;
  vif: number | null;
}

export interface RegressionModelResult {
  id: string;
  nombre: string;
  tipo: 'simple' | 'multiple';
  targetY: string;
  predictorsX: string[];
  includeIntercept: boolean;
  splitMode: 'aleatorio' | 'cronologico';
  trainPct: number;
  seed: number;
  nTotal: number;
  nTrain: number;
  nTest: number;
  coefficients: PredictorCoefficient[];
  intercept: PredictorCoefficient | null;
  // Métricas Train y Test
  r2Train: number;
  adjR2Train: number;
  maeTrain: number;
  mseTrain: number;
  rmseTrain: number;
  r2Test: number;
  maeTest: number;
  mseTest: number;
  rmseTest: number;
  mapeTest: number | null;
  // Diagnósticos
  heteroscedasticityCorr: number;
  heteroscedasticityAlert: boolean;
  multicollinearityAlert: boolean;
  residualStdError: number;
  // Puntos para gráficos
  testPoints: { index: number; actual: number; predicted: number; residual: number }[];
  trainPoints: { index: number; actual: number; predicted: number; residual: number }[];
  // Interpretación automática
  interpretacionNegocio: {
    resumenEjecutivo: string;
    capacidadExplicativa: string;
    variablesClave: string[];
    confiabilidad: string;
    limitaciones: string[];
    implicacionesNegocio: string[];
  };
  createdAt: string;
}

export interface PredictionRecord {
  id: string;
  modeloId: string;
  modeloNombre: string;
  targetY: string;
  inputs: Record<string, number>;
  predictedY: number;
  piLower: number;
  piUpper: number;
  fueraDeRango: boolean;
  createdAt: string;
}
