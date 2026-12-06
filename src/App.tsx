/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calculator,
  Database,
  FileSpreadsheet,
  FileText,
  GitBranch,
  LayoutDashboard,
  LineChart,
  Menu,
  Network,
  Settings,
  Sliders,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AssumptionChangeEvent,
  CalibrationAssumptionItem,
  CalibrationLogEntry,
  DatasetState,
  MethodologyConfig,
  PredictionRecord,
  RegressionModelResult,
  SavedScenarioSnapshot,
  ScenarioAssumptions,
  ScenarioId,
  ScenarioOutput,
  SectorConfig,
  VariableType,
} from './types/proyecciones';
import {
  DEFAULT_METHODOLOGY,
  DEFAULT_SECTOR,
  INITIAL_CALIBRATION_ITEMS,
  REFERENCE_SCENARIOS,
  generateCredibancoDemoDataset,
} from './data/credibancoDefaults';
import {
  calculateScenario,
  validateOriginalModel,
} from './engine/financialEngine';
import { runConsistencyTests } from './engine/consistencyTests';
import {
  computeBaselineAndCalibration,
  trainLinearRegressionModel,
} from './engine/statisticsEngine';
import { FormulaDetail, FormulaModal } from './components/common/FormulaPopover';
import { ClariaRingMark, ClariaWordmark } from './components/common/ClariaBrandMark';
import { DashboardView } from './views/DashboardView';
import { DatosLineaBaseView } from './views/DatosLineaBaseView';
import { ExploracionDescriptivaView } from './views/ExploracionDescriptivaView';
import { ModelosPrediccionesView } from './views/ModelosPrediccionesView';
import { ModeloNegocioProyeccionesView } from './views/ModeloNegocioProyeccionesView';
import { SimuladorSensibilidadView } from './views/SimuladorSensibilidadView';
import { InformesConfiguracionView } from './views/InformesConfiguracionView';

type NavId =
  | 'dashboard'
  | 'datos'
  | 'exploracion'
  | 'estadistica'
  | 'correlaciones'
  | 'modelos'
  | 'predicciones'
  | 'modelo_negocio'
  | 'proyecciones'
  | 'simulador'
  | 'sensibilidad'
  | 'informes'
  | 'configuracion';

interface NavItem {
  id: NavId;
  label: string;
  group: 'principal' | 'financiero' | 'analitico' | 'sistema';
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard ejecutivo', group: 'principal', icon: LayoutDashboard },
  { id: 'proyecciones', label: 'Proyecciones financieras', group: 'financiero', icon: TrendingUp },
  { id: 'simulador', label: 'Simulador de escenarios', group: 'financiero', icon: Sliders },
  { id: 'modelo_negocio', label: 'Modelo de negocio', group: 'financiero', icon: GitBranch },
  { id: 'sensibilidad', label: 'Sensibilidad', group: 'financiero', icon: Activity },
  { id: 'datos', label: 'Datos y línea base', group: 'analitico', icon: Database },
  { id: 'exploracion', label: 'Exploración de datos', group: 'analitico', icon: BarChart3 },
  { id: 'estadistica', label: 'Estadística descriptiva', group: 'analitico', icon: Calculator },
  { id: 'correlaciones', label: 'Correlaciones', group: 'analitico', icon: Network },
  { id: 'modelos', label: 'Modelos predictivos', group: 'analitico', icon: LineChart },
  { id: 'predicciones', label: 'Predicciones', group: 'analitico', icon: FileSpreadsheet },
  { id: 'informes', label: 'Informes', group: 'sistema', icon: FileText },
  { id: 'configuracion', label: 'Configuración', group: 'sistema', icon: Settings },
];

export default function App() {
  const [activeNav, setActiveNav] = useState<NavId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Estado financiero central
  const [methodology, setMethodology] = useState<MethodologyConfig>(DEFAULT_METHODOLOGY);
  const [sector, setSector] = useState<SectorConfig>(DEFAULT_SECTOR);
  const [scenarios, setScenarios] = useState<Record<ScenarioId, ScenarioAssumptions>>(
    () => structuredClone(REFERENCE_SCENARIOS)
  );
  const [changeHistory, setChangeHistory] = useState<AssumptionChangeEvent[]>([]);
  const [savedSnapshots, setSavedSnapshots] = useState<SavedScenarioSnapshot[]>([]);
  const [formulaDetail, setFormulaDetail] = useState<FormulaDetail | null>(null);

  // Estado de datos, línea base y calibración S4-S6
  const [dataset, setDataset] = useState<DatasetState>(() => generateCredibancoDemoDataset());
  const [calibrationState, setCalibrationState] = useState<CalibrationAssumptionItem[]>(
    INITIAL_CALIBRATION_ITEMS
  );
  const [calibrationLog, setCalibrationLog] = useState<CalibrationLogEntry[]>([]);

  // Modelos estadísticos y predicciones
  const [models, setModels] = useState<RegressionModelResult[]>(() => {
    const demoDs = generateCredibancoDemoDataset();
    const { model } = trainLinearRegressionModel({
      dataset: demoDs,
      nombre: 'Modelo base Ingreso Credibanco (Demo)',
      targetY: 'ingreso_credibanco_m_cop',
      predictorsX: ['transacciones_aprobadas', 'ticket_promedio_cop'],
      includeIntercept: true,
      splitMode: 'cronologico',
      trainPct: 80,
      seed: 2026,
    });
    return model ? [model] : [];
  });
  const [activeModelId, setActiveModelId] = useState<string | null>(
    () => models[0]?.id ?? null
  );
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);

  // Recálculo unificado de los 3 escenarios
  const outputs = useMemo<Record<ScenarioId, ScenarioOutput>>(() => {
    return {
      conservador: calculateScenario(scenarios.conservador, methodology),
      base: calculateScenario(scenarios.base, methodology),
      optimista: calculateScenario(scenarios.optimista, methodology),
    };
  }, [scenarios, methodology]);

  // Validación del modelo original y pruebas de consistencia
  const validation = useMemo(
    () => validateOriginalModel(outputs.base, methodology),
    [outputs.base, methodology]
  );

  const consistencyTests = useMemo(
    () => runConsistencyTests(scenarios, methodology),
    [scenarios, methodology]
  );

  // Línea base calculada y calibración S4/S5/S6
  const baselineBundle = useMemo(
    () => computeBaselineAndCalibration(dataset, calibrationState),
    [dataset, calibrationState]
  );

  // Handlers
  const updateAssumption = (
    scenarioId: ScenarioId,
    field: keyof ScenarioAssumptions,
    value: number,
    origen: AssumptionChangeEvent['origen'] = 'manual'
  ) => {
    setScenarios((prev) => {
      const prevVal = Number(prev[scenarioId][field]);
      if (Math.abs(prevVal - value) > 1e-6) {
        setChangeHistory((hist) => [
          {
            id: `chg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toISOString(),
            escenario: scenarioId,
            variable: String(field),
            valorAnterior: prevVal,
            valorNuevo: value,
            unidad: '',
            origen,
          },
          ...hist.slice(0, 49),
        ]);
      }
      return {
        ...prev,
        [scenarioId]: {
          ...prev[scenarioId],
          [field]: value,
        },
      };
    });
  };

  const restoreScenario = (scenarioId: ScenarioId) => {
    setScenarios((prev) => ({
      ...prev,
      [scenarioId]: structuredClone(REFERENCE_SCENARIOS[scenarioId]),
    }));
  };

  const restoreOriginalModel = () => {
    setMethodology(DEFAULT_METHODOLOGY);
    setScenarios((prev) => ({
      ...prev,
      base: structuredClone(REFERENCE_SCENARIOS.base),
    }));
  };

  const saveSnapshot = (nombre: string) => {
    const snap: SavedScenarioSnapshot = {
      id: `snap-${Date.now()}`,
      nombre,
      fecha: new Date().toISOString(),
      escenarios: structuredClone(scenarios),
      resumenBase: {
        ingresosM: outputs.base.ingresosTotalesM,
        roiPct: outputs.base.roiPct,
        vpnM: outputs.base.vpnM,
        paybackTexto: outputs.base.paybackTexto,
      },
    };
    setSavedSnapshots((prev) => [snap, ...prev]);
  };

  const handleConfirmCalibrationReplace = (codigo: 'S4' | 'S5' | 'S6') => {
    const item = baselineBundle.calibration.find((c) => c.codigo === codigo);
    if (!item || item.valorHistorico === null) return;
    const newBaseVal = item.valorHistorico;
    const oldBaseVal = scenarios.base[item.targetField] as number;
    const ratio = oldBaseVal > 0 ? newBaseVal / oldBaseVal : 1;

    // Recalcular los tres escenarios manteniendo sus factores relativos de ajuste
    setScenarios((prev) => ({
      conservador: {
        ...prev.conservador,
        [item.targetField]: Number(((prev.conservador[item.targetField] as number) * ratio).toFixed(2)),
      },
      base: {
        ...prev.base,
        [item.targetField]: newBaseVal,
      },
      optimista: {
        ...prev.optimista,
        [item.targetField]: Number(((prev.optimista[item.targetField] as number) * ratio).toFixed(2)),
      },
    }));

    setCalibrationState((prev) =>
      prev.map((c) =>
        c.codigo === codigo
          ? { ...c, estado: 'Real', valorAplicado: newBaseVal }
          : c
      )
    );

    setCalibrationLog((prev) => [
      {
        id: `cal-${Date.now()}`,
        fecha: new Date().toISOString(),
        codigo,
        valorAnterior: oldBaseVal,
        valorNuevo: newBaseVal,
        accion: 'Reemplazado con histórico',
        fuente: item.fuente,
      },
      ...prev,
    ]);
  };

  const handleKeepCalibrationOriginal = (codigo: 'S4' | 'S5' | 'S6') => {
    const item = baselineBundle.calibration.find((c) => c.codigo === codigo);
    if (!item) return;
    setCalibrationState((prev) =>
      prev.map((c) =>
        c.codigo === codigo ? { ...c, estado: 'Validado' } : c
      )
    );
    setCalibrationLog((prev) => [
      {
        id: `cal-${Date.now()}`,
        fecha: new Date().toISOString(),
        codigo,
        valorAnterior: item.supuestoOriginal,
        valorNuevo: item.supuestoOriginal,
        accion: 'Mantenido supuesto original',
        fuente: 'Decisión del analista',
      },
      ...prev,
    ]);
  };

  const handleUpdateColumn = (
    colName: string,
    patch: { manualType?: VariableType; included?: boolean }
  ) => {
    setDataset((prev) => ({
      ...prev,
      columns: prev.columns.map((c) =>
        c.name === colName ? { ...c, ...patch } : c
      ),
    }));
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) ?? NAV_ITEMS[0];

  const GROUP_ACCENTS: Record<NavItem['group'], string> = {
    principal: 'text-[#007D73]',
    financiero: 'text-[#007D73]',
    analitico: 'text-[#0E1116]',
    sistema: 'text-[#4A5358]',
  };

  const renderGroup = (group: NavItem['group'], title: string) => (
    <div key={group} className="mb-5">
      <div className={`px-3 mb-1.5 font-display text-[11px] font-semibold ${GROUP_ACCENTS[group]}`}>
        {title}
      </div>
      <div className="space-y-1">
        {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveNav(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#14E0CF] text-[#0E1116] font-bold'
                  : 'text-[#4A5358] font-medium hover:text-[#0E1116] hover:bg-[#D9FBF6]/55'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#0E1116]' : GROUP_ACCENTS[group]
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#0E1116] flex">
      {/* Sidebar fijo escritorio */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-[#DDE3E1] sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-[#DDE3E1] flex items-center gap-3">
          <ClariaRingMark size={32} />
          <div className="min-w-0">
            <ClariaWordmark sizeClass="text-xl" showEndorsement={false} />
            <div className="text-[11px] font-bold text-[#007D73] mt-0.5 truncate">
              PROYECCIONES · {sector.empresa}
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navegación principal">
          {renderGroup('principal', 'Resumen ejecutivo')}
          {renderGroup('financiero', 'Modelo financiero y escenarios')}
          {renderGroup('analitico', 'Datos y analítica')}
          {renderGroup('sistema', 'Documentación y control')}
        </nav>
      </aside>

      {/* Sidebar móvil */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0E1116]/45 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-full bg-white border-r border-[#DDE3E1] h-full flex flex-col z-10 shadow-xl">
            <div className="px-5 py-4 border-b border-[#DDE3E1] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ClariaRingMark size={28} />
                <ClariaWordmark sizeClass="text-lg" showEndorsement={false} />
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-[#4A5358] hover:text-[#0E1116] rounded-full hover:bg-[#F6F8F7]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4">
              {renderGroup('principal', 'Resumen ejecutivo')}
              {renderGroup('financiero', 'Modelo financiero y escenarios')}
              {renderGroup('analitico', 'Datos y analítica')}
              {renderGroup('sistema', 'Documentación y control')}
            </nav>
          </aside>
        </div>
      )}

      {/* Contenido principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-8 bg-white/95 backdrop-blur border-b border-[#DDE3E1] flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-full bg-[#F6F8F7] border border-[#DDE3E1] text-[#0E1116]"
              aria-label="Abrir menú"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-[#4A5358] truncate">
              <span className="font-display font-semibold text-[#007D73]">PROYECCIONES</span>
              <span className="mx-2 text-[#DDE3E1]">/</span>
              <span className="text-[#0E1116] font-bold">{activeNavMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveNav('proyecciones')}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-display font-semibold text-[#0E1116] bg-white hover:bg-[#F6F8F7] border-2 border-[#0E1116] rounded-full whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Validación original
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('informes')}
              className="inline-flex items-center px-5 py-2 text-xs font-display font-semibold text-[#0E1116] bg-[#14E0CF] hover:bg-[#0ECBB9] rounded-full whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Exportar PDF
            </button>
          </div>
        </header>

        {/* Viewport principal */}
        <main className="flex-1 px-4 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {activeNav === 'dashboard' && (
            <DashboardView
              outputs={outputs}
              methodology={methodology}
              sector={sector}
              validation={validation}
              dataset={dataset}
              baseline={baselineBundle.indicators}
              onNavigate={(id) => setActiveNav(id as NavId)}
              onInspectFormula={setFormulaDetail}
            />
          )}

          {activeNav === 'datos' && (
            <DatosLineaBaseView
              dataset={dataset}
              onReplaceDataset={setDataset}
              onRestoreDemoDataset={() => setDataset(generateCredibancoDemoDataset())}
              onUpdateColumn={handleUpdateColumn}
              baseline={baselineBundle.indicators}
              calibration={baselineBundle.calibration}
              calibrationLog={calibrationLog}
              detectedCapabilities={baselineBundle.detectedCapabilities}
              onConfirmCalibrationReplace={handleConfirmCalibrationReplace}
              onKeepCalibrationOriginal={handleKeepCalibrationOriginal}
            />
          )}

          {(activeNav === 'exploracion' ||
            activeNav === 'estadistica' ||
            activeNav === 'correlaciones') && (
            <ExploracionDescriptivaView mode={activeNav} dataset={dataset} />
          )}

          {(activeNav === 'modelos' || activeNav === 'predicciones') && (
            <ModelosPrediccionesView
              mode={activeNav}
              dataset={dataset}
              models={models}
              activeModelId={activeModelId}
              onAddModel={(m) => {
                setModels((prev) => [m, ...prev]);
                setActiveModelId(m.id);
              }}
              onSelectModel={setActiveModelId}
              predictions={predictions}
              onAddPrediction={(p) => setPredictions((prev) => [p, ...prev])}
              onApplyPredictionToScenario={(sid, field, val) =>
                updateAssumption(sid, field, val, 'prediccion')
              }
              onNavigate={(id) => setActiveNav(id as NavId)}
            />
          )}

          {(activeNav === 'modelo_negocio' || activeNav === 'proyecciones') && (
            <ModeloNegocioProyeccionesView
              mode={activeNav}
              outputs={outputs}
              methodology={methodology}
              sector={sector}
              validation={validation}
              consistencyTests={consistencyTests}
              onInspectFormula={setFormulaDetail}
              onRestoreOriginalModel={restoreOriginalModel}
              onNavigate={(id) => setActiveNav(id as NavId)}
            />
          )}

          {(activeNav === 'simulador' || activeNav === 'sensibilidad') && (
            <SimuladorSensibilidadView
              mode={activeNav}
              scenarios={scenarios}
              outputs={outputs}
              methodology={methodology}
              changeHistory={changeHistory}
              savedSnapshots={savedSnapshots}
              onUpdateAssumption={(sid, field, val) =>
                updateAssumption(sid, field, val, 'manual')
              }
              onRestoreScenario={restoreScenario}
              onSaveSnapshot={saveSnapshot}
              onLoadSnapshot={(snap) => setScenarios(structuredClone(snap.escenarios))}
            />
          )}

          {(activeNav === 'informes' || activeNav === 'configuracion') && (
            <InformesConfiguracionView
              mode={activeNav}
              sector={sector}
              methodology={methodology}
              outputs={outputs}
              validation={validation}
              consistencyTests={consistencyTests}
              dataset={dataset}
              baseline={baselineBundle.indicators}
              calibration={baselineBundle.calibration}
              models={models}
              predictions={predictions}
              onUpdateMethodology={(patch) =>
                setMethodology((prev) => ({ ...prev, ...patch }))
              }
              onRestoreMethodology={() => setMethodology(DEFAULT_METHODOLOGY)}
              onUpdateSector={(patch) =>
                setSector((prev) => ({ ...prev, ...patch }))
              }
            />
          )}
        </main>
      </div>

      <FormulaModal detail={formulaDetail} onClose={() => setFormulaDetail(null)} />
    </div>
  );
}
