import {
  DEFAULT_METHODOLOGY,
  REFERENCE_SCENARIOS,
  REFERENCE_VALIDATION_TARGETS,
} from '../data/credibancoDefaults';
import {
  MethodologyConfig,
  MonthlyCashFlow,
  ScenarioAssumptions,
  ScenarioOutput,
  ValidationComparison,
  ValidationReport,
  YearlyProjection,
} from '../types/proyecciones';

export function getEquivalentMonthlyRate(
  annualRatePct: number,
  convention: MethodologyConfig['convencionMensual']
): number {
  const r = annualRatePct / 100;
  if (convention === 'nominal_lineal') {
    return r / 12;
  }
  // Convención financiera estándar: tasa efectiva mensual equivalente (1 + r)^(1/12) - 1
  return Math.pow(1 + r, 1 / 12) - 1;
}

export function validateAssumptionsInputs(
  a: ScenarioAssumptions,
  m: MethodologyConfig
): string[] {
  const warnings: string[] = [];
  if (!Number.isFinite(a.inversionInicial) || a.inversionInicial <= 0) {
    warnings.push('La inversión inicial (I₀) debe ser mayor a 0 para calcular ROI y Payback.');
  }
  if (a.tam <= 0) warnings.push('El TAM debe ser mayor a 0 comercios.');
  if (a.samPct <= 0 || a.samPct > 100) {
    warnings.push('El porcentaje de SAM sobre TAM debe estar entre 0 % y 100 %.');
  }
  if (a.somPct <= 0 || a.somPct > 100) {
    warnings.push('El porcentaje de SOM sobre SAM debe estar entre 0 % y 100 %.');
  }
  if (a.tasaAdopcion < 0 || a.tasaAdopcion > 100) {
    warnings.push('La tasa de adopción sobre SOM debe estar entre 0 % y 100 %.');
  }
  if (a.ticketPromedio <= 0) {
    warnings.push('El ticket promedio debe ser mayor a $0 COP.');
  }
  if (a.frecuenciaAnual <= 0) {
    warnings.push('La frecuencia transaccional anual debe ser mayor a 0.');
  }
  if (a.tasaAprobacion <= 0 || a.tasaAprobacion > 100) {
    warnings.push('La tasa de aprobación debe estar entre 0 % y 100 %.');
  }
  if (a.tasaIngresoEfectivo < 0 || a.tasaIngresoEfectivo > 15) {
    warnings.push('Verifique la tasa de ingreso efectivo (% sobre GMV); valor atípico para adquirencia.');
  }
  if (a.margenContribucionPct < 0 || a.margenContribucionPct > 100) {
    warnings.push('El margen de contribución (%) sobre ingresos debe estar entre 0 % y 100 %.');
  }
  if (a.costosFijosAnuales < 0) {
    warnings.push('Los costos fijos anuales no pueden ser negativos.');
  }
  if (m.horizonteAnos < 1 || m.horizonteAnos > 5) {
    warnings.push('El horizonte de evaluación debe estar entre 1 y 5 años.');
  }
  if (m.tasaDescuentoAnual < 0 || m.tasaDescuentoAnual > 100) {
    warnings.push('La tasa de descuento anual debe estar entre 0 % y 100 %.');
  }
  return warnings;
}

export function calculateScenario(
  assumptions: ScenarioAssumptions,
  methodology: MethodologyConfig = DEFAULT_METHODOLOGY
): ScenarioOutput {
  const advertencias = validateAssumptionsInputs(assumptions, methodology);
  const H = Math.max(1, Math.min(5, Math.round(methodology.horizonteAnos)));
  const rAnual = methodology.tasaDescuentoAnual / 100;
  const rMensual = getEquivalentMonthlyRate(
    methodology.tasaDescuentoAnual,
    methodology.convencionMensual
  );

  // Embudo de mercado sin duplicar factores
  const tam = Math.max(0, assumptions.tam);
  const sam = tam * (Math.max(0, Math.min(100, assumptions.samPct)) / 100);
  const som = sam * (Math.max(0, Math.min(100, assumptions.somPct)) / 100);

  const inversionTotalInicialM =
    Math.max(0, assumptions.inversionInicial) + Math.max(0, assumptions.gastosImplementacion);

  // Calculamos hasta 5 años (60 meses) para poder determinar Payback si ocurre después del año 4 (ej. mes 51)
  const anualCompleto: YearlyProjection[] = [];
  let flujoAcumuladoM = -inversionTotalInicialM;

  for (let ano = 1; ano <= 5; ano++) {
    const rampIdx = Math.min(ano - 1, assumptions.rampaAdopcion.length - 1);
    const factorRampa = assumptions.rampaAdopcion[rampIdx] ?? 1.0;

    // Clientes activos = SOM × (% adopción / 100) × factor de rampa anual
    const clientesActivos = som * (assumptions.tasaAdopcion / 100) * factorRampa;
    const participacionMercadoPct = tam > 0 ? (clientesActivos / tam) * 100 : 0;
    const coberturaSamPct = sam > 0 ? (clientesActivos / sam) * 100 : 0;

    // Transacciones procesadas y aprobadas (tasa de aprobación aplicada una sola vez)
    const transaccionesProcesadas = clientesActivos * assumptions.frecuenciaAnual;
    const transaccionesAprobadas =
      transaccionesProcesadas * (assumptions.tasaAprobacion / 100);
    const transaccionesRechazadas = transaccionesProcesadas - transaccionesAprobadas;
    const reclamacionesEstimadas =
      transaccionesAprobadas * (assumptions.tasaReclamacion / 100);

    // Valor total de las compras (GMV) en Millones COP
    const valorTransaccionadoM =
      (transaccionesAprobadas * assumptions.ticketPromedio) / 1_000_000;

    // Ingreso efectivo de Credibanco (sobre GMV aprobado)
    const ingresosCredibancoM =
      valorTransaccionadoM * (assumptions.tasaIngresoEfectivo / 100);

    // Costos variables y Margen de contribución sobre ingresos de Credibanco (NO sobre GMV)
    const margenPct = assumptions.margenContribucionPct / 100;
    const costosVariablesM = ingresosCredibancoM * (1 - margenPct);
    const margenContribucionM = ingresosCredibancoM - costosVariablesM;

    const costosFijosM = assumptions.costosFijosAnuales;
    const utilidadAntesImpuestos = margenContribucionM - costosFijosM;
    const impuestosM =
      utilidadAntesImpuestos > 0
        ? utilidadAntesImpuestos * (Math.max(0, assumptions.tasaImpuestos) / 100)
        : 0;

    const flujoCajaOperativoM = utilidadAntesImpuestos - impuestosM;
    const flujoCajaDescontadoM = flujoCajaOperativoM / Math.pow(1 + rAnual, ano);
    flujoAcumuladoM += flujoCajaOperativoM;

    const rentabilidadAcumuladaPct =
      inversionTotalInicialM > 0 ? (flujoAcumuladoM / inversionTotalInicialM) * 100 : 0;

    anualCompleto.push({
      ano,
      factorRampa,
      tam,
      sam,
      som,
      clientesActivos,
      participacionMercadoPct,
      coberturaSamPct,
      transaccionesProcesadas,
      transaccionesAprobadas,
      transaccionesRechazadas,
      reclamacionesEstimadas,
      valorTransaccionadoM,
      ingresosCredibancoM,
      costosVariablesM,
      margenContribucionM,
      costosFijosM,
      impuestosM,
      flujoCajaOperativoM,
      flujoCajaDescontadoM,
      flujoAcumuladoM,
      rentabilidadAcumuladaPct,
    });
  }

  // Horizonte activo (por defecto 4 años)
  const anualHorizonte = anualCompleto.slice(0, H);

  // Flujos mensuales (60 meses) con flujo uniforme dentro de cada año
  const mensual: MonthlyCashFlow[] = [];
  let acumMensual = -inversionTotalInicialM;
  let vpnMensualAcum = -inversionTotalInicialM;
  let paybackMesDiscreto: number | null = null;
  let paybackMesExacto: number | null = null;

  for (let ano = 1; ano <= 5; ano++) {
    const fcAnual = anualCompleto[ano - 1].flujoCajaOperativoM;
    const fcMensual = fcAnual / 12;
    for (let mEnAno = 1; mEnAno <= 12; mEnAno++) {
      const mes = (ano - 1) * 12 + mEnAno;
      const prevAcum = acumMensual;
      acumMensual += fcMensual;
      const dfMensual = fcMensual / Math.pow(1 + rMensual, mes);
      if (ano <= H) {
        vpnMensualAcum += dfMensual;
      }
      if (paybackMesDiscreto === null && acumMensual >= 0 && inversionTotalInicialM > 0) {
        paybackMesDiscreto = mes;
        if (fcMensual > 0) {
          const fraccion = Math.abs(prevAcum) / fcMensual;
          paybackMesExacto = (mes - 1) + fraccion;
        } else {
          paybackMesExacto = mes;
        }
      }
      mensual.push({
        mes,
        ano,
        mesEnAno: mEnAno,
        flujoMensualM: fcMensual,
        flujoAcumuladoM: acumMensual,
        flujoDescontadoM: dfMensual,
      });
    }
  }

  // Agregados en horizonte H
  const transaccionesAprobadasTotal = anualHorizonte.reduce(
    (s, y) => s + y.transaccionesAprobadas,
    0
  );
  const valorTransaccionadoTotalM = anualHorizonte.reduce(
    (s, y) => s + y.valorTransaccionadoM,
    0
  );
  const ingresosTotalesM = anualHorizonte.reduce((s, y) => s + y.ingresosCredibancoM, 0);
  const costosVariablesTotalM = anualHorizonte.reduce((s, y) => s + y.costosVariablesM, 0);
  const margenContribucionTotalM = anualHorizonte.reduce(
    (s, y) => s + y.margenContribucionM,
    0
  );
  const costosFijosTotalM = anualHorizonte.reduce((s, y) => s + y.costosFijosM, 0);
  const beneficioNetoOperativoTotalM = anualHorizonte.reduce(
    (s, y) => s + y.flujoCajaOperativoM,
    0
  );
  const flujoNetoFinalM = beneficioNetoOperativoTotalM - inversionTotalInicialM;

  // ROI acumulado en horizonte H: [(Beneficios netos acumulados - I0) / I0] × 100
  const beneficioParaRoi = methodology.roiDescontado
    ? anualHorizonte.reduce((s, y) => s + y.flujoCajaDescontadoM, 0)
    : beneficioNetoOperativoTotalM;
  const roiPct =
    inversionTotalInicialM > 0
      ? ((beneficioParaRoi - inversionTotalInicialM) / inversionTotalInicialM) * 100
      : 0;

  // VPN: -I0 + sum(FC_t / (1 + r)^t)
  const vpnM =
    -inversionTotalInicialM +
    anualHorizonte.reduce((s, y) => s + y.flujoCajaDescontadoM, 0);

  // Payback texto legible (distingue cálculo interpolado mensual vs años)
  let paybackTexto = 'No recupera en 60 meses';
  if (inversionTotalInicialM <= 0) {
    paybackTexto = 'N/A (I₀ ≤ 0)';
  } else if (paybackMesDiscreto !== null && paybackMesExacto !== null) {
    if (methodology.paybackMensualInterpolado) {
      paybackTexto = `Mes ${paybackMesDiscreto} (${paybackMesExacto.toFixed(1)} m)`;
    } else {
      const anoRec = Math.ceil(paybackMesDiscreto / 12);
      paybackTexto = `Año ${anoRec} (Mes ${paybackMesDiscreto})`;
    }
  }

  const ultimoAno = anualHorizonte[anualHorizonte.length - 1];
  const ingresoPorTransaccionCOP =
    assumptions.ticketPromedio * (assumptions.tasaIngresoEfectivo / 100);
  const margenPorTransaccionCOP =
    ingresoPorTransaccionCOP * (assumptions.margenContribucionPct / 100);
  const margenEfectivoSobreGmvPct =
    assumptions.tasaIngresoEfectivo * (assumptions.margenContribucionPct / 100);

  return {
    id: assumptions.id,
    nombre: assumptions.nombre,
    assumptions,
    tam,
    sam,
    som,
    clientesActivosHorizonte: ultimoAno?.clientesActivos ?? 0,
    participacionFinalPct: ultimoAno?.participacionMercadoPct ?? 0,
    coberturaFinalPct: ultimoAno?.coberturaSamPct ?? 0,
    transaccionesAprobadasTotal,
    valorTransaccionadoTotalM,
    ingresosTotalesM,
    costosVariablesTotalM,
    margenContribucionTotalM,
    costosFijosTotalM,
    inversionTotalInicialM,
    beneficioNetoOperativoTotalM,
    flujoNetoFinalM,
    ingresoPorTransaccionCOP,
    margenPorTransaccionCOP,
    margenEfectivoSobreGmvPct,
    roiPct,
    vpnM,
    vpnMensualM: vpnMensualAcum,
    paybackMesDiscreto,
    paybackMesExacto,
    paybackTexto,
    anual: anualHorizonte,
    mensual,
    advertencias,
  };
}

export function validateOriginalModel(
  baseOutput: ScenarioOutput,
  methodology: MethodologyConfig
): ValidationReport {
  const refBase = REFERENCE_SCENARIOS.base;
  const current = baseOutput.assumptions;

  const roiCalculado = Number(baseOutput.roiPct.toFixed(2));
  const roiDoc = REFERENCE_VALIDATION_TARGETS.roiPct;
  const roiDiffAbs = roiCalculado - roiDoc;
  const roiDiffPct = roiDoc !== 0 ? (roiDiffAbs / Math.abs(roiDoc)) * 100 : null;
  const roiCoincide = Math.abs(roiDiffAbs) <= 0.15;

  const paybackCalculado = baseOutput.paybackMesDiscreto ?? 999;
  const paybackDoc = REFERENCE_VALIDATION_TARGETS.paybackMes;
  const paybackDiffAbs =
    baseOutput.paybackMesDiscreto !== null ? paybackCalculado - paybackDoc : Infinity;
  const paybackDiffPct =
    baseOutput.paybackMesDiscreto !== null && paybackDoc !== 0
      ? (paybackDiffAbs / paybackDoc) * 100
      : null;
  const paybackCoincide = baseOutput.paybackMesDiscreto === paybackDoc;

  const comparaciones: ValidationComparison[] = [
    {
      indicador: 'ROI acumulado (4 años, sin descontar)',
      documentoReferencia: 'Business Case Credibanco (-5 %)',
      valorDocumento: roiDoc,
      valorCalculado: roiCalculado,
      diferenciaAbsoluta: Number(roiDiffAbs.toFixed(2)),
      diferenciaPorcentual: roiDiffPct !== null ? Number(roiDiffPct.toFixed(1)) : null,
      coincide: roiCoincide,
      unidad: '%',
    },
    {
      indicador: 'Payback (recuperación mensual interpolada)',
      documentoReferencia: 'Business Case Credibanco (Mes 51)',
      valorDocumento: paybackDoc,
      valorCalculado: baseOutput.paybackMesDiscreto ?? -1,
      diferenciaAbsoluta: Number.isFinite(paybackDiffAbs) ? paybackDiffAbs : -1,
      diferenciaPorcentual:
        paybackDiffPct !== null ? Number(paybackDiffPct.toFixed(1)) : null,
      coincide: paybackCoincide,
      unidad: 'meses',
    },
  ];

  // Detectar qué supuestos del escenario base difieren respecto al modelo original
  const watchedFields: {
    key: keyof ScenarioAssumptions;
    label: string;
    unit: string;
    impacto: string;
  }[] = [
    { key: 'tam', label: 'TAM', unit: 'comercios', impacto: 'Escala todo el embudo de mercado' },
    { key: 'samPct', label: 'SAM (%)', unit: '%', impacto: 'Modifica universo disponible' },
    { key: 'somPct', label: 'SOM (%)', unit: '%', impacto: 'Modifica techo de mercado capturable' },
    { key: 'tasaAdopcion', label: 'Tasa de adopción', unit: '%', impacto: 'Altera comercios activos, GMV, ingresos y Payback' },
    { key: 'ticketPromedio', label: 'Ticket promedio', unit: 'COP', impacto: 'Altera valor transaccionado e ingresos Credibanco' },
    { key: 'frecuenciaAnual', label: 'Frecuencia anual', unit: 'tx/año', impacto: 'Altera volumen de transacciones por comercio' },
    { key: 'tasaAprobacion', label: 'Tasa de aprobación', unit: '%', impacto: 'Altera transacciones aprobadas efectivas' },
    { key: 'tasaIngresoEfectivo', label: 'Tasa ingreso efectivo', unit: '%', impacto: 'Cambia monetización sobre GMV' },
    { key: 'margenContribucionPct', label: 'Margen de contribución', unit: '%', impacto: 'Cambia costos variables y flujo operativo' },
    { key: 'costosFijosAnuales', label: 'Costos fijos anuales', unit: 'M COP', impacto: 'Cambia umbral de rentabilidad operativa' },
    { key: 'inversionInicial', label: 'Inversión inicial (I₀)', unit: 'M COP', impacto: 'Cambia denominador de ROI y meta de Payback' },
    { key: 'gastosImplementacion', label: 'Gastos implementación', unit: 'M COP', impacto: 'Incrementa inversión total en t=0' },
  ];

  const variablesModificadas = watchedFields
    .filter((f) => Number(current[f.key]) !== Number(refBase[f.key]))
    .map((f) => ({
      variable: f.label,
      valorReferencia: `${formatNumber(Number(refBase[f.key]))} ${f.unit}`,
      valorActual: `${formatNumber(Number(current[f.key]))} ${f.unit}`,
      impacto: f.impacto,
    }));

  const diferenciasMetodologicas: string[] = [];
  if (methodology.horizonteAnos !== DEFAULT_METHODOLOGY.horizonteAnos) {
    diferenciasMetodologicas.push(
      `Horizonte modificado a ${methodology.horizonteAnos} años (referencia obligatoria: 4 años).`
    );
  }
  if (methodology.roiDescontado !== DEFAULT_METHODOLOGY.roiDescontado) {
    diferenciasMetodologicas.push(
      'ROI configurado con flujos descontados (la metodología de referencia exige ROI acumulado sin descontar).'
    );
  }
  if (methodology.tasaDescuentoAnual !== DEFAULT_METHODOLOGY.tasaDescuentoAnual) {
    diferenciasMetodologicas.push(
      `Tasa de descuento ajustada a ${methodology.tasaDescuentoAnual}% anual (referencia: 12%).`
    );
  }
  if (!methodology.paybackMensualInterpolado) {
    diferenciasMetodologicas.push(
      'Payback sin interpolación mensual uniforme (referencia: cálculo mensual interpolado).'
    );
  }

  const esModeloOriginalValido =
    roiCoincide && paybackCoincide && diferenciasMetodologicas.length === 0;

  let resumenDiagnostico =
    'Los resultados calculados por el motor reproducen con exactitud los controles de validación del business case original (ROI = -5,0 %, Payback = Mes 51).';
  if (!esModeloOriginalValido) {
    const partes: string[] = [];
    if (variablesModificadas.length > 0) {
      partes.push(
        `${variablesModificadas.length} variable(s) del escenario Base han sido modificadas respecto al business case original`
      );
    }
    if (diferenciasMetodologicas.length > 0) {
      partes.push(
        `existen ${diferenciasMetodologicas.length} cambio(s) en la configuración metodológica`
      );
    }
    resumenDiagnostico = `Desviación detectada frente al documento de referencia: ${partes.join(' y ')}. No se aplicaron ajustes artificiales sobre los resultados.`;
  }

  return {
    esModeloOriginalValido,
    comparaciones,
    variablesModificadas,
    diferenciasMetodologicas,
    resumenDiagnostico,
  };
}

export interface TornadoDriverResult {
  key: keyof ScenarioAssumptions;
  etiqueta: string;
  unidad: string;
  baseValue: number;
  lowValue: number;
  highValue: number;
  vpnLow: number;
  vpnBase: number;
  vpnHigh: number;
  roiLow: number;
  roiBase: number;
  roiHigh: number;
  paybackLow: number | null;
  paybackHigh: number | null;
  swingVpn: number;
}

export function computeTornadoSensitivity(
  baseAssumptions: ScenarioAssumptions,
  methodology: MethodologyConfig,
  variationPct: number = 15
): TornadoDriverResult[] {
  const baseOut = calculateScenario(baseAssumptions, methodology);
  const drivers: { key: keyof ScenarioAssumptions; etiqueta: string; unidad: string; invertido?: boolean }[] = [
    { key: 'tasaAdopcion', etiqueta: 'Tasa de adopción', unidad: '%' },
    { key: 'ticketPromedio', etiqueta: 'Ticket promedio', unidad: 'COP' },
    { key: 'tasaIngresoEfectivo', etiqueta: 'Ingreso efectivo (Take rate)', unidad: '%' },
    { key: 'margenContribucionPct', etiqueta: 'Margen de contribución', unidad: '%' },
    { key: 'frecuenciaAnual', etiqueta: 'Frecuencia transaccional', unidad: 'tx/año' },
    { key: 'costosFijosAnuales', etiqueta: 'Costos fijos anuales', unidad: 'M COP', invertido: true },
    { key: 'inversionInicial', etiqueta: 'Inversión inicial (I₀)', unidad: 'M COP', invertido: true },
  ];

  const factorLow = 1 - variationPct / 100;
  const factorHigh = 1 + variationPct / 100;

  return drivers
    .map((d) => {
      const baseVal = Number(baseAssumptions[d.key]);
      const lowVal =
        d.key === 'margenContribucionPct' || d.key === 'tasaAdopcion'
          ? Math.max(1, Math.min(100, baseVal * factorLow))
          : Math.max(1, baseVal * factorLow);
      const highVal =
        d.key === 'margenContribucionPct' || d.key === 'tasaAdopcion'
          ? Math.max(1, Math.min(100, baseVal * factorHigh))
          : baseVal * factorHigh;

      const outLow = calculateScenario({ ...baseAssumptions, [d.key]: lowVal }, methodology);
      const outHigh = calculateScenario({ ...baseAssumptions, [d.key]: highVal }, methodology);

      return {
        key: d.key,
        etiqueta: d.etiqueta,
        unidad: d.unidad,
        baseValue: baseVal,
        lowValue: lowVal,
        highValue: highVal,
        vpnLow: outLow.vpnM,
        vpnBase: baseOut.vpnM,
        vpnHigh: outHigh.vpnM,
        roiLow: outLow.roiPct,
        roiBase: baseOut.roiPct,
        roiHigh: outHigh.roiPct,
        paybackLow: outLow.paybackMesDiscreto,
        paybackHigh: outHigh.paybackMesDiscreto,
        swingVpn: Math.abs(outHigh.vpnM - outLow.vpnM),
      };
    })
    .sort((a, b) => b.swingVpn - a.swingVpn);
}

// Formateadores numéricos en español
export function formatNumber(n: number, decimals: number = 0): string {
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatCOP(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return `$${formatNumber(n, 0)} COP`;
}

export function formatCOPM(n: number, decimals: number = 1): string {
  if (!Number.isFinite(n)) return '—';
  const sign = n < 0 ? '-' : '';
  return `${sign}$${formatNumber(Math.abs(n), decimals)} M`;
}

export function formatPct(n: number, decimals: number = 1): string {
  if (!Number.isFinite(n)) return '—';
  return `${formatNumber(n, decimals)} %`;
}
