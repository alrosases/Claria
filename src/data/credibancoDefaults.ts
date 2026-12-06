import {
  CalibrationAssumptionItem,
  DatasetState,
  MethodologyConfig,
  ScenarioAssumptions,
  ScenarioId,
  SectorConfig,
  VariableMetadata,
} from '../types/proyecciones';

export const DEFAULT_METHODOLOGY: MethodologyConfig = {
  horizonteAnos: 4,
  tasaDescuentoAnual: 12,
  convencionMensual: 'equivalente_compuesta',
  roiDescontado: false,
  paybackMensualInterpolado: true,
  moneda: 'COP_M',
};

export const REFERENCE_VALIDATION_TARGETS = {
  roiPct: -5,
  paybackMes: 51,
};

export const SECTOR_TEMPLATES: Record<string, SectorConfig> = {
  credibanco_pagos: {
    empresa: 'Credibanco',
    pais: 'Colombia',
    sector: 'Financiero y medios de pago electrónicos',
    industria: 'Adquirencia, procesamiento de pagos y soluciones de aceptación de pagos',
    tasaMonetizacionTipica: '0,30 % – 0,55 % sobre GMV aprobado',
    indicadoresClave: [
      'Ticket promedio (COP)',
      'Tasa de aprobación (%)',
      'Volumen transaccionado (GMV)',
      'Tasa de ingreso efectivo (MDR neto)',
      'Margen de contribución (%)',
      'Tasa de reclamación y contracargo',
    ],
  },
  retail_comercio: {
    empresa: 'Empresa Comercial',
    pais: 'Colombia',
    sector: 'Comercio y retail omnicanal',
    industria: 'Venta minorista física y comercio electrónico',
    tasaMonetizacionTipica: '18 % – 35 % margen comercial bruto',
    indicadoresClave: [
      'Ticket promedio de compra',
      'Frecuencia de recompra',
      'Tasa de conversión',
      'Margen de contribución',
      'Retención de clientes',
    ],
  },
  saas_b2b: {
    empresa: 'Plataforma B2B',
    pais: 'Colombia',
    sector: 'Tecnología y software empresarial',
    industria: 'Suscripciones SaaS y servicios digitales',
    tasaMonetizacionTipica: '70 % – 85 % margen bruto recurrente',
    indicadoresClave: [
      'ARPU mensual',
      'Tasa de adopción',
      'Retención neta (NRR)',
      'Costo de adquisición (CAC)',
      'Payback de cliente',
    ],
  },
};

export const DEFAULT_SECTOR: SectorConfig = SECTOR_TEMPLATES.credibanco_pagos;

export const REFERENCE_SCENARIOS: Record<ScenarioId, ScenarioAssumptions> = {
  conservador: {
    id: 'conservador',
    nombre: 'Conservador',
    descripcion: 'Adopción prudente, menor ticket y presión competitiva en tasa efectiva.',
    tam: 1_000_000,
    samPct: 40,
    somPct: 25,
    tasaAdopcion: 15,
    rampaAdopcion: [0.85, 0.95, 1.0, 1.0, 1.0],
    ticketPromedio: 110_000,
    frecuenciaAnual: 240,
    tasaAprobacion: 95,
    tasaRetencion: 86,
    tasaReclamacion: 0.45,
    tasaIngresoEfectivo: 0.36,
    margenContribucionPct: 70,
    costosFijosAnuales: 1_235,
    inversionInicial: 2_000,
    gastosImplementacion: 0,
    tasaImpuestos: 0,
  },
  base: {
    id: 'base',
    nombre: 'Base',
    descripcion: 'Supuestos del business case de referencia Credibanco (horizonte 4 años).',
    tam: 1_000_000,
    samPct: 40,
    somPct: 25,
    tasaAdopcion: 20,
    rampaAdopcion: [0.85, 0.95, 1.0, 1.0, 1.0],
    ticketPromedio: 125_000,
    frecuenciaAnual: 250,
    tasaAprobacion: 96,
    tasaRetencion: 90,
    tasaReclamacion: 0.32,
    tasaIngresoEfectivo: 0.4,
    margenContribucionPct: 75,
    costosFijosAnuales: 1_235,
    inversionInicial: 2_000,
    gastosImplementacion: 0,
    tasaImpuestos: 0,
  },
  optimista: {
    id: 'optimista',
    nombre: 'Optimista',
    descripcion: 'Mayor adopción de comercios objetivo, mejor ticket y eficiencia operativa.',
    tam: 1_000_000,
    samPct: 40,
    somPct: 25,
    tasaAdopcion: 26,
    rampaAdopcion: [0.85, 0.95, 1.0, 1.0, 1.0],
    ticketPromedio: 140_000,
    frecuenciaAnual: 265,
    tasaAprobacion: 97,
    tasaRetencion: 93,
    tasaReclamacion: 0.22,
    tasaIngresoEfectivo: 0.42,
    margenContribucionPct: 78,
    costosFijosAnuales: 1_235,
    inversionInicial: 2_000,
    gastosImplementacion: 0,
    tasaImpuestos: 0,
  },
};

export const VARIABLE_METADATA: VariableMetadata[] = [
  {
    key: 'tam',
    etiqueta: 'TAM (Mercado total direccionable)',
    unidad: 'Comercios',
    fuente: 'Censo empresarial / DANE / Red adquirente',
    periodoReferencia: 'Año base 2025',
    tipoDato: 'supuesto',
    categoria: 'mercado',
    formulaExplicacion: 'Universo total de establecimientos elegibles en Colombia.',
  },
  {
    key: 'samPct',
    etiqueta: 'SAM (% del TAM disponible)',
    unidad: '%',
    fuente: 'Estudio de cobertura digital Credibanco',
    periodoReferencia: 'Año base 2025',
    tipoDato: 'supuesto',
    categoria: 'mercado',
    formulaExplicacion: 'SAM = TAM × (% SAM / 100). Segmento con conectividad y necesidad de aceptación.',
  },
  {
    key: 'somPct',
    etiqueta: 'SOM (% del SAM capturable)',
    unidad: '%',
    fuente: 'Plan comercial estratégico',
    periodoReferencia: 'Horizonte 4 años',
    tipoDato: 'supuesto',
    categoria: 'mercado',
    formulaExplicacion: 'SOM = SAM × (% SOM / 100). Sin duplicar la tasa de adopción.',
  },
  {
    key: 'tasaAdopcion',
    etiqueta: 'Tasa de adopción del servicio',
    unidad: '% sobre SOM',
    fuente: 'Business Case Credibanco (Supuesto S4)',
    periodoReferencia: 'Años 1–4',
    tipoDato: 'supuesto',
    categoria: 'mercado',
    formulaExplicacion: 'Clientes activos(t) = SOM × (% Adopción / 100) × Factor rampa(t).',
  },
  {
    key: 'ticketPromedio',
    etiqueta: 'Ticket promedio',
    unidad: 'COP',
    fuente: 'Business Case Credibanco (Supuesto S5)',
    periodoReferencia: 'Por transacción aprobada',
    tipoDato: 'supuesto',
    categoria: 'comercial',
    formulaExplicacion: 'Valor transaccionado = Transacciones aprobadas × Ticket promedio.',
  },
  {
    key: 'frecuenciaAnual',
    etiqueta: 'Frecuencia transaccional anual',
    unidad: 'Tx / comercio / año',
    fuente: 'Línea base operativa estimada',
    periodoReferencia: 'Anual por comercio activo',
    tipoDato: 'supuesto',
    categoria: 'comercial',
    formulaExplicacion: 'Transacciones procesadas = Clientes activos × Frecuencia anual.',
  },
  {
    key: 'tasaAprobacion',
    etiqueta: 'Tasa de aprobación',
    unidad: '%',
    fuente: 'Switch transaccional Credibanco (Supuesto S6)',
    periodoReferencia: 'Histórico / Esperado',
    tipoDato: 'supuesto',
    categoria: 'operativa',
    formulaExplicacion: 'Transacciones aprobadas = Transacciones procesadas × (% Aprobación / 100).',
  },
  {
    key: 'tasaIngresoEfectivo',
    etiqueta: 'Ingreso efectivo Credibanco (Take rate)',
    unidad: '% sobre GMV',
    fuente: 'Modelo tarifario adquirencia',
    periodoReferencia: 'Sobre valor transaccionado aprobado',
    tipoDato: 'supuesto',
    categoria: 'financiera',
    formulaExplicacion: 'Ingresos = Valor transaccionado aprobado × (% Ingreso efectivo / 100).',
  },
  {
    key: 'margenContribucionPct',
    etiqueta: 'Margen de contribución sobre ingresos',
    unidad: '% sobre ingreso',
    fuente: 'Estructura de costos variables de procesamiento',
    periodoReferencia: 'Anual',
    tipoDato: 'supuesto',
    categoria: 'financiera',
    formulaExplicacion: 'Margen contribución ($) = Ingresos - Costos variables (= Ingresos × % Margen).',
  },
  {
    key: 'costosFijosAnuales',
    etiqueta: 'Costos fijos operativos anuales',
    unidad: 'Millones COP / año',
    fuente: 'Presupuesto operativo tecnología y soporte',
    periodoReferencia: 'Años 1–4',
    tipoDato: 'supuesto',
    categoria: 'financiera',
    formulaExplicacion: 'Flujo operativo(t) = Margen de contribución(t) - Costos fijos(t).',
  },
  {
    key: 'inversionInicial',
    etiqueta: 'Inversión inicial (I₀)',
    unidad: 'Millones COP',
    fuente: 'CAPEX plataforma e implementación',
    periodoReferencia: 'Año 0 (t = 0)',
    tipoDato: 'supuesto',
    categoria: 'financiera',
    formulaExplicacion: 'Desembolso inicial utilizado como denominador en ROI y base de VPN y Payback.',
  },
];

export const INITIAL_CALIBRATION_ITEMS: CalibrationAssumptionItem[] = [
  {
    codigo: 'S4',
    nombre: 'Tasa de adopción sobre SOM',
    targetField: 'tasaAdopcion',
    unidad: '%',
    supuestoOriginal: 20.0,
    valorHistorico: null,
    diferenciaAbs: null,
    diferenciaPct: null,
    fuente: 'Pendiente de cálculo desde base histórica',
    periodo: 'Sin histórico cargado',
    estado: 'Estimado',
    comparable: false,
    notaComparabilidad: 'Requiere validar universo SOM comparable en la base transaccional.',
    valorAplicado: 20.0,
  },
  {
    codigo: 'S5',
    nombre: 'Ticket promedio transaccional',
    targetField: 'ticketPromedio',
    unidad: 'COP',
    supuestoOriginal: 125_000,
    valorHistorico: null,
    diferenciaAbs: null,
    diferenciaPct: null,
    fuente: 'Pendiente de cálculo desde base histórica',
    periodo: 'Sin histórico cargado',
    estado: 'Estimado',
    comparable: false,
    notaComparabilidad: 'Se calcula sobre transacciones aprobadas (valor_aprobado / tx_aprobadas).',
    valorAplicado: 125_000,
  },
  {
    codigo: 'S6',
    nombre: 'Tasa de aprobación transaccional',
    targetField: 'tasaAprobacion',
    unidad: '%',
    supuestoOriginal: 96.0,
    valorHistorico: null,
    diferenciaAbs: null,
    diferenciaPct: null,
    fuente: 'Pendiente de cálculo desde base histórica',
    periodo: 'Sin histórico cargado',
    estado: 'Estimado',
    comparable: false,
    notaComparabilidad: 'Se calcula como tx_aprobadas / (tx_aprobadas + tx_rechazadas) × 100.',
    valorAplicado: 96.0,
  },
];

// Generador determinístico de dataset demostrativo Credibanco (claramente identificado como simulación)
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generateCredibancoDemoDataset(): DatasetState {
  const rand = seededRandom(20260401);
  const categorias = [
    { nombre: 'Comercio Minorista', baseTicket: 112000, baseAprob: 96.8, baseAdop: 21.5, peso: 1.15 },
    { nombre: 'Restaurantes y Gastronomía', baseTicket: 98000, baseAprob: 97.2, baseAdop: 23.0, peso: 1.25 },
    { nombre: 'Servicios Profesionales', baseTicket: 185000, baseAprob: 94.9, baseAdop: 18.2, peso: 0.78 },
    { nombre: 'Salud y Farmacias', baseTicket: 134000, baseAprob: 96.5, baseAdop: 20.4, peso: 0.95 },
    { nombre: 'Transporte y Logística', baseTicket: 146000, baseAprob: 95.4, baseAdop: 19.1, peso: 0.88 },
    { nombre: 'Moda y Calzado', baseTicket: 158000, baseAprob: 95.8, baseAdop: 19.8, peso: 0.92 },
  ];
  const mediosPago = ['Tarjeta Débito', 'Tarjeta Crédito', 'QR Interoperable / Link'];
  const segmentos = ['Microempresa', 'PyME', 'Comercio Consolidado'];

  const rows: Record<string, string | number | boolean | null>[] = [];
  let idx = 1;

  // 24 meses (2024-01 a 2025-12) × 6 categorías = 144 registros mensuales consolidados
  for (let m = 0; m < 24; m++) {
    const year = 2024 + Math.floor(m / 12);
    const month = (m % 12) + 1;
    const fecha = `${year}-${String(month).padStart(2, '0')}-01`;
    const estacionalidad = month === 12 ? 1.22 : month === 11 ? 1.12 : month === 1 ? 0.91 : 1.0;
    const tendencia = 1 + m * 0.008;

    for (let c = 0; c < categorias.length; c++) {
      const cat = categorias[c];
      const medio = mediosPago[(m + c) % mediosPago.length];
      const seg = segmentos[(m + c * 2) % segmentos.length];

      const comerciosActivos = Math.round((2600 + c * 320) * tendencia * (0.94 + rand() * 0.12));
      const frecuenciaMensual = Number((18.5 + c * 1.1 + m * 0.12 + (rand() - 0.5) * 1.8).toFixed(2));
      const txProcesadas = Math.round(comerciosActivos * frecuenciaMensual * estacionalidad);
      const tasaAprobacion = Number(
        Math.min(99.1, Math.max(91.5, cat.baseAprob + (rand() - 0.5) * 1.4)).toFixed(2)
      );
      const txAprobadas = Math.round(txProcesadas * (tasaAprobacion / 100));
      const txRechazadas = txProcesadas - txAprobadas;
      const ticketPromedio = Math.round(
        cat.baseTicket * (0.95 + rand() * 0.1) * (1 + m * 0.002) * (medio === 'Tarjeta Crédito' ? 1.18 : 0.94)
      );
      const valorTransaccionadoM = Number(((txAprobadas * ticketPromedio) / 1_000_000).toFixed(2));
      const tasaIngresoPct = Number((0.38 + (medio === 'Tarjeta Crédito' ? 0.05 : -0.01) + (rand() - 0.5) * 0.02).toFixed(3));
      const ingresoCredibancoM = Number((valorTransaccionadoM * (tasaIngresoPct / 100)).toFixed(3));
      const tasaReclamacionPct = Number(Math.max(0.08, 0.42 - tasaAprobacion * 0.001 + (rand() - 0.5) * 0.08).toFixed(3));
      const reclamaciones = Math.max(1, Math.round(txAprobadas * (tasaReclamacionPct / 100)));
      const tasaAdopcionObs = Number(Math.min(35, cat.baseAdop * (0.9 + m * 0.007) + (rand() - 0.5) * 1.5).toFixed(2));
      const esPicoEstacional = estacionalidad > 1.1 ? 1 : 0;

      rows.push({
        id_registro: `SIM-${String(idx++).padStart(4, '0')}`,
        fecha_corte: fecha,
        categoria_comercio: cat.nombre,
        segmento_cliente: seg,
        medio_pago: medio,
        comercios_activos: comerciosActivos,
        transacciones_procesadas: txProcesadas,
        transacciones_aprobadas: txAprobadas,
        transacciones_rechazadas: txRechazadas,
        tasa_aprobacion_pct: tasaAprobacion,
        ticket_promedio_cop: ticketPromedio,
        frecuencia_mensual: frecuenciaMensual,
        valor_transaccionado_m_cop: valorTransaccionadoM,
        tasa_ingreso_pct: tasaIngresoPct,
        ingreso_credibanco_m_cop: ingresoCredibancoM,
        reclamaciones_contracargos: reclamaciones,
        tasa_adopcion_pct: tasaAdopcionObs,
        temporada_alta: esPicoEstacional,
      });
    }
  }

  return {
    id: 'demo-credibanco-2024-2025',
    name: 'credibanco_simulado_adquirencia_2024_2025.csv',
    sourceKind: 'demo_credibanco',
    isSimulation: true,
    uploadedAt: new Date().toISOString(),
    rows,
    duplicateRows: 0,
    inconsistencyNotes: [
      'Conjunto de datos de simulación demostrativa (144 registros agregados por categoría y mes, 2024–2025). No contiene PAN ni datos personales.',
    ],
    columns: [
      { name: 'id_registro', detectedType: 'categorica_nominal', manualType: 'categorica_nominal', included: false, missingCount: 0, uniqueCount: 144, outlierCount: 0, sampleValues: ['SIM-0001', 'SIM-0002'], piiMasked: false },
      { name: 'fecha_corte', detectedType: 'fecha', manualType: 'fecha', included: true, missingCount: 0, uniqueCount: 24, outlierCount: 0, sampleValues: ['2024-01-01', '2024-02-01'], piiMasked: false },
      { name: 'categoria_comercio', detectedType: 'categorica_nominal', manualType: 'categorica_nominal', included: true, missingCount: 0, uniqueCount: 6, outlierCount: 0, sampleValues: ['Comercio Minorista', 'Restaurantes y Gastronomía'], piiMasked: false },
      { name: 'segmento_cliente', detectedType: 'categorica_ordinal', manualType: 'categorica_ordinal', included: true, missingCount: 0, uniqueCount: 3, outlierCount: 0, sampleValues: ['Microempresa', 'PyME'], piiMasked: false },
      { name: 'medio_pago', detectedType: 'categorica_nominal', manualType: 'categorica_nominal', included: true, missingCount: 0, uniqueCount: 3, outlierCount: 0, sampleValues: ['Tarjeta Débito', 'Tarjeta Crédito'], piiMasked: false },
      { name: 'comercios_activos', detectedType: 'numerica_discreta', manualType: 'numerica_discreta', included: true, missingCount: 0, uniqueCount: 142, outlierCount: 0, sampleValues: ['2650', '2980'], piiMasked: false },
      { name: 'transacciones_procesadas', detectedType: 'numerica_discreta', manualType: 'numerica_discreta', included: true, missingCount: 0, uniqueCount: 144, outlierCount: 2, sampleValues: ['49100', '54200'], piiMasked: false },
      { name: 'transacciones_aprobadas', detectedType: 'numerica_discreta', manualType: 'numerica_discreta', included: true, missingCount: 0, uniqueCount: 144, outlierCount: 2, sampleValues: ['47500', '52600'], piiMasked: false },
      { name: 'transacciones_rechazadas', detectedType: 'numerica_discreta', manualType: 'numerica_discreta', included: true, missingCount: 0, uniqueCount: 140, outlierCount: 3, sampleValues: ['1600', '1820'], piiMasked: false },
      { name: 'tasa_aprobacion_pct', detectedType: 'numerica_continua', manualType: 'numerica_continua', included: true, missingCount: 0, uniqueCount: 112, outlierCount: 0, sampleValues: ['96.8', '97.1'], piiMasked: false },
      { name: 'ticket_promedio_cop', detectedType: 'numerica_continua', manualType: 'numerica_continua', included: true, missingCount: 0, uniqueCount: 144, outlierCount: 0, sampleValues: ['112400', '145800'], piiMasked: false },
      { name: 'frecuencia_mensual', detectedType: 'numerica_continua', manualType: 'numerica_continua', included: true, missingCount: 0, uniqueCount: 138, outlierCount: 0, sampleValues: ['18.5', '21.4'], piiMasked: false },
      { name: 'valor_transaccionado_m_cop', detectedType: 'numerica_continua', manualType: 'numerica_continua', included: true, missingCount: 0, uniqueCount: 144, outlierCount: 4, sampleValues: ['5340.1', '7210.5'], piiMasked: false },
      { name: 'tasa_ingreso_pct', detectedType: 'numerica_continua', manualType: 'numerica_continua', included: true, missingCount: 0, uniqueCount: 65, outlierCount: 0, sampleValues: ['0.38', '0.43'], piiMasked: false },
      { name: 'ingreso_credibanco_m_cop', detectedType: 'numerica_continua', manualType: 'numerica_continua', included: true, missingCount: 0, uniqueCount: 144, outlierCount: 5, sampleValues: ['20.3', '31.0'], piiMasked: false },
      { name: 'reclamaciones_contracargos', detectedType: 'numerica_discreta', manualType: 'numerica_discreta', included: true, missingCount: 0, uniqueCount: 98, outlierCount: 2, sampleValues: ['150', '192'], piiMasked: false },
      { name: 'tasa_adopcion_pct', detectedType: 'numerica_continua', manualType: 'numerica_continua', included: true, missingCount: 0, uniqueCount: 120, outlierCount: 0, sampleValues: ['19.8', '21.4'], piiMasked: false },
      { name: 'temporada_alta', detectedType: 'binaria', manualType: 'binaria', included: true, missingCount: 0, uniqueCount: 2, outlierCount: 0, sampleValues: ['0', '1'], piiMasked: false },
    ],
  };
}
