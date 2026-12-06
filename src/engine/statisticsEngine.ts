import * as XLSX from 'xlsx';
import {
  BaselineIndicator,
  CalibrationAssumptionItem,
  ColumnProfile,
  DatasetState,
  DescriptiveStats,
  PredictorCoefficient,
  RegressionModelResult,
  VariableType,
} from '../types/proyecciones';

// Detección y enmascaramiento automático de PAN (tarjetas) o documentos sensibles
const CARD_PAN_REGEX = /\b(?:\d[ -]*?){13,19}\b/;
const SENSITIVE_COL_REGEX = /(tarjeta|pan|card|cc|documento|cedula|nit|email|correo|telefono|celular)/i;

export function sanitizeCellValue(
  colName: string,
  val: unknown
): { value: string | number | boolean | null; masked: boolean } {
  if (val === undefined || val === null || val === '') {
    return { value: null, masked: false };
  }
  if (typeof val === 'number') {
    if (SENSITIVE_COL_REGEX.test(colName) && String(val).length >= 10) {
      const str = String(val);
      return { value: `****${str.slice(-4)}`, masked: true };
    }
    return { value: Number.isFinite(val) ? val : null, masked: false };
  }
  if (typeof val === 'boolean') {
    return { value: val ? 1 : 0, masked: false };
  }
  const str = String(val).trim();
  if (str === '' || str.toLowerCase() === 'null' || str.toLowerCase() === 'na' || str.toLowerCase() === 'n/a') {
    return { value: null, masked: false };
  }
  if (CARD_PAN_REGEX.test(str) && !str.includes('-') && str.replace(/\D/g, '').length >= 13) {
    const digits = str.replace(/\D/g, '');
    return { value: `****-****-****-${digits.slice(-4)}`, masked: true };
  }
  if (SENSITIVE_COL_REGEX.test(colName) && str.length >= 6) {
    return { value: `${str.slice(0, 2)}***${str.slice(-2)}`, masked: true };
  }
  // Intentar parsear número si parece numérico limpio
  const normalizedNum = str.replace(/,/g, '');
  if (/^-?\d+(\.\d+)?$/.test(normalizedNum)) {
    const num = Number(normalizedNum);
    if (Number.isFinite(num)) return { value: num, masked: false };
  }
  return { value: str, masked: false };
}

export function detectColumnType(values: (string | number | boolean | null)[]): VariableType {
  const nonNull = values.filter((v) => v !== null && v !== '');
  if (nonNull.length === 0) return 'categorica_nominal';

  const uniqueSet = new Set(nonNull.map((v) => String(v)));
  // Binaria
  if (uniqueSet.size <= 2) {
    const lower = Array.from(uniqueSet).map((s) => s.toLowerCase());
    const binaryPairs = [
      ['0', '1'],
      ['si', 'no'],
      ['sí', 'no'],
      ['true', 'false'],
      ['aprobada', 'rechazada'],
    ];
    if (
      binaryPairs.some((pair) => lower.every((v) => pair.includes(v))) ||
      lower.every((v) => v === '0' || v === '1')
    ) {
      return 'binaria';
    }
  }

  // Numérica
  const numericVals = nonNull.filter((v) => typeof v === 'number') as number[];
  if (numericVals.length / nonNull.length >= 0.85) {
    const allIntegers = numericVals.every((n) => Number.isInteger(n));
    return allIntegers ? 'numerica_discreta' : 'numerica_continua';
  }

  // Fecha
  const dateMatches = nonNull.filter((v) => {
    if (typeof v !== 'string') return false;
    return (
      /^\d{4}-\d{2}-\d{2}/.test(v) ||
      /^\d{2}\/\d{2}\/\d{4}/.test(v) ||
      /^\d{4}\/\d{2}\/\d{2}/.test(v)
    );
  });
  if (dateMatches.length / nonNull.length >= 0.8) {
    return 'fecha';
  }

  // Categórica ordinal heurística
  const lowerVals = Array.from(uniqueSet).map((s) => s.toLowerCase());
  if (
    lowerVals.some((s) =>
      /(bajo|medio|alto|micro|pyme|grande|pequeñ|nivel|tier)/.test(s)
    )
  ) {
    return 'categorica_ordinal';
  }

  return 'categorica_nominal';
}

export function countIqrOutliers(nums: number[]): number {
  if (nums.length < 4) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const q1 = percentileSorted(sorted, 0.25);
  const q3 = percentileSorted(sorted, 0.75);
  const iqr = q3 - q1;
  if (iqr === 0) return 0;
  const low = q1 - 1.5 * iqr;
  const high = q3 + 1.5 * iqr;
  return nums.filter((x) => x < low || x > high).length;
}

export function buildDatasetFromRows(
  name: string,
  rawRows: Record<string, unknown>[],
  sourceKind: DatasetState['sourceKind'],
  isSimulation: boolean
): DatasetState {
  const headersSet = new Set<string>();
  rawRows.forEach((r) => Object.keys(r).forEach((k) => headersSet.add(k.trim())));
  const headers = Array.from(headersSet).filter((h) => h.length > 0);

  let anyMasked = false;
  const maskedCols = new Set<string>();
  const sanitizedRows = rawRows.map((raw) => {
    const row: Record<string, string | number | boolean | null> = {};
    headers.forEach((h) => {
      const res = sanitizeCellValue(h, raw[h]);
      row[h] = res.value;
      if (res.masked) {
        anyMasked = true;
        maskedCols.add(h);
      }
    });
    return row;
  });

  // Detectar filas duplicadas exactas
  const seen = new Set<string>();
  let duplicateRows = 0;
  sanitizedRows.forEach((r) => {
    const key = JSON.stringify(r);
    if (seen.has(key)) duplicateRows++;
    else seen.add(key);
  });

  const columns: ColumnProfile[] = headers.map((h) => {
    const colValues = sanitizedRows.map((r) => r[h]);
    const missingCount = colValues.filter((v) => v === null || v === '').length;
    const nonNull = colValues.filter((v) => v !== null && v !== '');
    const uniqueCount = new Set(nonNull.map((v) => String(v))).size;
    const detectedType = detectColumnType(colValues);
    const numVals = nonNull.filter((v) => typeof v === 'number') as number[];
    const outlierCount =
      detectedType === 'numerica_continua' || detectedType === 'numerica_discreta'
        ? countIqrOutliers(numVals)
        : 0;
    const sampleValues = Array.from(new Set(nonNull.slice(0, 5).map((v) => String(v)))).slice(
      0,
      3
    );

    return {
      name: h,
      detectedType,
      manualType: detectedType,
      included: detectedType !== 'categorica_nominal' || uniqueCount <= 30,
      missingCount,
      uniqueCount,
      outlierCount,
      sampleValues,
      piiMasked: maskedCols.has(h),
    };
  });

  const inconsistencyNotes: string[] = [];
  if (duplicateRows > 0) {
    inconsistencyNotes.push(`Se detectaron ${duplicateRows} registros duplicados exactos.`);
  }
  const colsWithMissing = columns.filter((c) => c.missingCount > 0);
  if (colsWithMissing.length > 0) {
    inconsistencyNotes.push(
      `${colsWithMissing.length} variable(s) presentan valores faltantes.`
    );
  }
  if (anyMasked) {
    inconsistencyNotes.push(
      `Se aplicó enmascaramiento automático de privacidad sobre: ${Array.from(maskedCols).join(', ')}.`
    );
  }

  return {
    id: `ds-${Date.now()}`,
    name,
    sourceKind,
    isSimulation,
    uploadedAt: new Date().toISOString(),
    rows: sanitizedRows,
    columns,
    duplicateRows,
    inconsistencyNotes,
  };
}

export async function parseUploadedFile(file: File): Promise<DatasetState> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: true,
  });

  // Normalizar fechas Date a YYYY-MM-DD
  const normalizedRows = jsonRows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      if (v instanceof Date && !Number.isNaN(v.getTime())) {
        out[k] = v.toISOString().slice(0, 10);
      } else {
        out[k] = v;
      }
    }
    return out;
  });

  const isCsv = file.name.toLowerCase().endsWith('.csv');
  return buildDatasetFromRows(
    file.name,
    normalizedRows,
    isCsv ? 'csv' : 'xlsx',
    false
  );
}

// Cruce relacional validando granularidad
export function joinDatasetsByKey(
  left: DatasetState,
  right: DatasetState,
  leftKey: string,
  rightKey: string,
  joinType: 'inner' | 'left'
): { dataset: DatasetState; granularityWarning: string | null } {
  const rightIndex = new Map<string, Record<string, string | number | boolean | null>[]>();
  let rightHasDuplicates = false;

  right.rows.forEach((row) => {
    const k = String(row[rightKey] ?? '').trim();
    if (!k) return;
    const list = rightIndex.get(k) ?? [];
    if (list.length > 0) rightHasDuplicates = true;
    list.push(row);
    rightIndex.set(k, list);
  });

  const leftKeysSet = new Set<string>();
  let leftHasDuplicates = false;
  left.rows.forEach((row) => {
    const k = String(row[leftKey] ?? '').trim();
    if (!k) return;
    if (leftKeysSet.has(k)) leftHasDuplicates = true;
    leftKeysSet.add(k);
  });

  let granularityWarning: string | null = null;
  if (leftHasDuplicates && rightHasDuplicates) {
    granularityWarning =
      'Advertencia de granularidad (N:M): ambas bases tienen claves repetidas; el cruce puede multiplicar registros. Se recomienda agregar previamente.';
  } else if (rightHasDuplicates) {
    granularityWarning =
      'Granularidad 1:N detectada en el archivo secundario; verifique que no haya doble contabilización en totales.';
  }

  const joinedRows: Record<string, unknown>[] = [];
  left.rows.forEach((lRow) => {
    const k = String(lRow[leftKey] ?? '').trim();
    const matches = rightIndex.get(k);
    if (matches && matches.length > 0) {
      // Tomamos el primer match si es 1:N para proteger granularidad o expandimos según estándar
      matches.forEach((rRow) => {
        const merged: Record<string, unknown> = { ...lRow };
        Object.entries(rRow).forEach(([rk, rv]) => {
          if (rk === rightKey) return;
          const targetCol = rk in merged ? `${rk}_sec` : rk;
          merged[targetCol] = rv;
        });
        joinedRows.push(merged);
      });
    } else if (joinType === 'left') {
      joinedRows.push({ ...lRow });
    }
  });

  const dataset = buildDatasetFromRows(
    `${left.name} + ${right.name}`,
    joinedRows,
    'joined',
    left.isSimulation || right.isSimulation
  );
  return { dataset, granularityWarning };
}

// Construcción de línea base real + mapeo a S4, S5, S6
export function computeBaselineAndCalibration(
  dataset: DatasetState,
  currentCalibration: CalibrationAssumptionItem[]
): {
  indicators: BaselineIndicator[];
  calibration: CalibrationAssumptionItem[];
  detectedCapabilities: string[];
} {
  const rows = dataset.rows;
  const colNames = dataset.columns.map((c) => c.name.toLowerCase());
  const findCol = (patterns: RegExp[]): string | undefined => {
    for (const p of patterns) {
      const idx = colNames.findIndex((c) => p.test(c));
      if (idx !== -1) return dataset.columns[idx].name;
    }
    return undefined;
  };

  const colTicket = findCol([/ticket_promedio/, /ticket/, /valor_promedio/]);
  const colAprobadas = findCol([/transacciones_aprobadas/, /tx_aprobadas/, /aprobadas/]);
  const colProcesadas = findCol([/transacciones_procesadas/, /tx_procesadas/, /procesadas/]);
  const colTasaAprob = findCol([/tasa_aprobacion/, /aprobacion_pct/]);
  const colAdopcion = findCol([/tasa_adopcion/, /adopcion_pct/, /penetracion/]);
  const colValorM = findCol([/valor_transaccionado/, /gmv/, /monto_total/]);
  const colComercios = findCol([/comercios_activos/, /clientes_activos/, /comercios/]);
  const colReclamos = findCol([/reclamaciones/, /contracargos/, /incidencias/]);
  const colIngresoM = findCol([/ingreso_credibanco/, /ingresos/, /revenue/]);
  const colFecha = findCol([/fecha/, /date/, /periodo/, /mes/]);

  let periodo = 'Periodo completo de la base';
  if (colFecha) {
    const fechas = rows
      .map((r) => String(r[colFecha] ?? ''))
      .filter((s) => s.length >= 4)
      .sort();
    if (fechas.length > 0) {
      periodo = `${fechas[0]} a ${fechas[fechas.length - 1]}`;
    }
  }

  const avgNum = (col?: string): { mean: number | null; n: number } => {
    if (!col) return { mean: null, n: 0 };
    const vals = rows.map((r) => r[col]).filter((v) => typeof v === 'number') as number[];
    if (vals.length === 0) return { mean: null, n: 0 };
    return { mean: vals.reduce((a, b) => a + b, 0) / vals.length, n: vals.length };
  };

  const sumNum = (col?: string): { sum: number | null; n: number } => {
    if (!col) return { sum: null, n: 0 };
    const vals = rows.map((r) => r[col]).filter((v) => typeof v === 'number') as number[];
    if (vals.length === 0) return { sum: null, n: 0 };
    return { sum: vals.reduce((a, b) => a + b, 0), n: vals.length };
  };

  // Ticket promedio ponderado o promedio directo
  let ticketHist: number | null = null;
  let ticketFuente = 'No disponible en la base';
  let ticketN = 0;
  const sumValorM = sumNum(colValorM);
  const sumAprob = sumNum(colAprobadas);
  if (sumValorM.sum !== null && sumAprob.sum !== null && sumAprob.sum > 0 && colValorM?.toLowerCase().includes('_m_')) {
    ticketHist = Math.round((sumValorM.sum * 1_000_000) / sumAprob.sum);
    ticketFuente = `${dataset.name} (${colValorM} / ${colAprobadas})`;
    ticketN = sumAprob.n;
  } else {
    const tAvg = avgNum(colTicket);
    if (tAvg.mean !== null) {
      ticketHist = Math.round(tAvg.mean);
      ticketFuente = `${dataset.name} (${colTicket})`;
      ticketN = tAvg.n;
    }
  }

  // Tasa de aprobación ponderada
  let aprobHist: number | null = null;
  let aprobFuente = 'No disponible en la base';
  let aprobN = 0;
  const sumProc = sumNum(colProcesadas);
  if (sumAprob.sum !== null && sumProc.sum !== null && sumProc.sum > 0) {
    aprobHist = Number(((sumAprob.sum / sumProc.sum) * 100).toFixed(2));
    aprobFuente = `${dataset.name} (${colAprobadas} / ${colProcesadas})`;
    aprobN = sumProc.n;
  } else {
    const aAvg = avgNum(colTasaAprob);
    if (aAvg.mean !== null) {
      aprobHist = Number(aAvg.mean.toFixed(2));
      aprobFuente = `${dataset.name} (${colTasaAprob})`;
      aprobN = aAvg.n;
    }
  }

  // Tasa de adopción observada
  const adopAvg = avgNum(colAdopcion);
  const adopHist = adopAvg.mean !== null ? Number(adopAvg.mean.toFixed(2)) : null;

  const comerciosAvg = avgNum(colComercios);
  const sumRecl = sumNum(colReclamos);
  const tasaReclHist =
    sumRecl.sum !== null && sumAprob.sum !== null && sumAprob.sum > 0
      ? Number(((sumRecl.sum / sumAprob.sum) * 100).toFixed(3))
      : null;
  const sumIng = sumNum(colIngresoM);
  const takeRateHist =
    sumIng.sum !== null && sumValorM.sum !== null && sumValorM.sum > 0
      ? Number(((sumIng.sum / sumValorM.sum) * 100).toFixed(3))
      : null;

  const indicators: BaselineIndicator[] = [
    {
      id: 'ind-ticket',
      nombre: 'Ticket promedio histórico',
      valorHistorico: ticketHist,
      unidad: 'COP',
      periodoReferencia: periodo,
      formulaCalculo: colValorM && colAprobadas ? 'Σ Valor aprobado / Σ Tx aprobadas' : 'Media(ticket_promedio)',
      registrosUtilizados: ticketN,
      fuenteDato: ticketFuente,
      calidadDisponibilidad: ticketN >= 24 ? 'Alta' : ticketN > 0 ? 'Media' : 'Insuficiente',
      estado: ticketHist !== null ? 'real' : 'supuesto',
    },
    {
      id: 'ind-aprobacion',
      nombre: 'Tasa de aprobación observada',
      valorHistorico: aprobHist,
      unidad: '%',
      periodoReferencia: periodo,
      formulaCalculo: '(Σ Tx aprobadas / Σ Tx procesadas) × 100',
      registrosUtilizados: aprobN,
      fuenteDato: aprobFuente,
      calidadDisponibilidad: aprobN >= 24 ? 'Alta' : aprobN > 0 ? 'Media' : 'Insuficiente',
      estado: aprobHist !== null ? 'real' : 'supuesto',
    },
    {
      id: 'ind-adopcion',
      nombre: 'Tasa de adopción observada',
      valorHistorico: adopHist,
      unidad: '%',
      periodoReferencia: periodo,
      formulaCalculo: 'Promedio(tasa_adopcion_pct)',
      registrosUtilizados: adopAvg.n,
      fuenteDato: colAdopcion ? `${dataset.name} (${colAdopcion})` : 'No disponible',
      calidadDisponibilidad: adopAvg.n >= 24 ? 'Alta' : adopAvg.n > 0 ? 'Media' : 'Insuficiente',
      estado: adopHist !== null ? 'real' : 'supuesto',
    },
    {
      id: 'ind-gmv',
      nombre: 'Volumen transaccionado acumulado',
      valorHistorico: sumValorM.sum !== null ? Number(sumValorM.sum.toFixed(1)) : null,
      unidad: 'M COP',
      periodoReferencia: periodo,
      formulaCalculo: 'Σ Valor transaccionado aprobado',
      registrosUtilizados: sumValorM.n,
      fuenteDato: colValorM ? `${dataset.name} (${colValorM})` : 'No disponible',
      calidadDisponibilidad: sumValorM.n > 0 ? 'Alta' : 'Insuficiente',
      estado: sumValorM.sum !== null ? 'real' : 'supuesto',
    },
    {
      id: 'ind-comercios',
      nombre: 'Comercios activos promedio por segmento/mes',
      valorHistorico: comerciosAvg.mean !== null ? Math.round(comerciosAvg.mean) : null,
      unidad: 'Comercios',
      periodoReferencia: periodo,
      formulaCalculo: 'Promedio(comercios_activos)',
      registrosUtilizados: comerciosAvg.n,
      fuenteDato: colComercios ? `${dataset.name} (${colComercios})` : 'No disponible',
      calidadDisponibilidad: comerciosAvg.n > 0 ? 'Alta' : 'Insuficiente',
      estado: comerciosAvg.mean !== null ? 'real' : 'supuesto',
    },
    {
      id: 'ind-takerate',
      nombre: 'Tasa de ingreso efectivo observada',
      valorHistorico: takeRateHist,
      unidad: '% sobre GMV',
      periodoReferencia: periodo,
      formulaCalculo: '(Σ Ingresos Credibanco / Σ Valor transaccionado) × 100',
      registrosUtilizados: sumIng.n,
      fuenteDato: colIngresoM && colValorM ? `${dataset.name} (${colIngresoM})` : 'No disponible',
      calidadDisponibilidad: takeRateHist !== null ? 'Alta' : 'Insuficiente',
      estado: takeRateHist !== null ? 'real' : 'supuesto',
    },
    {
      id: 'ind-reclamos',
      nombre: 'Tasa de reclamación y contracargos',
      valorHistorico: tasaReclHist,
      unidad: '% sobre tx',
      periodoReferencia: periodo,
      formulaCalculo: '(Σ Reclamaciones / Σ Tx aprobadas) × 100',
      registrosUtilizados: sumRecl.n,
      fuenteDato: colReclamos ? `${dataset.name} (${colReclamos})` : 'No disponible',
      calidadDisponibilidad: tasaReclHist !== null ? 'Media' : 'Insuficiente',
      estado: tasaReclHist !== null ? 'real' : 'supuesto',
    },
  ];

  // Actualizar calibración S4, S5, S6 manteniendo el estado de validación si ya fue confirmado
  const calibration: CalibrationAssumptionItem[] = currentCalibration.map((item) => {
    let valHist: number | null = null;
    let fuente = 'No disponible en base actual';
    let comparable = false;
    let nota = 'Información insuficiente o no comparable metodológicamente.';

    if (item.codigo === 'S4') {
      valHist = adopHist;
      fuente = colAdopcion ? `${dataset.name} → ${colAdopcion}` : fuente;
      comparable = adopHist !== null && adopAvg.n >= 12;
      nota = comparable
        ? dataset.isSimulation
          ? 'Dato de simulación demostrativa comparable con SOM; requiere confirmación.'
          : 'Comparable con definición de adopción sobre SOM.'
        : 'Sin columna de adopción o muestra insuficiente (<12 registros).';
    } else if (item.codigo === 'S5') {
      valHist = ticketHist;
      fuente = ticketFuente;
      comparable = ticketHist !== null && ticketN >= 12;
      nota = comparable
        ? 'Calculado sobre transacciones aprobadas; directamente comparable con S5.'
        : 'Sin columna de ticket o muestra insuficiente.';
    } else if (item.codigo === 'S6') {
      valHist = aprobHist;
      fuente = aprobFuente;
      comparable = aprobHist !== null && aprobN >= 12;
      nota = comparable
        ? 'Ratio transacciones aprobadas / procesadas; directamente comparable con S6.'
        : 'Sin columnas de aprobación/procesadas.';
    }

    const diffAbs = valHist !== null ? Number((valHist - item.supuestoOriginal).toFixed(2)) : null;
    const diffPct =
      valHist !== null && item.supuestoOriginal !== 0
        ? Number((((valHist - item.supuestoOriginal) / item.supuestoOriginal) * 100).toFixed(2))
        : null;

    return {
      ...item,
      valorHistorico: valHist,
      diferenciaAbs: diffAbs,
      diferenciaPct: diffPct,
      fuente,
      periodo,
      comparable,
      notaComparabilidad: nota,
    };
  });

  const detectedCapabilities: string[] = [];
  if (ticketHist !== null) detectedCapabilities.push('Ticket promedio real (S5)');
  if (aprobHist !== null) detectedCapabilities.push('Tasa de aprobación y rechazo (S6)');
  if (adopHist !== null) detectedCapabilities.push('Penetración y adopción (S4)');
  if (takeRateHist !== null) detectedCapabilities.push('Tasa de ingreso efectivo Credibanco');
  if (tasaReclHist !== null) detectedCapabilities.push('Indicadores de calidad y contracargos');

  return { indicators, calibration, detectedCapabilities };
}

// --- ESTADÍSTICA DESCRIPTIVA ---
export function percentileSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

export function computeDescriptiveStats(
  dataset: DatasetState,
  columnName: string
): DescriptiveStats | null {
  const raw = dataset.rows.map((r) => r[columnName]);
  const nums = raw.filter((v) => typeof v === 'number' && Number.isFinite(v)) as number[];
  const missing = raw.length - nums.length;
  if (nums.length === 0) return null;

  const sorted = [...nums].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = percentileSorted(sorted, 0.5);
  const q1 = percentileSorted(sorted, 0.25);
  const q3 = percentileSorted(sorted, 0.75);
  const p5 = percentileSorted(sorted, 0.05);
  const p95 = percentileSorted(sorted, 0.95);
  const min = sorted[0];
  const max = sorted[n - 1];
  const range = max - min;
  const iqr = q3 - q1;

  // Varianza muestral (n-1) si n > 1
  const ss = sorted.reduce((acc, x) => acc + Math.pow(x - mean, 2), 0);
  const variance = n > 1 ? ss / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);
  const cv = mean !== 0 ? (stdDev / Math.abs(mean)) * 100 : null;

  // Moda (discreta / redondeada a 2 decimales)
  const freq = new Map<number, number>();
  sorted.forEach((x) => {
    const key = Number(x.toFixed(2));
    freq.set(key, (freq.get(key) ?? 0) + 1);
  });
  let mode: number | null = null;
  let maxFreq = 1;
  freq.forEach((count, val) => {
    if (count > maxFreq) {
      maxFreq = count;
      mode = val;
    }
  });

  return {
    column: columnName,
    count: n,
    missing,
    mean,
    median,
    mode,
    stdDev,
    variance,
    min,
    max,
    range,
    q1,
    q3,
    p5,
    p95,
    iqr,
    cv,
  };
}

// --- CORRELACIONES (PEARSON Y SPEARMAN) ---
function rankArray(arr: number[]): number[] {
  const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(arr.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) {
      j++;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) {
      ranks[indexed[k].i] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

export function pearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 3) return 0;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const den = Math.sqrt(dx2 * dy2);
  return den === 0 ? 0 : num / den;
}

export function computeCorrelationMatrix(
  dataset: DatasetState,
  columns: string[],
  method: 'pearson' | 'spearman' = 'pearson'
): number[][] {
  const k = columns.length;
  const matrix: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));

  for (let i = 0; i < k; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < k; j++) {
      const pairsX: number[] = [];
      const pairsY: number[] = [];
      dataset.rows.forEach((r) => {
        const vx = r[columns[i]];
        const vy = r[columns[j]];
        if (typeof vx === 'number' && typeof vy === 'number' && Number.isFinite(vx) && Number.isFinite(vy)) {
          pairsX.push(vx);
          pairsY.push(vy);
        }
      });
      const rVal =
        method === 'spearman'
          ? pearsonCorrelation(rankArray(pairsX), rankArray(pairsY))
          : pearsonCorrelation(pairsX, pairsY);
      matrix[i][j] = Number(rVal.toFixed(4));
      matrix[j][i] = matrix[i][j];
    }
  }
  return matrix;
}

// --- REGRESIÓN LINEAL OLS REAL (SIMPLE Y MÚLTIPLE) ---
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function invertMatrix(M: number[][]): number[][] | null {
  const n = M.length;
  const aug = M.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) {
        pivotRow = r;
      }
    }
    if (Math.abs(aug[pivotRow][col]) < 1e-11) {
      return null;
    }
    [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
    const pivot = aug[col][col];
    for (let j = 0; j < 2 * n; j++) {
      aug[col][j] /= pivot;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let j = 0; j < 2 * n; j++) {
        aug[r][j] -= factor * aug[col][j];
      }
    }
  }
  return aug.map((row) => row.slice(n));
}

// Aproximación de p-valor de dos colas para distribución t-Student
function approxTwoTailedPValue(tAbs: number, df: number): number {
  if (!Number.isFinite(tAbs)) return 1;
  if (df <= 0) return 1;
  // Transformación t -> normal estándar aproximada (Abramowitz & Stegun / Wallace)
  const z =
    tAbs *
    Math.sqrt(
      Math.max(0.01, (df - 0.5) / (df + 0.25 * tAbs * tAbs + 0.5))
    );
  const x = Math.abs(z) / Math.SQRT2;
  // erfc approximation
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
    Math.exp(-x * x);
  return Math.max(0, Math.min(1, poly));
}

function fitOls(
  X: number[][],
  y: number[]
): {
  beta: number[];
  xtxInv: number[][];
  r2: number;
  adjR2: number;
  mae: number;
  mse: number;
  rmse: number;
  sigma2: number;
  preds: number[];
  residuals: number[];
} | null {
  const n = X.length;
  const p = X[0]?.length ?? 0;
  if (n <= p || p === 0) return null;

  const XtX: number[][] = Array.from({ length: p }, () => new Array(p).fill(0));
  const Xty: number[] = new Array(p).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      Xty[j] += X[i][j] * y[i];
      for (let k = j; k < p; k++) {
        XtX[j][k] += X[i][j] * X[i][k];
      }
    }
  }
  for (let j = 0; j < p; j++) {
    for (let k = 0; k < j; k++) {
      XtX[j][k] = XtX[k][j];
    }
  }

  let inv = invertMatrix(XtX);
  if (!inv) {
    // Pequeña estabilización ridge si hay colinealidad exacta
    const ridge = XtX.map((row, i) => row.map((v, j) => (i === j ? v + 1e-6 : v)));
    inv = invertMatrix(ridge);
    if (!inv) return null;
  }

  const beta = inv.map((row) => row.reduce((acc, v, idx) => acc + v * Xty[idx], 0));
  const preds = X.map((row) => row.reduce((acc, v, idx) => acc + v * beta[idx], 0));
  const residuals = y.map((yi, i) => yi - preds[i]);

  const meanY = y.reduce((a, b) => a + b, 0) / n;
  const sse = residuals.reduce((a, e) => a + e * e, 0);
  const sst = y.reduce((a, yi) => a + Math.pow(yi - meanY, 2), 0);
  const r2 = sst > 0 ? 1 - sse / sst : 0;
  const df = Math.max(1, n - p);
  const adjR2 = n > p && sst > 0 ? 1 - ((1 - r2) * (n - 1)) / (n - p) : r2;
  const mse = sse / n;
  const rmse = Math.sqrt(mse);
  const mae = residuals.reduce((a, e) => a + Math.abs(e), 0) / n;
  const sigma2 = sse / df;

  return { beta, xtxInv: inv, r2, adjR2, mae, mse, rmse, sigma2, preds, residuals };
}

export function trainLinearRegressionModel(params: {
  dataset: DatasetState;
  nombre: string;
  targetY: string;
  predictorsX: string[];
  includeIntercept: boolean;
  splitMode: 'aleatorio' | 'cronologico';
  trainPct: number;
  seed: number;
}): { model: RegressionModelResult | null; error: string | null } {
  const { dataset, nombre, targetY, predictorsX, includeIntercept, splitMode, trainPct, seed } =
    params;

  if (!targetY || predictorsX.length === 0) {
    return { model: null, error: 'Seleccione una variable dependiente (Y) y al menos una independiente (X).' };
  }
  if (predictorsX.includes(targetY)) {
    return { model: null, error: 'La variable dependiente (Y) no puede estar incluida dentro de las independientes (X).' };
  }

  // Filtrar registros completos
  const validRows = dataset.rows.filter((r) => {
    const yv = r[targetY];
    if (typeof yv !== 'number' || !Number.isFinite(yv)) return false;
    return predictorsX.every((xCol) => typeof r[xCol] === 'number' && Number.isFinite(r[xCol] as number));
  });

  if (validRows.length < predictorsX.length + 8) {
    return {
      model: null,
      error: `Registros válidos insuficientes (${validRows.length}). Se requieren al menos ${predictorsX.length + 8} observaciones completas.`,
    };
  }

  // Ordenar o mezclar con semilla
  let orderedRows = [...validRows];
  if (splitMode === 'cronologico') {
    const dateCol = dataset.columns.find((c) => c.manualType === 'fecha')?.name;
    if (dateCol) {
      orderedRows.sort((a, b) => String(a[dateCol] ?? '').localeCompare(String(b[dateCol] ?? '')));
    }
  } else {
    const rand = mulberry32(seed);
    for (let i = orderedRows.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [orderedRows[i], orderedRows[j]] = [orderedRows[j], orderedRows[i]];
    }
  }

  const splitIdx = Math.max(
    predictorsX.length + 3,
    Math.min(orderedRows.length - 3, Math.round(orderedRows.length * (trainPct / 100)))
  );
  const trainRows = orderedRows.slice(0, splitIdx);
  const testRows = orderedRows.slice(splitIdx);

  const buildX = (rows: typeof validRows) =>
    rows.map((r) => {
      const xs = predictorsX.map((c) => Number(r[c]));
      return includeIntercept ? [1, ...xs] : xs;
    });

  const XTrain = buildX(trainRows);
  const yTrain = trainRows.map((r) => Number(r[targetY]));
  const XTest = buildX(testRows);
  const yTest = testRows.map((r) => Number(r[targetY]));

  const fit = fitOls(XTrain, yTrain);
  if (!fit) {
    return {
      model: null,
      error: 'No fue posible ajustar la matriz OLS (posible colinealidad exacta o varianza cero).',
    };
  }

  // Calcular VIF para cada predictor si hay >1 predictor
  const vifs: (number | null)[] = predictorsX.map((_, idx) => {
    if (predictorsX.length === 1) return 1.0;
    const targetCol = predictorsX[idx];
    const otherCols = predictorsX.filter((_, j) => j !== idx);
    const Xv = trainRows.map((r) => [1, ...otherCols.map((c) => Number(r[c]))]);
    const yv = trainRows.map((r) => Number(r[targetCol]));
    const subFit = fitOls(Xv, yv);
    if (!subFit || subFit.r2 >= 0.9999) return 999;
    return Number((1 / (1 - subFit.r2)).toFixed(2));
  });

  const df = Math.max(1, trainRows.length - XTrain[0].length);
  const tCrit = 1.98; // ~95% confianza

  const buildCoef = (name: string, idx: number, vif: number | null): PredictorCoefficient => {
    const estimate = fit.beta[idx];
    const stdError = Math.sqrt(Math.max(0, fit.sigma2 * fit.xtxInv[idx][idx]));
    const tStat = stdError > 0 ? estimate / stdError : 0;
    const pValue = approxTwoTailedPValue(Math.abs(tStat), df);
    return {
      variable: name,
      estimate,
      stdError,
      tStat,
      pValue,
      ciLower: estimate - tCrit * stdError,
      ciUpper: estimate + tCrit * stdError,
      vif,
    };
  };

  const intercept = includeIntercept ? buildCoef('Intercepto', 0, null) : null;
  const offset = includeIntercept ? 1 : 0;
  const coefficients = predictorsX.map((col, idx) =>
    buildCoef(col, idx + offset, vifs[idx])
  );

  // Evaluación en Test
  const testPreds = XTest.map((row) => row.reduce((acc, v, i) => acc + v * fit.beta[i], 0));
  const testResiduals = yTest.map((yi, i) => yi - testPreds[i]);
  const meanYTest = yTest.reduce((a, b) => a + b, 0) / yTest.length;
  const sseTest = testResiduals.reduce((a, e) => a + e * e, 0);
  const sstTest = yTest.reduce((a, yi) => a + Math.pow(yi - meanYTest, 2), 0);
  const r2Test = sstTest > 0 ? 1 - sseTest / sstTest : 0;
  const mseTest = sseTest / testRows.length;
  const rmseTest = Math.sqrt(mseTest);
  const maeTest = testResiduals.reduce((a, e) => a + Math.abs(e), 0) / testRows.length;

  const nonZeroTest = yTest.filter((v) => Math.abs(v) > 1e-6);
  const mapeTest =
    nonZeroTest.length === yTest.length
      ? (testResiduals.reduce((acc, e, i) => acc + Math.abs(e / yTest[i]), 0) / yTest.length) *
        100
      : null;

  // Chequeo de heterocedasticidad: correlación entre |residuos| y predicciones en entrenamiento
  const absResTrain = fit.residuals.map((e) => Math.abs(e));
  const hetCorr = pearsonCorrelation(fit.preds, absResTrain);
  const heteroscedasticityAlert = Math.abs(hetCorr) > 0.35;
  const multicollinearityAlert = coefficients.some((c) => c.vif !== null && c.vif > 5);

  // Interpretación automática determinística en lenguaje de negocio
  const sortedBySig = [...coefficients].sort((a, b) => a.pValue - b.pValue);
  const sigVars = sortedBySig.filter((c) => c.pValue < 0.05);
  const topVar = sortedBySig[0];

  const capacidadExplicativa =
    fit.r2 >= 0.75
      ? `Capacidad explicativa alta (R² entrenamiento = ${(fit.r2 * 100).toFixed(1)} %, R² prueba = ${(r2Test * 100).toFixed(1)} %).`
      : fit.r2 >= 0.45
      ? `Capacidad explicativa moderada (R² entrenamiento = ${(fit.r2 * 100).toFixed(1)} %, R² prueba = ${(r2Test * 100).toFixed(1)} %).`
      : `Capacidad explicativa limitada (R² = ${(fit.r2 * 100).toFixed(1)} %); existen factores externos no capturados por estas variables.`;

  const variablesClave = sortedBySig.map((c) => {
    const dir = c.estimate >= 0 ? 'positiva' : 'negativa';
    const sigTxt = c.pValue < 0.05 ? 'estadísticamente significativa (p < 0,05)' : 'no significativa al 5 %';
    return `${c.variable}: asociación ${dir} (β = ${c.estimate.toFixed(4)}, ${sigTxt}). Por cada unidad adicional en ${c.variable}, manteniendo las demás constantes, ${targetY} varía en promedio ${c.estimate.toFixed(3)} unidades.`;
  });

  const limitaciones: string[] = [
    'Los coeficientes reflejan asociación estadística lineal en la muestra histórica y no demuestran por sí solos causalidad directa.',
  ];
  if (multicollinearityAlert) {
    limitaciones.push('Se detectó multicolinealidad relevante (VIF > 5) en al menos un predictor, lo que puede ampliar la incertidumbre de los coeficientes individuales.');
  }
  if (heteroscedasticityAlert) {
    limitaciones.push(`Posible heterocedasticidad (correlación ${hetCorr.toFixed(2)} entre magnitud del error y valor estimado); los intervalos deben interpretarse con cautela.`);
  }
  if (fit.r2 - r2Test > 0.15) {
    limitaciones.push('Brecha relevante entre R² de entrenamiento y prueba: posible sobreajuste o cambio de régimen entre particiones.');
  }

  const implicacionesNegocio: string[] = [];
  if (topVar) {
    implicacionesNegocio.push(
      `La variable con mayor peso estadístico frente a ${targetY} es ${topVar.variable} (t = ${topVar.tStat.toFixed(2)}).`
    );
  }
  implicacionesNegocio.push(
    `El error medio absoluto (MAE) fuera de muestra es de ${maeTest.toFixed(2)} unidades de ${targetY}, lo cual sirve de referencia para definir bandas conservadora y optimista.`
  );

  const model: RegressionModelResult = {
    id: `mod-${Date.now()}`,
    nombre,
    tipo: predictorsX.length === 1 ? 'simple' : 'multiple',
    targetY,
    predictorsX,
    includeIntercept,
    splitMode,
    trainPct,
    seed,
    nTotal: orderedRows.length,
    nTrain: trainRows.length,
    nTest: testRows.length,
    coefficients,
    intercept,
    r2Train: fit.r2,
    adjR2Train: fit.adjR2,
    maeTrain: fit.mae,
    mseTrain: fit.mse,
    rmseTrain: fit.rmse,
    r2Test,
    maeTest,
    mseTest,
    rmseTest,
    mapeTest,
    heteroscedasticityCorr: hetCorr,
    heteroscedasticityAlert,
    multicollinearityAlert,
    residualStdError: Math.sqrt(fit.sigma2),
    trainPoints: yTrain.map((actual, i) => ({
      index: i + 1,
      actual,
      predicted: fit.preds[i],
      residual: fit.residuals[i],
    })),
    testPoints: yTest.map((actual, i) => ({
      index: i + 1,
      actual,
      predicted: testPreds[i],
      residual: testResiduals[i],
    })),
    interpretacionNegocio: {
      resumenEjecutivo: `Modelo ${predictorsX.length === 1 ? 'lineal simple' : 'lineal múltiple'} entrenado sobre ${trainRows.length} registros y validado en ${testRows.length} observaciones (${sigVars.length} de ${coefficients.length} predictores significativos).`,
      capacidadExplicativa,
      variablesClave,
      confiabilidad:
        r2Test >= 0.6 && !multicollinearityAlert
          ? 'Confiabilidad adecuada para estimación operativa dentro del rango histórico observado.'
          : 'Confiabilidad moderada o condicionada; evitar extrapolaciones fuera del rango histórico observado.',
      limitaciones,
      implicacionesNegocio,
    },
    createdAt: new Date().toISOString(),
  };

  return { model, error: null };
}

export function predictWithModel(
  model: RegressionModelResult,
  inputs: Record<string, number>,
  dataset: DatasetState
): { predictedY: number; piLower: number; piUpper: number; fueraDeRango: boolean } {
  let yHat = model.intercept ? model.intercept.estimate : 0;
  let fueraDeRango = false;

  model.coefficients.forEach((c) => {
    const val = inputs[c.variable] ?? 0;
    yHat += c.estimate * val;

    const colVals = dataset.rows
      .map((r) => r[c.variable])
      .filter((v) => typeof v === 'number') as number[];
    if (colVals.length > 0) {
      const min = Math.min(...colVals);
      const max = Math.max(...colVals);
      if (val < min || val > max) fueraDeRango = true;
    }
  });

  // Intervalo de predicción aproximado al 95 %: ± 1.96 * RMSE_test * sqrt(1 + 1/n)
  const margin = 1.96 * model.rmseTest * Math.sqrt(1 + 1 / Math.max(10, model.nTrain));
  return {
    predictedY: yHat,
    piLower: yHat - margin,
    piUpper: yHat + margin,
    fueraDeRango,
  };
}
