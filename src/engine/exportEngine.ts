import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  BaselineIndicator,
  CalibrationAssumptionItem,
  ConsistencyTestResult,
  DatasetState,
  DescriptiveStats,
  MethodologyConfig,
  PredictionRecord,
  RegressionModelResult,
  ScenarioId,
  ScenarioOutput,
  SectorConfig,
  ValidationReport,
} from '../types/proyecciones';
import { formatCOP, formatCOPM, formatNumber, formatPct } from './financialEngine';

export interface PdfSectionOption {
  id: string;
  numero: number;
  titulo: string;
  enabled: boolean;
}

export const DEFAULT_PDF_SECTIONS: PdfSectionOption[] = [
  { id: 'portada', numero: 1, titulo: 'Portada ejecutiva', enabled: true },
  { id: 'objetivo', numero: 2, titulo: 'Objetivo del análisis', enabled: true },
  { id: 'dataset', numero: 3, titulo: 'Descripción de la base de datos', enabled: true },
  { id: 'linea_base', numero: 4, titulo: 'Línea base histórica', enabled: true },
  { id: 'metodologia', numero: 5, titulo: 'Metodología financiera y analítica', enabled: true },
  { id: 'variables', numero: 6, titulo: 'Variables utilizadas', enabled: true },
  { id: 'descriptiva', numero: 7, titulo: 'Estadística descriptiva', enabled: true },
  { id: 'correlaciones', numero: 8, titulo: 'Correlaciones', enabled: true },
  { id: 'modelos', numero: 9, titulo: 'Modelos estadísticos', enabled: true },
  { id: 'metricas', numero: 10, titulo: 'Métricas de evaluación', enabled: true },
  { id: 'predicciones', numero: 11, titulo: 'Predicciones', enabled: true },
  { id: 'modelo_negocio', numero: 12, titulo: 'Modelo de negocio (TAM, SAM, SOM, Adopción)', enabled: true },
  { id: 'supuestos', numero: 13, titulo: 'Supuestos configurados', enabled: true },
  { id: 'formulas', numero: 14, titulo: 'Fórmulas financieras', enabled: true },
  { id: 'comerciales', numero: 15, titulo: 'Proyecciones comerciales', enabled: true },
  { id: 'comparacion', numero: 16, titulo: 'Comparación de los tres escenarios', enabled: true },
  { id: 'ingresos', numero: 17, titulo: 'Ingresos efectivos y margen de contribución', enabled: true },
  { id: 'roi', numero: 18, titulo: 'ROI acumulado', enabled: true },
  { id: 'vpn', numero: 19, titulo: 'Valor Presente Neto (VPN)', enabled: true },
  { id: 'payback', numero: 20, titulo: 'Payback y flujo acumulado', enabled: true },
  { id: 'sensibilidad', numero: 21, titulo: 'Análisis de sensibilidad y validación', enabled: true },
  { id: 'conclusiones', numero: 22, titulo: 'Conclusiones y recomendaciones', enabled: true },
];

export function exportExecutivePdf(params: {
  sections: PdfSectionOption[];
  sector: SectorConfig;
  methodology: MethodologyConfig;
  outputs: Record<ScenarioId, ScenarioOutput>;
  validation: ValidationReport;
  consistencyTests: ConsistencyTestResult[];
  dataset: DatasetState;
  baseline: BaselineIndicator[];
  calibration: CalibrationAssumptionItem[];
  descriptiveStats: DescriptiveStats[];
  topCorrelations: { a: string; b: string; r: number }[];
  models: RegressionModelResult[];
  predictions: PredictionRecord[];
}): void {
  const {
    sections,
    sector,
    methodology,
    outputs,
    validation,
    consistencyTests,
    dataset,
    baseline,
    calibration,
    descriptiveStats,
    topCorrelations,
    models,
    predictions,
  } = params;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxW = pageW - margin * 2;
  let y = margin;

  const enabled = new Set(sections.filter((s) => s.enabled).map((s) => s.id));

  const addHeaderFooter = (isCover = false) => {
    if (isCover) return;
    doc.setDrawColor(38, 59, 84);
    doc.line(margin, 32, pageW - margin, 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(0, 114, 206);
    doc.text('PROYECCIONES · MODELACIÓN ANALÍTICA Y FINANCIERA', margin, 24);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 138, 160);
    doc.text(`${sector.empresa} (${sector.pais})`, pageW - margin, 24, { align: 'right' });

    doc.setFontSize(8);
    doc.text(
      `Documento ejecutivo generado el ${new Date().toLocaleDateString('es-CO')} · Metodología: ${methodology.horizonteAnos} años, tasa ${methodology.tasaDescuentoAnual} %`,
      margin,
      pageH - 22
    );
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 48) {
      doc.addPage();
      addHeaderFooter(false);
      y = 54;
    }
  };

  const addSectionTitle = (num: number, title: string) => {
    ensureSpace(44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(0, 85, 164);
    doc.text(`${num}. ${title}`, margin, y);
    y += 6;
    doc.setDrawColor(0, 184, 199);
    doc.setLineWidth(1.2);
    doc.line(margin, y, margin + 52, y);
    doc.setLineWidth(0.5);
    y += 16;
  };

  const addParagraph = (text: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(35, 48, 68);
    const lines = doc.splitTextToSize(text, maxW);
    lines.forEach((line: string) => {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 13;
    });
    y += 4;
  };

  const addKeyValueRow = (label: string, value: string) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(50, 65, 85);
    doc.text(label, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(11, 18, 32);
    doc.text(value, margin + 210, y);
    y += 15;
  };

  // 1. PORTADA
  if (enabled.has('portada')) {
    doc.setFillColor(11, 18, 32);
    doc.rect(0, 0, pageW, pageH, 'F');
    doc.setFillColor(0, 85, 164);
    doc.rect(0, 0, 14, pageH, 'F');
    doc.setFillColor(0, 184, 199);
    doc.rect(margin, 150, 72, 4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(30);
    doc.setTextColor(245, 248, 252);
    doc.text('PROYECCIONES', margin, 200);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(14);
    doc.setTextColor(169, 184, 202);
    doc.text(
      'Informe Ejecutivo de Modelación Analítica, Business Case y Simulación Financiera',
      margin,
      230,
      { maxWidth: maxW }
    );

    doc.setDrawColor(38, 59, 84);
    doc.line(margin, 290, pageW - margin, 290);

    doc.setFontSize(10.5);
    doc.setTextColor(245, 248, 252);
    doc.text(`Organización: ${sector.empresa} — ${sector.pais}`, margin, 325);
    doc.text(`Sector: ${sector.sector}`, margin, 345);
    doc.text(`Industria: ${sector.industria}`, margin, 365, { maxWidth: maxW });
    doc.text(
      `Horizonte de evaluación: ${methodology.horizonteAnos} años · Tasa de descuento: ${methodology.tasaDescuentoAnual} % anual`,
      margin,
      395
    );
    doc.text(
      `Validación modelo original: ${validation.esModeloOriginalValido ? 'VERIFICADO (ROI -5,0 %, Payback Mes 51)' : 'MODIFICADO RESPECTO AL ORIGINAL'}`,
      margin,
      415
    );

    // Resumen ejecutivo en portada
    doc.setFillColor(23, 38, 59);
    doc.roundedRect(margin, 465, maxW, 130, 4, 4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(0, 184, 199);
    doc.text('SÍNTESIS COMPARATIVA DE ESCENARIOS', margin + 16, 490);

    const colW = (maxW - 32) / 3;
    (['conservador', 'base', 'optimista'] as ScenarioId[]).forEach((sid, idx) => {
      const out = outputs[sid];
      const cx = margin + 16 + idx * colW;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(245, 248, 252);
      doc.text(out.nombre.toUpperCase(), cx, 514);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(169, 184, 202);
      doc.text(`Ingresos: ${formatCOPM(out.ingresosTotalesM, 0)}`, cx, 534);
      doc.text(`ROI (${methodology.horizonteAnos}a): ${formatPct(out.roiPct, 1)}`, cx, 550);
      doc.text(`VPN: ${formatCOPM(out.vpnM, 1)}`, cx, 566);
      doc.text(`Payback: ${out.paybackTexto}`, cx, 582);
    });

    doc.setFontSize(9);
    doc.setTextColor(169, 184, 202);
    doc.text(`Fecha de emisión: ${new Date().toLocaleString('es-CO')}`, margin, pageH - 48);

    doc.addPage();
    addHeaderFooter(false);
    y = 54;
  } else {
    addHeaderFooter(false);
  }

  // 2. OBJETIVO
  if (enabled.has('objetivo')) {
    addSectionTitle(2, 'Objetivo del análisis');
    addParagraph(
      `Evaluar la viabilidad comercial, operativa y financiera de la iniciativa de negocio para ${sector.empresa} (${sector.pais}), conectando la línea base histórica transaccional, modelos estadísticos predictivos y simulación financiera bajo tres escenarios (Conservador, Base y Optimista).`
    );
  }

  // 3. BASE DE DATOS
  if (enabled.has('dataset')) {
    addSectionTitle(3, 'Descripción de la base de datos');
    addKeyValueRow('Archivo activo', dataset.name);
    addKeyValueRow(
      'Origen',
      dataset.isSimulation ? 'Simulación demostrativa Credibanco' : 'Archivo cargado por usuario'
    );
    addKeyValueRow('Registros / Columnas', `${dataset.rows.length} filas · ${dataset.columns.length} variables`);
    addKeyValueRow('Duplicados detectados', String(dataset.duplicateRows));
  }

  // 4. LÍNEA BASE HISTÓRICA
  if (enabled.has('linea_base')) {
    addSectionTitle(4, 'Línea base histórica y calibración S4 / S5 / S6');
    baseline.forEach((b) => {
      addKeyValueRow(
        b.nombre,
        `${b.valorHistorico !== null ? formatNumber(b.valorHistorico, 2) : 'N/D'} ${b.unidad} (${b.calidadDisponibilidad})`
      );
    });
    calibration.forEach((c) => {
      addParagraph(
        `${c.codigo} (${c.nombre}): Original = ${formatNumber(c.supuestoOriginal, 2)} ${c.unidad} | Histórico = ${c.valorHistorico !== null ? formatNumber(c.valorHistorico, 2) : 'N/D'} | Aplicado = ${formatNumber(c.valorAplicado, 2)} ${c.unidad} [${c.estado}]`
      );
    });
  }

  // 5. METODOLOGÍA
  if (enabled.has('metodologia')) {
    addSectionTitle(5, 'Metodología financiera obligatoria');
    addKeyValueRow('Horizonte de evaluación', `${methodology.horizonteAnos} años`);
    addKeyValueRow('Tasa de descuento anual (VPN)', `${methodology.tasaDescuentoAnual} %`);
    addKeyValueRow(
      'ROI acumulado',
      methodology.roiDescontado ? 'Con flujos descontados' : 'Sin descontar flujos (Referencia)'
    );
    addKeyValueRow(
      'Payback',
      methodology.paybackMensualInterpolado
        ? 'Cálculo mensual con flujo anual uniforme e interpolación'
        : 'Años completos'
    );
  }

  // 6. VARIABLES
  if (enabled.has('variables')) {
    addSectionTitle(6, 'Variables utilizadas en el análisis');
    addParagraph(
      `Variables activas del dataset: ${dataset.columns
        .filter((c) => c.included)
        .map((c) => c.name)
        .join(', ')}.`
    );
  }

  // 7. ESTADÍSTICA DESCRIPTIVA
  if (enabled.has('descriptiva') && descriptiveStats.length > 0) {
    addSectionTitle(7, 'Estadística descriptiva');
    descriptiveStats.slice(0, 8).forEach((s) => {
      addParagraph(
        `${s.column} (n=${s.count}): Media=${formatNumber(s.mean, 2)}, Mediana=${formatNumber(s.median, 2)}, DE=${formatNumber(s.stdDev, 2)}, Mín=${formatNumber(s.min, 2)}, Máx=${formatNumber(s.max, 2)}.`
      );
    });
  }

  // 8. CORRELACIONES
  if (enabled.has('correlaciones') && topCorrelations.length > 0) {
    addSectionTitle(8, 'Correlaciones principales (Nota: correlación ≠ causalidad)');
    topCorrelations.slice(0, 8).forEach((c) => {
      addParagraph(`${c.a} ↔ ${c.b}: r = ${c.r.toFixed(3)}`);
    });
  }

  // 9 & 10. MODELOS Y MÉTRICAS
  if (enabled.has('modelos') || enabled.has('metricas')) {
    addSectionTitle(9, 'Modelos estadísticos y métricas de evaluación');
    if (models.length === 0) {
      addParagraph('No se han entrenado modelos de regresión en la sesión actual.');
    } else {
      models.forEach((m) => {
        addParagraph(
          `${m.nombre} (${m.tipo === 'simple' ? 'Regresión Simple' : 'Regresión Múltiple'}): Y = ${m.targetY} ~ ${m.predictorsX.join(' + ')} | R² Prueba=${(m.r2Test * 100).toFixed(1)} %, RMSE=${m.rmseTest.toFixed(2)}, MAE=${m.maeTest.toFixed(2)}.`,
          true
        );
        addParagraph(m.interpretacionNegocio.capacidadExplicativa);
      });
    }
  }

  // 11. PREDICCIONES
  if (enabled.has('predicciones')) {
    addSectionTitle(11, 'Predicciones generadas');
    if (predictions.length === 0) {
      addParagraph('No hay predicciones puntuales guardadas en esta sesión.');
    } else {
      predictions.slice(0, 8).forEach((p) => {
        addParagraph(
          `${p.modeloNombre}: ${p.targetY} estimado = ${formatNumber(p.predictedY, 2)} (IC 95 %: [${formatNumber(p.piLower, 2)}, ${formatNumber(p.piUpper, 2)}])`
        );
      });
    }
  }

  // 12. MODELO DE NEGOCIO
  if (enabled.has('modelo_negocio')) {
    addSectionTitle(12, 'Modelo de negocio: TAM, SAM, SOM y Adopción');
    const b = outputs.base;
    addKeyValueRow('TAM (Mercado total)', `${formatNumber(b.tam)} comercios`);
    addKeyValueRow('SAM (Mercado disponible)', `${formatNumber(b.sam)} comercios (${b.assumptions.samPct} % TAM)`);
    addKeyValueRow('SOM (Mercado capturable)', `${formatNumber(b.som)} comercios (${b.assumptions.somPct} % SAM)`);
    addKeyValueRow(
      'Comercios activos (Año final Base)',
      `${formatNumber(b.clientesActivosHorizonte)} comercios (${b.assumptions.tasaAdopcion} % adopción SOM)`
    );
  }

  // 13 & 14. SUPUESTOS Y FÓRMULAS
  if (enabled.has('supuestos') || enabled.has('formulas')) {
    addSectionTitle(13, 'Supuestos clave y fórmulas auditables');
    addParagraph('ROI = [(Beneficios netos acumulados 4 años - I₀) / I₀] × 100');
    addParagraph('VPN = -I₀ + Σ [FCₜ / (1 + 0,12)ᵗ]');
    addParagraph('Ingresos Credibanco = Transacciones aprobadas × Ticket promedio × Tasa de ingreso efectivo');
    addParagraph('Margen de contribución = Ingresos Credibanco - Costos variables');
  }

  // 15, 16, 17, 18, 19, 20. RESULTADOS Y COMPARACIÓN DE ESCENARIOS
  if (
    enabled.has('comerciales') ||
    enabled.has('comparacion') ||
    enabled.has('ingresos') ||
    enabled.has('roi') ||
    enabled.has('vpn') ||
    enabled.has('payback')
  ) {
    addSectionTitle(16, 'Comparación integral de los tres escenarios');
    (['conservador', 'base', 'optimista'] as ScenarioId[]).forEach((sid) => {
      const o = outputs[sid];
      addParagraph(
        `${o.nombre}: Ticket ${formatCOP(o.assumptions.ticketPromedio)} · Adopción ${o.assumptions.tasaAdopcion} % · GMV ${formatCOPM(o.valorTransaccionadoTotalM, 0)} · Ingresos ${formatCOPM(o.ingresosTotalesM, 1)} · Margen ${formatCOPM(o.margenContribucionTotalM, 1)} · ROI ${formatPct(o.roiPct, 2)} · VPN ${formatCOPM(o.vpnM, 2)} · Payback ${o.paybackTexto}`
      );
    });
  }

  // 21. VALIDACIÓN Y SENSIBILIDAD
  if (enabled.has('sensibilidad')) {
    addSectionTitle(21, 'Validación del modelo original y pruebas de consistencia');
    addParagraph(validation.resumenDiagnostico);
    validation.comparaciones.forEach((c) => {
      addKeyValueRow(
        c.indicador,
        `Doc: ${c.valorDocumento} ${c.unidad} | App: ${c.valorCalculado} ${c.unidad} | Dif: ${c.diferenciaAbsoluta} ${c.unidad}`
      );
    });
    const passedCount = consistencyTests.filter((t) => t.estado === 'aprobado').length;
    addParagraph(`Pruebas automáticas de consistencia: ${passedCount}/${consistencyTests.length} aprobadas.`);
  }

  // 22. CONCLUSIONES
  if (enabled.has('conclusiones')) {
    addSectionTitle(22, 'Conclusiones y recomendaciones ejecutivas');
    addParagraph(
      `Bajo los supuestos del escenario Base de referencia, la iniciativa alcanza ${formatNumber(outputs.base.clientesActivosHorizonte)} comercios activos al cierre del horizonte de ${methodology.horizonteAnos} años, generando ${formatCOPM(outputs.base.ingresosTotalesM, 1)} en ingresos efectivos de Credibanco, con un ROI acumulado de ${formatPct(outputs.base.roiPct, 2)} y recuperación de inversión en ${outputs.base.paybackTexto}.`
    );
    addParagraph(
      `La viabilidad financiera depende críticamente de la tasa de adopción sobre el SOM, el ticket promedio y el margen de contribución sobre ingresos. Un desplazamiento hacia el escenario Optimista eleva el VPN a ${formatCOPM(outputs.optimista.vpnM, 1)} y el ROI a ${formatPct(outputs.optimista.roiPct, 1)}.`
    );
  }

  doc.save(`PROYECCIONES_Credibanco_Informe_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportScenariosToExcel(
  outputs: Record<ScenarioId, ScenarioOutput>,
  methodology: MethodologyConfig
): void {
  const wb = XLSX.utils.book_new();

  // Hoja 1: Matriz comparativa
  const summaryRows = [
    {
      Indicador: 'Ticket promedio (COP)',
      Conservador: outputs.conservador.assumptions.ticketPromedio,
      Base: outputs.base.assumptions.ticketPromedio,
      Optimista: outputs.optimista.assumptions.ticketPromedio,
    },
    {
      Indicador: 'Tasa de adopción (% SOM)',
      Conservador: outputs.conservador.assumptions.tasaAdopcion,
      Base: outputs.base.assumptions.tasaAdopcion,
      Optimista: outputs.optimista.assumptions.tasaAdopcion,
    },
    {
      Indicador: 'Margen de contribución (% ingreso)',
      Conservador: outputs.conservador.assumptions.margenContribucionPct,
      Base: outputs.base.assumptions.margenContribucionPct,
      Optimista: outputs.optimista.assumptions.margenContribucionPct,
    },
    {
      Indicador: 'Comercios activos (Año final)',
      Conservador: Math.round(outputs.conservador.clientesActivosHorizonte),
      Base: Math.round(outputs.base.clientesActivosHorizonte),
      Optimista: Math.round(outputs.optimista.clientesActivosHorizonte),
    },
    {
      Indicador: 'Valor transaccionado GMV (M COP)',
      Conservador: Number(outputs.conservador.valorTransaccionadoTotalM.toFixed(2)),
      Base: Number(outputs.base.valorTransaccionadoTotalM.toFixed(2)),
      Optimista: Number(outputs.optimista.valorTransaccionadoTotalM.toFixed(2)),
    },
    {
      Indicador: 'Ingresos Credibanco (M COP)',
      Conservador: Number(outputs.conservador.ingresosTotalesM.toFixed(2)),
      Base: Number(outputs.base.ingresosTotalesM.toFixed(2)),
      Optimista: Number(outputs.optimista.ingresosTotalesM.toFixed(2)),
    },
    {
      Indicador: 'Margen de contribución (M COP)',
      Conservador: Number(outputs.conservador.margenContribucionTotalM.toFixed(2)),
      Base: Number(outputs.base.margenContribucionTotalM.toFixed(2)),
      Optimista: Number(outputs.optimista.margenContribucionTotalM.toFixed(2)),
    },
    {
      Indicador: `Flujo operativo acumulado ${methodology.horizonteAnos} años (M COP)`,
      Conservador: Number(outputs.conservador.beneficioNetoOperativoTotalM.toFixed(2)),
      Base: Number(outputs.base.beneficioNetoOperativoTotalM.toFixed(2)),
      Optimista: Number(outputs.optimista.beneficioNetoOperativoTotalM.toFixed(2)),
    },
    {
      Indicador: `ROI acumulado ${methodology.horizonteAnos} años (%)`,
      Conservador: Number(outputs.conservador.roiPct.toFixed(2)),
      Base: Number(outputs.base.roiPct.toFixed(2)),
      Optimista: Number(outputs.optimista.roiPct.toFixed(2)),
    },
    {
      Indicador: `VPN al ${methodology.tasaDescuentoAnual} % (M COP)`,
      Conservador: Number(outputs.conservador.vpnM.toFixed(2)),
      Base: Number(outputs.base.vpnM.toFixed(2)),
      Optimista: Number(outputs.optimista.vpnM.toFixed(2)),
    },
    {
      Indicador: 'Payback (Mes)',
      Conservador: outputs.conservador.paybackTexto,
      Base: outputs.base.paybackTexto,
      Optimista: outputs.optimista.paybackTexto,
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Matriz_Escenarios');

  // Hoja 2: Flujos anuales por escenario
  (['conservador', 'base', 'optimista'] as ScenarioId[]).forEach((sid) => {
    const rows = outputs[sid].anual.map((y) => ({
      Ano: `Año ${y.ano}`,
      Comercios_Activos: Math.round(y.clientesActivos),
      Tx_Aprobadas: Math.round(y.transaccionesAprobadas),
      GMV_M_COP: Number(y.valorTransaccionadoM.toFixed(2)),
      Ingresos_Credibanco_M_COP: Number(y.ingresosCredibancoM.toFixed(2)),
      Costos_Variables_M_COP: Number(y.costosVariablesM.toFixed(2)),
      Margen_Contribucion_M_COP: Number(y.margenContribucionM.toFixed(2)),
      Costos_Fijos_M_COP: Number(y.costosFijosM.toFixed(2)),
      Flujo_Caja_Operativo_M_COP: Number(y.flujoCajaOperativoM.toFixed(2)),
      Flujo_Descontado_M_COP: Number(y.flujoCajaDescontadoM.toFixed(2)),
      Flujo_Acumulado_M_COP: Number(y.flujoAcumuladoM.toFixed(2)),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), `Flujo_${outputs[sid].nombre}`);
  });

  XLSX.writeFile(wb, `PROYECCIONES_Escenarios_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportDatasetToCsv(dataset: DatasetState): void {
  const ws = XLSX.utils.json_to_sheet(dataset.rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `procesado_${dataset.name.replace(/\.(xlsx|csv)$/i, '')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportJsonDownload(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSvgAsPng(svgElement: SVGSVGElement | null, filename: string): void {
  if (!svgElement) return;
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svgElement);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const rect = svgElement.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(800, rect.width * 2);
    canvas.height = Math.max(420, rect.height * 2);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = filename;
      a.click();
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}
