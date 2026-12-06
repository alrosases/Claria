import React, { useState } from 'react';
import {
  Building2,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Settings,
} from 'lucide-react';
import {
  BaselineIndicator,
  CalibrationAssumptionItem,
  ConsistencyTestResult,
  DatasetState,
  MethodologyConfig,
  PredictionRecord,
  RegressionModelResult,
  ScenarioId,
  ScenarioOutput,
  SectorConfig,
  ValidationReport,
} from '../types/proyecciones';
import { DEFAULT_METHODOLOGY, SECTOR_TEMPLATES } from '../data/credibancoDefaults';
import {
  DEFAULT_PDF_SECTIONS,
  PdfSectionOption,
  exportDatasetToCsv,
  exportExecutivePdf,
  exportJsonDownload,
  exportScenariosToExcel,
} from '../engine/exportEngine';
import {
  computeCorrelationMatrix,
  computeDescriptiveStats,
} from '../engine/statisticsEngine';
import { getEquivalentMonthlyRate } from '../engine/financialEngine';

interface InformesConfiguracionViewProps {
  mode: 'informes' | 'configuracion';
  sector: SectorConfig;
  methodology: MethodologyConfig;
  outputs: Record<ScenarioId, ScenarioOutput>;
  validation: ValidationReport;
  consistencyTests: ConsistencyTestResult[];
  dataset: DatasetState;
  baseline: BaselineIndicator[];
  calibration: CalibrationAssumptionItem[];
  models: RegressionModelResult[];
  predictions: PredictionRecord[];
  onUpdateMethodology: (patch: Partial<MethodologyConfig>) => void;
  onRestoreMethodology: () => void;
  onUpdateSector: (patch: Partial<SectorConfig>) => void;
}

export const InformesConfiguracionView: React.FC<InformesConfiguracionViewProps> = ({
  mode,
  sector,
  methodology,
  outputs,
  validation,
  consistencyTests,
  dataset,
  baseline,
  calibration,
  models,
  predictions,
  onUpdateMethodology,
  onRestoreMethodology,
  onUpdateSector,
}) => {
  const [pdfSections, setPdfSections] = useState<PdfSectionOption[]>(DEFAULT_PDF_SECTIONS);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const toggleSection = (id: string) => {
    setPdfSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const handleExportPdf = () => {
    const numCols = dataset.columns
      .filter(
        (c) =>
          c.included &&
          (c.manualType === 'numerica_continua' || c.manualType === 'numerica_discreta')
      )
      .map((c) => c.name);

    const descriptiveStats = numCols
      .slice(0, 10)
      .map((c) => computeDescriptiveStats(dataset, c))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    const corrCols = numCols.slice(0, 8);
    const matrix = computeCorrelationMatrix(dataset, corrCols, 'pearson');
    const topCorrelations: { a: string; b: string; r: number }[] = [];
    for (let i = 0; i < corrCols.length; i++) {
      for (let j = i + 1; j < corrCols.length; j++) {
        topCorrelations.push({ a: corrCols[i], b: corrCols[j], r: matrix[i][j] });
      }
    }
    topCorrelations.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));

    exportExecutivePdf({
      sections: pdfSections,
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
    });
    setExportStatus('Informe PDF corporativo generado y descargado correctamente.');
  };

  if (mode === 'informes') {
    const enabledCount = pdfSections.filter((s) => s.enabled).length;

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
          <div>
            <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
              Exportación ejecutiva y documentación del modelo
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
              Generador de informe PDF corporativo y exportación de datos
            </h2>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={enabledCount === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-display font-semibold bg-[#14E0CF] hover:bg-[#0ECBB9] disabled:opacity-40 text-[#0E1116] rounded-full cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            Exportar informe PDF ({enabledCount} secciones)
          </button>
        </div>

        {exportStatus && (
          <div className="p-3.5 rounded-[16px] bg-[#D9FBF6] border border-[#007D73]/30 text-xs font-bold text-[#0E1116]">
            {exportStatus}
          </div>
        )}

        {/* Exportaciones rápidas */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => {
              exportScenariosToExcel(outputs, methodology);
              setExportStatus('Libro Excel (.xlsx) con matriz y flujos descargado.');
            }}
            className="p-5 bg-white border border-[#DDE3E1] hover:border-[#0E1116] rounded-[24px] text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between font-display text-sm font-semibold text-[#0E1116]">
              <span>Exportar tablas a Excel</span>
              <FileSpreadsheet className="w-4 h-4 text-[#007D73]" />
            </div>
            <p className="text-xs text-[#4A5358] mt-1.5">
              Incluye matriz comparativa y hojas de flujo anual para Conservador, Base y Optimista (.xlsx).
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              exportDatasetToCsv(dataset);
              setExportStatus('Base procesada exportada en formato CSV.');
            }}
            className="p-5 bg-white border border-[#DDE3E1] hover:border-[#0E1116] rounded-[24px] text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between font-display text-sm font-semibold text-[#0E1116]">
              <span>Exportar base procesada (CSV)</span>
              <Download className="w-4 h-4 text-[#007D73]" />
            </div>
            <p className="text-xs text-[#4A5358] mt-1.5">
              Descarga los {dataset.rows.length} registros saneados y enmascarados de la sesión activa.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              exportJsonDownload('proyecciones_parametros_modelos.json', {
                generadoEn: new Date().toISOString(),
                sector,
                methodology,
                validacionOriginal: validation,
                escenarios: {
                  conservador: outputs.conservador.assumptions,
                  base: outputs.base.assumptions,
                  optimista: outputs.optimista.assumptions,
                },
                modelosEstadisticos: models.map((m) => ({
                  nombre: m.nombre,
                  targetY: m.targetY,
                  predictorsX: m.predictorsX,
                  r2Test: m.r2Test,
                  rmseTest: m.rmseTest,
                  coefficients: m.coefficients,
                })),
              });
              setExportStatus('Parámetros financieros y modelos estadísticos exportados en JSON.');
            }}
            className="p-5 bg-white border border-[#DDE3E1] hover:border-[#0E1116] rounded-[24px] text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between font-display text-sm font-semibold text-[#0E1116]">
              <span>Exportar parámetros y modelos</span>
              <FileJson className="w-4 h-4 text-[#0E1116]" />
            </div>
            <p className="text-xs text-[#4A5358] mt-1.5">
              Respaldo auditable de metodología, supuestos, validación y coeficientes OLS (.json).
            </p>
          </button>
        </div>

        {/* Selector de 22 secciones del PDF */}
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[#DDE3E1]">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                Secciones del informe ejecutivo PDF (22 capítulos configurables)
              </h3>
              <p className="text-xs text-[#4A5358]">
                Identidad corporativa Claria · Credibanco · Nota: los gráficos individuales también pueden descargarse en PNG desde cada vista.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() =>
                  setPdfSections((prev) => prev.map((s) => ({ ...s, enabled: true })))
                }
                className="text-[#007D73] font-bold hover:underline cursor-pointer"
              >
                Seleccionar todas
              </button>
              <span className="text-[#DDE3E1]">|</span>
              <button
                type="button"
                onClick={() =>
                  setPdfSections((prev) => prev.map((s) => ({ ...s, enabled: false })))
                }
                className="text-[#4A5358] hover:text-[#0E1116] cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {pdfSections.map((sec) => (
              <label
                key={sec.id}
                className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                  sec.enabled
                    ? 'bg-[#D9FBF6]/50 border-[#007D73]/40 text-[#0E1116] font-bold'
                    : 'bg-[#F6F8F7] border-[#DDE3E1] text-[#5E6A6F]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={sec.enabled}
                  onChange={() => toggleSection(sec.id)}
                  className="accent-[#007D73]"
                />
                <span>
                  <span className="font-mono font-bold text-[#007D73] mr-1.5">
                    {String(sec.numero).padStart(2, '0')}.
                  </span>
                  {sec.titulo}
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- MODO: CONFIGURACIÓN ---
  const monthlyEqPct =
    getEquivalentMonthlyRate(methodology.tasaDescuentoAnual, methodology.convencionMensual) * 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
        <div>
          <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
            Gobernanza del modelo financiero y parametrización sectorial
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
            Configuración metodológica y sector económico
          </h2>
        </div>

        <button
          type="button"
          onClick={onRestoreMethodology}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-display font-semibold bg-white border-2 border-[#0E1116] text-[#0E1116] hover:bg-[#F6F8F7] rounded-full cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restaurar metodología de referencia
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Configuración Financiera */}
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-4">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[#0E1116]">
            <Settings className="w-4 h-4 text-[#007D73]" />
            Criterios financieros obligatorios (Referencia: 4 años, VPN 12 %, ROI sin descontar)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-[#4A5358] mb-1">
                Horizonte de evaluación (años · Ref: {DEFAULT_METHODOLOGY.horizonteAnos})
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={methodology.horizonteAnos}
                onChange={(e) =>
                  onUpdateMethodology({
                    horizonteAnos: Math.max(1, Math.min(5, Number(e.target.value) || 4)),
                  })
                }
                className="w-full bg-[#F6F8F7] border border-[#DDE3E1] focus:border-[#0E1116] rounded-xl px-3 py-2 font-mono text-[#0E1116] outline-none"
              />
            </div>

            <div>
              <label className="block text-[#4A5358] mb-1">
                Tasa de descuento anual VPN (% · Ref: {DEFAULT_METHODOLOGY.tasaDescuentoAnual} %)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={methodology.tasaDescuentoAnual}
                onChange={(e) =>
                  onUpdateMethodology({
                    tasaDescuentoAnual: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full bg-[#F6F8F7] border border-[#DDE3E1] focus:border-[#0E1116] rounded-xl px-3 py-2 font-mono text-[#0E1116] outline-none"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#DDE3E1] text-xs">
            <div>
              <label className="block text-[#4A5358] mb-1">
                Convención de tasa mensual equivalente (para cálculos mensuales)
              </label>
              <select
                value={methodology.convencionMensual}
                onChange={(e) =>
                  onUpdateMethodology({
                    convencionMensual: e.target.value as MethodologyConfig['convencionMensual'],
                  })
                }
                className="w-full bg-white border border-[#DDE3E1] rounded-xl px-3 py-2 text-[#0E1116]"
              >
                <option value="equivalente_compuesta">
                  Equivalente compuesta: (1 + r_anual)^(1/12) - 1 = {monthlyEqPct.toFixed(4)} %/mes
                </option>
                <option value="nominal_lineal">
                  Nominal proporcional: r_anual / 12 = {(methodology.tasaDescuentoAnual / 12).toFixed(4)} %/mes
                </option>
              </select>
            </div>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#F6F8F7] border border-[#DDE3E1] cursor-pointer">
              <div>
                <div className="text-[#0E1116] font-bold">
                  ROI acumulado sin descontar flujos (Referencia obligatoria)
                </div>
                <div className="text-[11px] text-[#4A5358]">
                  Desactive el descuento para cumplir [(Beneficios 4a - I₀)/I₀] × 100
                </div>
              </div>
              <input
                type="checkbox"
                checked={!methodology.roiDescontado}
                onChange={(e) => onUpdateMethodology({ roiDescontado: !e.target.checked })}
                className="accent-[#007D73]"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#F6F8F7] border border-[#DDE3E1] cursor-pointer">
              <div>
                <div className="text-[#0E1116] font-bold">
                  Payback mensual con flujo uniforme e interpolación
                </div>
                <div className="text-[11px] text-[#4A5358]">
                  Evita redondear automáticamente a años completos
                </div>
              </div>
              <input
                type="checkbox"
                checked={methodology.paybackMensualInterpolado}
                onChange={(e) =>
                  onUpdateMethodology({ paybackMensualInterpolado: e.target.checked })
                }
                className="accent-[#007D73]"
              />
            </label>
          </div>
        </div>

        {/* Configuración del Sector Económico */}
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-[#0E1116]">
              <Building2 className="w-4 h-4 text-[#007D73]" />
              Sector económico e industria (editable)
            </div>
            <select
              onChange={(e) => {
                const tpl = SECTOR_TEMPLATES[e.target.value];
                if (tpl) onUpdateSector(tpl);
              }}
              defaultValue="credibanco_pagos"
              className="bg-white border border-[#DDE3E1] rounded-full px-3 py-1 text-xs text-[#0E1116]"
            >
              <option value="credibanco_pagos">Plantilla: Credibanco (Adquirencia)</option>
              <option value="retail_comercio">Plantilla: Retail y Comercio</option>
              <option value="saas_b2b">Plantilla: SaaS B2B</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[#4A5358] mb-1">Empresa</label>
              <input
                type="text"
                value={sector.empresa}
                onChange={(e) => onUpdateSector({ empresa: e.target.value })}
                className="w-full bg-[#F6F8F7] border border-[#DDE3E1] focus:border-[#0E1116] rounded-xl px-3 py-2 text-[#0E1116] outline-none"
              />
            </div>
            <div>
              <label className="block text-[#4A5358] mb-1">País</label>
              <input
                type="text"
                value={sector.pais}
                onChange={(e) => onUpdateSector({ pais: e.target.value })}
                className="w-full bg-[#F6F8F7] border border-[#DDE3E1] focus:border-[#0E1116] rounded-xl px-3 py-2 text-[#0E1116] outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[#4A5358] mb-1">Sector económico</label>
              <input
                type="text"
                value={sector.sector}
                onChange={(e) => onUpdateSector({ sector: e.target.value })}
                className="w-full bg-[#F6F8F7] border border-[#DDE3E1] focus:border-[#0E1116] rounded-xl px-3 py-2 text-[#0E1116] outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[#4A5358] mb-1">Industria</label>
              <input
                type="text"
                value={sector.industria}
                onChange={(e) => onUpdateSector({ industria: e.target.value })}
                className="w-full bg-[#F6F8F7] border border-[#DDE3E1] focus:border-[#0E1116] rounded-xl px-3 py-2 text-[#0E1116] outline-none"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#DDE3E1]">
            <div className="font-display text-xs font-semibold text-[#0E1116] mb-1.5">
              Indicadores sugeridos para el sector seleccionado
            </div>
            <div className="text-xs text-[#4A5358] space-y-1">
              {sector.indicadoresClave.map((ind) => (
                <div key={ind}>• {ind}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
