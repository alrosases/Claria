import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Database,
  Download,
  FileSpreadsheet,
  GitMerge,
  Info,
  RotateCcw,
  Shield,
  Upload,
} from 'lucide-react';
import {
  BaselineIndicator,
  CalibrationAssumptionItem,
  CalibrationLogEntry,
  DatasetState,
  VariableType,
} from '../types/proyecciones';
import { exportDatasetToCsv } from '../engine/exportEngine';
import { formatNumber } from '../engine/financialEngine';
import { joinDatasetsByKey, parseUploadedFile } from '../engine/statisticsEngine';

interface DatosLineaBaseViewProps {
  dataset: DatasetState;
  onReplaceDataset: (ds: DatasetState) => void;
  onRestoreDemoDataset: () => void;
  onUpdateColumn: (colName: string, patch: { manualType?: VariableType; included?: boolean }) => void;
  baseline: BaselineIndicator[];
  calibration: CalibrationAssumptionItem[];
  calibrationLog: CalibrationLogEntry[];
  detectedCapabilities: string[];
  onConfirmCalibrationReplace: (codigo: 'S4' | 'S5' | 'S6') => void;
  onKeepCalibrationOriginal: (codigo: 'S4' | 'S5' | 'S6') => void;
}

const VARIABLE_TYPES: { value: VariableType; label: string }[] = [
  { value: 'numerica_continua', label: 'Numérica continua' },
  { value: 'numerica_discreta', label: 'Numérica discreta' },
  { value: 'categorica_nominal', label: 'Categórica nominal' },
  { value: 'categorica_ordinal', label: 'Categórica ordinal' },
  { value: 'fecha', label: 'Fecha' },
  { value: 'binaria', label: 'Binaria' },
];

export const DatosLineaBaseView: React.FC<DatosLineaBaseViewProps> = ({
  dataset,
  onReplaceDataset,
  onRestoreDemoDataset,
  onUpdateColumn,
  baseline,
  calibration,
  calibrationLog,
  detectedCapabilities,
  onConfirmCalibrationReplace,
  onKeepCalibrationOriginal,
}) => {
  const [subTab, setSubTab] = useState<'carga' | 'linea_base' | 'cruce'>('carga');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterCol, setFilterCol] = useState('');
  const [filterVal, setFilterVal] = useState('');

  const [secondaryDs, setSecondaryDs] = useState<DatasetState | null>(null);
  const [leftKey, setLeftKey] = useState(dataset.columns[0]?.name ?? '');
  const [rightKey, setRightKey] = useState('');
  const [joinType, setJoinType] = useState<'inner' | 'left'>('left');
  const [granularityMsg, setGranularityMsg] = useState<string | null>(null);

  const [pendingConfirm, setPendingConfirm] = useState<'S4' | 'S5' | 'S6' | null>(null);

  const handlePrimaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingFile(true);
    setUploadError(null);
    try {
      const parsed = await parseUploadedFile(file);
      if (parsed.rows.length === 0) {
        setUploadError('El archivo no contiene filas válidas.');
      } else {
        onReplaceDataset(parsed);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `No se pudo procesar el archivo: ${err.message}`
          : 'Error al leer el archivo CSV o XLSX.'
      );
    } finally {
      setLoadingFile(false);
      e.target.value = '';
    }
  };

  const handleSecondaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseUploadedFile(file);
      setSecondaryDs(parsed);
      setRightKey(parsed.columns[0]?.name ?? '');
      setGranularityMsg(null);
    } catch {
      setUploadError('No se pudo leer el archivo complementario para cruce.');
    } finally {
      e.target.value = '';
    }
  };

  const executeJoin = () => {
    if (!secondaryDs || !leftKey || !rightKey) return;
    const res = joinDatasetsByKey(dataset, secondaryDs, leftKey, rightKey, joinType);
    setGranularityMsg(res.granularityWarning);
    onReplaceDataset(res.dataset);
    setSubTab('carga');
  };

  const filterOptions = useMemo(() => {
    if (!filterCol) return [];
    const set = new Set<string>();
    dataset.rows.forEach((r) => {
      const v = r[filterCol];
      if (v !== null && v !== '') set.add(String(v));
    });
    return Array.from(set).slice(0, 40);
  }, [dataset, filterCol]);

  const filteredRows = useMemo(() => {
    return dataset.rows.filter((r) => {
      if (filterCol && filterVal && String(r[filterCol] ?? '') !== filterVal) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q));
      }
      return true;
    });
  }, [dataset.rows, filterCol, filterVal, searchTerm]);

  const totalMissing = dataset.columns.reduce((acc, c) => acc + c.missingCount, 0);
  const totalOutliers = dataset.columns.reduce((acc, c) => acc + c.outlierCount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
        <div>
          <p className="text-xs font-display font-semibold uppercase tracking-[0.06em] text-[#007D73]">
            Módulo 1 · Administración de información transaccional y línea base real
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0E1116] mt-1">
            Datos históricos, calidad y calibración de supuestos (S4, S5, S6)
          </h2>
          <p className="text-xs text-[#4A5358] mt-1">
            Archivo activo: <span className="text-[#0E1116] font-bold">{dataset.name}</span> ·{' '}
            {dataset.isSimulation ? 'Simulación demostrativa Credibanco' : 'Datos cargados por usuario'} ·{' '}
            {formatNumber(dataset.rows.length)} registros × {dataset.columns.length} variables
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-display font-semibold text-[#0E1116] bg-[#14E0CF] hover:bg-[#0ECBB9] rounded-full cursor-pointer transition-colors whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            {loadingFile ? 'Procesando...' : 'Cargar CSV / Excel'}
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handlePrimaryUpload}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => exportDatasetToCsv(dataset)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-display font-semibold text-[#0E1116] bg-white hover:bg-[#F6F8F7] border-2 border-[#0E1116] rounded-full cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar CSV
          </button>

          <button
            type="button"
            onClick={onRestoreDemoDataset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4A5358] hover:text-[#0E1116] bg-white border border-[#DDE3E1] rounded-full cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Demo Credibanco
          </button>
        </div>
      </div>

      {/* Subnavegación */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#DDE3E1] rounded-full w-fit">
        {[
          { id: 'carga', label: 'Carga, tipos y calidad' },
          { id: 'linea_base', label: 'Línea base y calibración S4–S6' },
          { id: 'cruce', label: 'Cruce relacional de bases' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-4 py-1.5 text-xs font-display font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
              subTab === t.id
                ? 'bg-[#14E0CF] text-[#0E1116]'
                : 'text-[#4A5358] hover:text-[#0E1116] hover:bg-[#F6F8F7]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {uploadError && (
        <div className="p-3.5 rounded-[20px] bg-[#FFF1C2] border border-[#8A5A00]/40 text-xs text-[#8A5A00] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#8A5A00] shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* ASISTENTE DE CARGA Y PRIVACIDAD (Bento contrastado Claria) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-[#DDE3E1] rounded-[24px] p-5">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[#0E1116] mb-2">
            <Info className="w-4 h-4 text-[#007D73]" />
            Asistente de carga e identificación automática
          </div>
          <p className="text-xs text-[#4A5358] leading-relaxed">
            Se detectaron <strong className="text-[#0E1116]">{dataset.rows.length}</strong> registros,{' '}
            <strong className="text-[#0E1116]">{dataset.columns.length}</strong> variables,{' '}
            <strong className="text-[#0E1116]">{totalMissing}</strong> valores faltantes,{' '}
            <strong className="text-[#0E1116]">{dataset.duplicateRows}</strong> duplicados exactos y{' '}
            <strong className="text-[#0E1116]">{totalOutliers}</strong> valores atípicos (IQR 1,5×).
          </p>
          <div className="mt-2.5 text-xs text-[#4A5358]">
            <span className="text-[#007D73] font-bold">Indicadores calculables detectados: </span>
            {detectedCapabilities.length > 0
              ? detectedCapabilities.join(' · ')
              : 'Ningún indicador estándar de adquirencia identificado automáticamente; revise nombres de columnas.'}
          </div>
          {dataset.inconsistencyNotes.length > 0 && (
            <div className="mt-2 text-[11px] text-[#8A5A00] font-semibold">
              {dataset.inconsistencyNotes.join(' ')}
            </div>
          )}
        </div>

        <div className="bg-[#1A1F24] text-white rounded-[24px] p-5">
          <div className="flex items-center gap-2 font-display text-xs font-semibold text-[#14E0CF] mb-2">
            <Shield className="w-4 h-4 text-[#14E0CF]" />
            Privacidad y protección de datos
          </div>
          <p className="text-xs text-[#DDE3E1] leading-relaxed">
            Los números de tarjeta (PAN), documentos e identificadores sensibles son enmascarados automáticamente en memoria local del navegador. Ningún dato transaccional se envía a servidores externos.
          </p>
        </div>
      </div>

      {subTab === 'carga' && (
        <div className="space-y-6">
          {/* Administración de variables */}
          <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDE3E1] flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                Diccionario de variables y control de inclusión
              </h3>
              <span className="text-xs text-[#4A5358] font-mono tabular-nums">
                {dataset.columns.filter((c) => c.included).length} activas de {dataset.columns.length}
              </span>
            </div>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                  <tr>
                    <th className="text-left py-2.5 px-3 font-display">Incluir</th>
                    <th className="text-left py-2.5 px-3 font-display">Variable</th>
                    <th className="text-left py-2.5 px-3 font-display">Tipo detectado</th>
                    <th className="text-left py-2.5 px-3 font-display">Tipo asignado</th>
                    <th className="text-right py-2.5 px-3 font-display">Faltantes</th>
                    <th className="text-right py-2.5 px-3 font-display">Únicos</th>
                    <th className="text-right py-2.5 px-3 font-display">Atípicos</th>
                    <th className="text-left py-2.5 px-3 font-display">Muestra</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE3E1]">
                  {dataset.columns.map((col) => (
                    <tr key={col.name} className="hover:bg-[#F6F8F7]">
                      <td className="py-2 px-3">
                        <input
                          type="checkbox"
                          checked={col.included}
                          onChange={(e) =>
                            onUpdateColumn(col.name, { included: e.target.checked })
                          }
                          className="accent-[#007D73] cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono text-[#0E1116] font-semibold">
                        {col.name}
                        {col.piiMasked && (
                          <span className="ml-2 text-[10px] text-[#007D73] font-bold">(enmascarada)</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-[#4A5358]">
                        {VARIABLE_TYPES.find((t) => t.value === col.detectedType)?.label}
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={col.manualType}
                          onChange={(e) =>
                            onUpdateColumn(col.name, {
                              manualType: e.target.value as VariableType,
                            })
                          }
                          className="bg-white border border-[#DDE3E1] rounded-lg px-2 py-1 text-xs text-[#0E1116] outline-none focus:border-[#0E1116]"
                        >
                          {VARIABLE_TYPES.map((vt) => (
                            <option key={vt.value} value={vt.value}>
                              {vt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[#4A5358]">
                        {col.missingCount}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[#4A5358]">
                        {col.uniqueCount}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[#8A5A00] font-semibold">
                        {col.outlierCount}
                      </td>
                      <td className="py-2 px-3 text-[#5E6A6F] truncate max-w-[180px]">
                        {col.sampleValues.join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vista previa con filtros */}
          <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDE3E1] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-display text-sm font-semibold text-[#0E1116]">
                <FileSpreadsheet className="w-4 h-4 text-[#007D73]" />
                Vista previa filtrable ({filteredRows.length} registros)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Buscar texto o valor..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-[#F6F8F7] border border-[#DDE3E1] focus:border-[#0E1116] rounded-full px-3.5 py-1.5 text-xs text-[#0E1116] outline-none"
                />
                <select
                  value={filterCol}
                  onChange={(e) => {
                    setFilterCol(e.target.value);
                    setFilterVal('');
                  }}
                  className="bg-white border border-[#DDE3E1] rounded-full px-3 py-1.5 text-xs text-[#0E1116] outline-none"
                >
                  <option value="">Filtrar dimensión...</option>
                  {dataset.columns
                    .filter(
                      (c) =>
                        c.manualType === 'categorica_nominal' ||
                        c.manualType === 'categorica_ordinal' ||
                        c.manualType === 'fecha'
                    )
                    .map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                </select>
                {filterCol && (
                  <select
                    value={filterVal}
                    onChange={(e) => setFilterVal(e.target.value)}
                    className="bg-white border border-[#DDE3E1] rounded-full px-3 py-1.5 text-xs text-[#0E1116] outline-none"
                  >
                    <option value="">Todos los valores</option>
                    {filterOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                  <tr>
                    {dataset.columns.slice(0, 10).map((c) => (
                      <th key={c.name} className="text-left py-2.5 px-3 font-display whitespace-nowrap">
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE3E1] font-mono tabular-nums">
                  {filteredRows.slice(0, 50).map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#F6F8F7]">
                      {dataset.columns.slice(0, 10).map((c) => (
                        <td key={c.name} className="py-2 px-3 whitespace-nowrap text-[#0E1116]">
                          {row[c.name] === null || row[c.name] === undefined
                            ? '—'
                            : typeof row[c.name] === 'number'
                            ? formatNumber(row[c.name] as number, Number.isInteger(row[c.name]) ? 0 : 2)
                            : String(row[c.name])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'linea_base' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDE3E1] flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                  Línea base histórica derivada de la base activa
                </h3>
                <p className="text-xs text-[#4A5358] mt-0.5">
                  Indicadores calculados directamente sin asumir variables ausentes
                </p>
              </div>
              <Database className="w-4 h-4 text-[#007D73]" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                  <tr>
                    <th className="text-left py-2.5 px-4 font-display">Indicador</th>
                    <th className="text-right py-2.5 px-4 font-display">Valor observado</th>
                    <th className="text-left py-2.5 px-4 font-display">Periodo</th>
                    <th className="text-left py-2.5 px-4 font-display">Fórmula</th>
                    <th className="text-right py-2.5 px-4 font-display">Registros</th>
                    <th className="text-left py-2.5 px-4 font-display">Calidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE3E1]">
                  {baseline.map((b) => (
                    <tr key={b.id} className="hover:bg-[#F6F8F7]">
                      <td className="py-2.5 px-4 font-bold text-[#0E1116]">
                        {b.nombre}
                        <div className="text-[11px] text-[#5E6A6F] font-normal">{b.fuenteDato}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#0E1116] font-semibold">
                        {b.valorHistorico !== null
                          ? `${formatNumber(b.valorHistorico, 2)} ${b.unidad}`
                          : 'No disponible'}
                      </td>
                      <td className="py-2.5 px-4 text-[#4A5358]">{b.periodoReferencia}</td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-[#007D73]">
                        {b.formulaCalculo}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#4A5358]">
                        {b.registrosUtilizados}
                      </td>
                      <td
                        className={`py-2.5 px-4 font-bold ${
                          b.calidadDisponibilidad === 'Alta'
                            ? 'text-[#007D73]'
                            : b.calidadDisponibilidad === 'Media'
                            ? 'text-[#8A5A00]'
                            : 'text-[#C8372D]'
                        }`}
                      >
                        {b.calidadDisponibilidad}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-[#DDE3E1] rounded-[24px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDE3E1]">
              <h3 className="font-display text-sm font-semibold text-[#0E1116]">
                Calibración de supuestos del business case (S4, S5 y S6)
              </h3>
              <p className="text-xs text-[#4A5358] mt-0.5">
                El reemplazo de supuestos requiere confirmación explícita y recalcula los tres escenarios manteniendo sus factores relativos.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F6F8F7] text-[#4A5358] border-b border-[#DDE3E1]">
                  <tr>
                    <th className="text-left py-2.5 px-4 font-display">Supuesto</th>
                    <th className="text-right py-2.5 px-3 font-display">Original</th>
                    <th className="text-right py-2.5 px-3 font-display">Valor histórico</th>
                    <th className="text-right py-2.5 px-3 font-display">Diferencia</th>
                    <th className="text-left py-2.5 px-3 font-display">Fuente y comparabilidad</th>
                    <th className="text-left py-2.5 px-3 font-display">Estado</th>
                    <th className="text-right py-2.5 px-4 font-display">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE3E1]">
                  {calibration.map((item) => (
                    <tr key={item.codigo} className="hover:bg-[#F6F8F7]">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#0E1116]">
                          {item.codigo} · {item.nombre}
                        </div>
                        <div className="text-[11px] text-[#5E6A6F]">{item.periodo}</div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4A5358]">
                        {formatNumber(item.supuestoOriginal, 2)} {item.unidad}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0E1116] font-semibold">
                        {item.valorHistorico !== null
                          ? `${formatNumber(item.valorHistorico, 2)} ${item.unidad}`
                          : 'N/D'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#007D73] font-bold">
                        {item.diferenciaAbs !== null
                          ? `${item.diferenciaAbs >= 0 ? '+' : ''}${formatNumber(item.diferenciaAbs, 2)} (${item.diferenciaPct?.toFixed(1)} %)`
                          : '—'}
                      </td>
                      <td className="py-3 px-3 text-[#4A5358] max-w-xs">
                        <div className="truncate">{item.fuente}</div>
                        <div className="text-[11px] text-[#5E6A6F]">{item.notaComparabilidad}</div>
                      </td>
                      <td className="py-3 px-3 font-bold">
                        <span
                          className={
                            item.estado === 'Real'
                              ? 'text-[#007D73]'
                              : item.estado === 'Validado'
                              ? 'text-[#0E1116]'
                              : 'text-[#8A5A00]'
                          }
                        >
                          {item.estado}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {pendingConfirm === item.codigo ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onConfirmCalibrationReplace(item.codigo);
                                setPendingConfirm(null);
                              }}
                              className="px-3 py-1 bg-[#14E0CF] hover:bg-[#0ECBB9] text-[#0E1116] font-display font-semibold rounded-full text-[11px] cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingConfirm(null)}
                              className="px-2.5 py-1 bg-[#F6F8F7] border border-[#DDE3E1] text-[#4A5358] rounded-full text-[11px] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={!item.comparable || item.valorHistorico === null}
                              onClick={() => setPendingConfirm(item.codigo)}
                              className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-display font-semibold bg-[#14E0CF] hover:bg-[#0ECBB9] disabled:opacity-40 disabled:cursor-not-allowed text-[#0E1116] rounded-full cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              Reemplazar
                            </button>
                            <button
                              type="button"
                              onClick={() => onKeepCalibrationOriginal(item.codigo)}
                              className="px-3 py-1 text-[11px] font-semibold bg-white border border-[#DDE3E1] text-[#4A5358] hover:text-[#0E1116] hover:border-[#0E1116] rounded-full cursor-pointer"
                            >
                              Mantener
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5">
            <h4 className="font-display text-sm font-semibold text-[#0E1116] mb-2">
              Registro histórico de calibración
            </h4>
            {calibrationLog.length === 0 ? (
              <p className="text-xs text-[#5E6A6F]">
                Aún no se han confirmado reemplazos ni validaciones de supuestos en esta sesión.
              </p>
            ) : (
              <div className="divide-y divide-[#DDE3E1] text-xs">
                {calibrationLog.map((entry) => (
                  <div key={entry.id} className="py-2 flex items-center justify-between gap-4">
                    <div>
                      <span className="font-bold text-[#0E1116]">{entry.codigo}</span> ·{' '}
                      <span className="text-[#007D73] font-bold">{entry.accion}</span> ·{' '}
                      <span className="text-[#4A5358]">{entry.fuente}</span>
                    </div>
                    <div className="font-mono tabular-nums text-[#5E6A6F]">
                      {formatNumber(entry.valorAnterior, 2)} → {formatNumber(entry.valorNuevo, 2)} ·{' '}
                      {new Date(entry.fecha).toLocaleTimeString('es-CO')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'cruce' && (
        <div className="bg-white border border-[#DDE3E1] rounded-[24px] p-5 space-y-4">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[#0E1116]">
            <GitMerge className="w-4 h-4 text-[#007D73]" />
            Relacionar archivos mediante identificador común y validar granularidad
          </div>
          <p className="text-xs text-[#4A5358]">
            Cargue un archivo complementario (por ejemplo, reclamos o catálogo de comercios) para cruzarlo con <strong className="text-[#0E1116]">{dataset.name}</strong>.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-display font-semibold text-[#0E1116] bg-[#F6F8F7] border-2 border-[#0E1116] hover:bg-[#D9FBF6] rounded-full cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {secondaryDs ? `Archivo secundario: ${secondaryDs.name}` : 'Seleccionar segundo archivo (CSV/XLSX)'}
              <input type="file" accept=".csv,.xlsx,.xls" onChange={handleSecondaryUpload} className="hidden" />
            </label>
          </div>

          {secondaryDs && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2">
              <div>
                <label className="block text-xs text-[#4A5358] mb-1">Llave en base principal</label>
                <select
                  value={leftKey}
                  onChange={(e) => setLeftKey(e.target.value)}
                  className="w-full bg-white border border-[#DDE3E1] rounded-xl px-2.5 py-2 text-xs text-[#0E1116]"
                >
                  {dataset.columns.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#4A5358] mb-1">Llave en base secundaria</label>
                <select
                  value={rightKey}
                  onChange={(e) => setRightKey(e.target.value)}
                  className="w-full bg-white border border-[#DDE3E1] rounded-xl px-2.5 py-2 text-xs text-[#0E1116]"
                >
                  {secondaryDs.columns.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#4A5358] mb-1">Tipo de cruce</label>
                <select
                  value={joinType}
                  onChange={(e) => setJoinType(e.target.value as 'inner' | 'left')}
                  className="w-full bg-white border border-[#DDE3E1] rounded-xl px-2.5 py-2 text-xs text-[#0E1116]"
                >
                  <option value="left">Left Join (conservar principal)</option>
                  <option value="inner">Inner Join (solo coincidencias)</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={executeJoin}
                  className="w-full py-2.5 px-4 text-xs font-display font-semibold bg-[#14E0CF] hover:bg-[#0ECBB9] text-[#0E1116] rounded-full cursor-pointer"
                >
                  Ejecutar cruce validado
                </button>
              </div>
            </div>
          )}

          {granularityMsg && (
            <div className="p-3.5 rounded-[16px] bg-[#FFF1C2] border border-[#8A5A00]/40 text-xs text-[#8A5A00] font-semibold">
              {granularityMsg}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
