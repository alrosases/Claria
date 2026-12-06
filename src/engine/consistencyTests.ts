import { DEFAULT_METHODOLOGY, REFERENCE_SCENARIOS } from '../data/credibancoDefaults';
import {
  calculateScenario,
  validateOriginalModel,
} from './financialEngine';
import {
  ConsistencyTestResult,
  MethodologyConfig,
  ScenarioAssumptions,
  ScenarioId,
} from '../types/proyecciones';

export function runConsistencyTests(
  scenarios: Record<ScenarioId, ScenarioAssumptions>,
  methodology: MethodologyConfig
): ConsistencyTestResult[] {
  const results: ConsistencyTestResult[] = [];

  // 1. Misma metodología financiera en los tres escenarios
  const outCons = calculateScenario(scenarios.conservador, methodology);
  const outBase = calculateScenario(scenarios.base, methodology);
  const outOpt = calculateScenario(scenarios.optimista, methodology);

  const mismoHorizonte =
    outCons.anual.length === methodology.horizonteAnos &&
    outBase.anual.length === methodology.horizonteAnos &&
    outOpt.anual.length === methodology.horizonteAnos;
  results.push({
    id: 'test-metodologia-comun',
    nombre: 'Metodología común en los tres escenarios',
    categoria: 'Gobernanza del motor',
    estado: mismoHorizonte ? 'aprobado' : 'fallido',
    detalle: mismoHorizonte
      ? `Los escenarios Conservador, Base y Optimista ejecutan el mismo motor de ${methodology.horizonteAnos} años y tasa de descuento del ${methodology.tasaDescuentoAnual} %.`
      : 'Discrepancia en el horizonte aplicado entre escenarios.',
  });

  // 2. Reproducibilidad exacta
  const baseRun1 = calculateScenario(scenarios.base, methodology);
  const baseRun2 = calculateScenario(scenarios.base, methodology);
  const reproducible =
    baseRun1.roiPct === baseRun2.roiPct &&
    baseRun1.vpnM === baseRun2.vpnM &&
    baseRun1.paybackMesExacto === baseRun2.paybackMesExacto &&
    baseRun1.ingresosTotalesM === baseRun2.ingresosTotalesM;
  results.push({
    id: 'test-reproducibilidad',
    nombre: 'Reproducibilidad determinística',
    categoria: 'Integridad matemática',
    estado: reproducible ? 'aprobado' : 'fallido',
    detalle: reproducible
      ? 'Dos ejecuciones consecutivas producen resultados idénticos bit a bit en ROI, VPN, Payback e ingresos.'
      : 'Se detectó variabilidad no determinística en el cálculo.',
  });

  // 3. Sensibilidad correcta ante modificación de supuestos
  const basePlusTicket = calculateScenario(
    { ...scenarios.base, ticketPromedio: scenarios.base.ticketPromedio * 1.1 },
    methodology
  );
  const basePlusAdop = calculateScenario(
    { ...scenarios.base, tasaAdopcion: Math.min(100, scenarios.base.tasaAdopcion + 5) },
    methodology
  );
  const cambioCorrecto =
    basePlusTicket.valorTransaccionadoTotalM > outBase.valorTransaccionadoTotalM &&
    basePlusTicket.ingresosTotalesM > outBase.ingresosTotalesM &&
    basePlusTicket.vpnM > outBase.vpnM &&
    basePlusAdop.clientesActivosHorizonte > outBase.clientesActivosHorizonte &&
    basePlusAdop.roiPct > outBase.roiPct;
  results.push({
    id: 'test-sensibilidad-supuestos',
    nombre: 'Propagación correcta al modificar supuestos',
    categoria: 'Dinámica de dependencias',
    estado: cambioCorrecto ? 'aprobado' : 'fallido',
    detalle: cambioCorrecto
      ? 'Al incrementar Ticket promedio (+10 %) o Adopción (+5 pp), GMV, ingresos, ROI y VPN responden monotónicamente al alza.'
      : 'Los resultados no respondieron como se esperaba ante cambios en Ticket o Adopción.',
  });

  // 4. Ausencia de dobles contabilizaciones
  const ano4 = outBase.anual[outBase.anual.length - 1];
  const margenCheck = Math.abs(
    ano4.margenContribucionM - (ano4.ingresosCredibancoM - ano4.costosVariablesM)
  ) < 1e-6;
  const fcCheck = Math.abs(
    ano4.flujoCajaOperativoM - (ano4.margenContribucionM - ano4.costosFijosM - ano4.impuestosM)
  ) < 1e-6;
  const gmvCheck = Math.abs(
    ano4.valorTransaccionadoM -
      (ano4.transaccionesAprobadas * scenarios.base.ticketPromedio) / 1_000_000
  ) < 1e-4;
  const sinDobleConteo = margenCheck && fcCheck && gmvCheck;
  results.push({
    id: 'test-sin-doble-conteo',
    nombre: 'Verificación de no doble contabilización',
    categoria: 'Auditoría contable',
    estado: sinDobleConteo ? 'aprobado' : 'fallido',
    detalle: sinDobleConteo
      ? 'GMV = Tx aprobadas × Ticket; Margen = Ingresos Credibanco - Costos variables; Flujo = Margen - Costos fijos. Sin duplicación de aprobación ni de SOM.'
      : 'Se detectó inconsistencia entre GMV, ingresos, margen o flujo operativo.',
  });

  // 5. Aplicación correcta de la tasa de descuento en VPN
  const r = methodology.tasaDescuentoAnual / 100;
  const vpnManual =
    -outBase.inversionTotalInicialM +
    outBase.anual.reduce(
      (acc, y) => acc + y.flujoCajaOperativoM / Math.pow(1 + r, y.ano),
      0
    );
  const vpnCorrecto = Math.abs(vpnManual - outBase.vpnM) < 1e-6;
  results.push({
    id: 'test-vpn-descuento',
    nombre: `Descuento correcto del VPN (${methodology.tasaDescuentoAnual} % anual)`,
    categoria: 'Metodología financiera',
    estado: vpnCorrecto ? 'aprobado' : 'fallido',
    detalle: vpnCorrecto
      ? `VPN verificado contra suma descontada manual (-I₀ + Σ FCₜ/(1+${r.toFixed(2)})ᵗ = $${outBase.vpnM.toFixed(2)} M).`
      : 'El VPN calculado difiere de la suma descontada explícita.',
  });

  // 6. Payback mensual e interpolación
  let paybackValido = true;
  let paybackDetalle = 'Sin recuperación dentro de 60 meses para la configuración actual.';
  if (outBase.paybackMesDiscreto !== null && outBase.paybackMesExacto !== null) {
    const mIdx = outBase.paybackMesDiscreto - 1;
    const mesObj = outBase.mensual[mIdx];
    const mesPrev = mIdx > 0 ? outBase.mensual[mIdx - 1] : null;
    paybackValido =
      mesObj.flujoAcumuladoM >= 0 &&
      (mesPrev === null || mesPrev.flujoAcumuladoM < 0) &&
      outBase.paybackMesExacto <= outBase.paybackMesDiscreto &&
      outBase.paybackMesExacto >= outBase.paybackMesDiscreto - 1;
    paybackDetalle = `Cruce exacto en mes ${outBase.paybackMesExacto.toFixed(2)} (Mes ${outBase.paybackMesDiscreto}: acumulado = $${mesObj.flujoAcumuladoM.toFixed(2)} M).`;
  }
  results.push({
    id: 'test-payback-interpolacion',
    nombre: 'Cálculo mensual e interpolación del Payback',
    categoria: 'Metodología financiera',
    estado: paybackValido ? 'aprobado' : 'fallido',
    detalle: paybackDetalle,
  });

  // 7. Contraste contra el Business Case original (ROI -5 % y Payback Mes 51)
  const refOut = calculateScenario(REFERENCE_SCENARIOS.base, DEFAULT_METHODOLOGY);
  const refVal = validateOriginalModel(refOut, DEFAULT_METHODOLOGY);
  const userVal = validateOriginalModel(outBase, methodology);

  results.push({
    id: 'test-validacion-original',
    nombre: 'Contraste con Business Case original (ROI -5 %, Payback Mes 51)',
    categoria: 'Validación histórica',
    estado: refVal.esModeloOriginalValido
      ? userVal.esModeloOriginalValido
        ? 'aprobado'
        : 'advertencia'
      : 'fallido',
    detalle: refVal.esModeloOriginalValido
      ? userVal.esModeloOriginalValido
        ? `Motor calibrado: escenario Base de referencia reproduce exactamente ROI ${refOut.roiPct.toFixed(2)} % y Payback Mes ${refOut.paybackMesDiscreto}.`
        : `Motor original verificado (ROI -5,0 %, Mes 51), pero el escenario Base actual tiene modificaciones del usuario (ROI actual: ${outBase.roiPct.toFixed(1)} %, ${outBase.paybackTexto}).`
      : 'Los parámetros de referencia no reprodujeron los objetivos del documento.',
  });

  return results;
}
