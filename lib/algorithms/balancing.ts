import { prisma } from "../prisma";
import { EstadoPedido, RolUsuario, EstadoEtapa } from "../types";
import { calculatePhaseTimeForAuxiliar } from "./sla";
import { calculatePreferenceScore } from "./preferences";

// Ponderadores normalizados (Σ w = 1.00 = 100%) con el Balanceo de Tiempo como Objetivo Principal:
export const BALANCER_WEIGHTS = {
  wt: 0.60, // 60% - Objetivo Principal #1: Equidad de Tiempo / Ocupación (U_i)
  ws: 0.22, // 22% - Objetivo Secundario #2: Equidad Bidireccional de Dificultad (S̄_i)
  wp: 0.18, // 18% - Objetivo Terciario #3: Afinidad y Preferencia Operativa (Pref_{i,j})
} as const;

// Umbrales de referencia para adimensionalizar (normalizar) las desviaciones a la misma escala que Pref ∈ [0, 1]:
// - TIME_DISBALANCE_REF = 0.03 (3% de dispersión de jornada ≈ 14 min equivale a 1.0 unidad de desbalance)
// - DIFF_DISBALANCE_REF = 0.60 (0.60 puntos de brecha en dificultad S̄ equivale a 1.0 unidad de desbalance)
const TIME_DISBALANCE_REF = 0.03;
const DIFF_DISBALANCE_REF = 0.60;

export interface AuxiliarCargaSummary {
  id: string;
  nombre: string;
  email: string;
  capacidad_diaria: number;
  cargaMinutosActual: number;
  pedidosPendientesCount: number;
  porcentajeOcupacion: number;
  dificultadPromedio: number;
  sectoresAsignados?: Record<string, number>;
  fasesAsignadas?: Record<string, number>;
}

/**
 * Retorna el tiempo en minutos almacenado correspondiente a la fase activa de un pedido
 */
export function getTiempoFaseActiva(pedido: {
  faseActual?: string;
  tiempoFase1Min?: number;
  tiempoFase2Min?: number;
  tiempoFase3Min?: number;
  esfuerzoMinutosEstimado?: number;
}): number {
  const fase = pedido.faseActual || "FASE_1_GRABACION";
  const esfuerzoTotal = pedido.esfuerzoMinutosEstimado || 0;

  switch (fase) {
    case "FASE_1_GRABACION":
      return pedido.tiempoFase1Min && pedido.tiempoFase1Min > 0
        ? pedido.tiempoFase1Min
        : Math.round(esfuerzoTotal * 0.27 * 10) / 10;
    case "FASE_2_CLASIFICACION":
      return pedido.tiempoFase2Min && pedido.tiempoFase2Min > 0
        ? pedido.tiempoFase2Min
        : Math.round(esfuerzoTotal * 0.54 * 10) / 10;
    case "FASE_3_LIQUIDACION":
      return pedido.tiempoFase3Min && pedido.tiempoFase3Min > 0
        ? pedido.tiempoFase3Min
        : Math.round(esfuerzoTotal * 0.19 * 10) / 10;
    default:
      return 0;
  }
}

/**
 * Clasifica un pedido en una de las 3 cubetas de urgencia EDD (Slack = ETA - now):
 * - Grupo 1 (Urgente / Rojo): Slack <= 48 horas
 * - Grupo 2 (Prioritario / Amarillo): 48h < Slack <= 120 horas
 * - Grupo 3 (Ordinario / Verde): Slack > 120 horas (o sin fechaETA definida)
 */
export function getETABucket(
  fechaETA?: Date | string | null,
  now: Date = new Date()
): number {
  if (!fechaETA) {
    return 3;
  }
  const etaDate = fechaETA instanceof Date ? fechaETA : new Date(fechaETA);
  if (isNaN(etaDate.getTime())) {
    return 3;
  }

  const diffHours = (etaDate.getTime() - now.getTime()) / (1000 * 60 * 60);
  if (diffHours <= 48) {
    return 1; // 🔴 Grupo 1 - Urgente (<= 48h)
  } else if (diffHours <= 120) {
    return 2; // 🟡 Grupo 2 - Prioritario (48h - 120h)
  } else {
    return 3; // 🟢 Grupo 3 - Ordinario (> 120h)
  }
}

/**
 * Obtiene la carga activa, tasa de ocupación U_i y dificultad promedio S̄_i de cada auxiliar activo.
 */
export async function getAuxiliaresWorkload(): Promise<AuxiliarCargaSummary[]> {
  const auxiliares = await prisma.usuario.findMany({
    where: {
      rol: RolUsuario.AUXILIAR,
      activo: true,
    },
    include: {
      tiemposPrefijo: true,
      pedidosAsignados: {
        where: {
          estado: EstadoPedido.EN_PROCESO,
        },
        include: {
          prefijoRel: {
            include: { tipoMercancia: true },
          },
        },
      },
    },
    orderBy: {
      nombre: "asc",
    },
  });

  return auxiliares.map((aux) => {
    let cargaMinutosActual = 0;
    let sumaScoreDificultad = 0;
    const sectoresAsignados: Record<string, number> = {};
    const fasesAsignadas: Record<string, number> = {};

    for (const p of aux.pedidosAsignados) {
      const fase = p.faseActual || "FASE_1_GRABACION";
      const tiempoAux =
        aux.tiemposPrefijo.find((t) => t.prefijoId === p.prefijoId) || null;

      const minutosFase = p.prefijoRel
        ? calculatePhaseTimeForAuxiliar(
            fase,
            p.prefijoRel,
            tiempoAux,
            p.cantidadItems
          )
        : getTiempoFaseActiva(p);

      cargaMinutosActual += minutosFase;
      sumaScoreDificultad += p.scoreDificultad || 0;

      const sector = p.prefijoRel?.categoria_sector || "VARIOS";
      sectoresAsignados[sector] = (sectoresAsignados[sector] || 0) + 1;
      fasesAsignadas[fase] = (fasesAsignadas[fase] || 0) + 1;
    }

    const pedidosPendientesCount = aux.pedidosAsignados.length;
    const porcentajeOcupacion =
      aux.capacidad_diaria > 0
        ? Math.round((cargaMinutosActual / aux.capacidad_diaria) * 1000) / 10
        : 0;
    const dificultadPromedio =
      pedidosPendientesCount > 0
        ? Math.round((sumaScoreDificultad / pedidosPendientesCount) * 100) / 100
        : 0;

    return {
      id: aux.id,
      nombre: aux.nombre,
      email: aux.email,
      capacidad_diaria: aux.capacidad_diaria,
      cargaMinutosActual: Math.round(cargaMinutosActual * 10) / 10,
      pedidosPendientesCount,
      porcentajeOcupacion,
      dificultadPromedio,
      sectoresAsignados,
      fasesAsignadas,
    };
  });
}

interface AuxiliarRuntimeState {
  id: string;
  nombre: string;
  capacidadDiaria: number;
  cargaMinutos: number;
  pedidosActivosCount: number;
  sumaDificultadActiva: number;
  preferencia: any;
  tiemposPrefijoMap: Map<string, any>;
  experienciaSectorDificultad: Record<string, number>;
  sectoresCount: Record<string, number>;
}

function getOrderTimeForAux(aux: AuxiliarRuntimeState, pedido: any): number {
  const fase = pedido.faseActual || "FASE_1_GRABACION";
  const tp = aux.tiemposPrefijoMap.get(pedido.prefijoId) || null;
  return pedido.prefijoRel
    ? calculatePhaseTimeForAuxiliar(
        fase,
        pedido.prefijoRel,
        tp,
        pedido.cantidadItems
      )
    : getTiempoFaseActiva(pedido);
}

function getOrderPrefForAux(aux: AuxiliarRuntimeState, pedido: any): number {
  const tp = aux.tiemposPrefijoMap.get(pedido.prefijoId) || null;
  return calculatePreferenceScore(aux.preferencia, tp, pedido).score;
}

/**
 * Construye el estado en memoria de todos los auxiliares activos incluyendo:
 * - Cola activa (T_{i,p,k}, U_i, S̄_i)
 * - Matriz de preferencias (Vol, Lin, Via, Adm) y matriz de tiempos/agilidad (Tabla 3)
 * - Historial de aprendizaje cruzado (Sector + Nivel de Dificultad)
 */
async function buildAuxiliaresRuntimeState(): Promise<AuxiliarRuntimeState[]> {
  const auxiliaresDb = await prisma.usuario.findMany({
    where: {
      rol: RolUsuario.AUXILIAR,
      activo: true,
    },
    include: {
      preferencia: true,
      tiemposPrefijo: true,
      pedidosAsignados: {
        where: {
          estado: EstadoPedido.EN_PROCESO,
        },
        include: {
          prefijoRel: {
            include: { tipoMercancia: true },
          },
        },
      },
      pedidosFase1: {
        select: {
          nivelDificultad: true,
          prefijoRel: { select: { categoria_sector: true } },
        },
      },
      pedidosFase2: {
        select: {
          nivelDificultad: true,
          prefijoRel: { select: { categoria_sector: true } },
        },
      },
      pedidosFase3: {
        select: {
          nivelDificultad: true,
          prefijoRel: { select: { categoria_sector: true } },
        },
      },
    },
    orderBy: { nombre: "asc" },
  });

  return auxiliaresDb.map((aux) => {
    const tiemposMap = new Map<string, any>();
    for (const tp of aux.tiemposPrefijo) {
      tiemposMap.set(tp.prefijoId, tp);
    }

    let cargaMinutos = 0;
    let sumaDificultadActiva = 0;

    for (const p of aux.pedidosAsignados) {
      const fase = p.faseActual || "FASE_1_GRABACION";
      const tp = tiemposMap.get(p.prefijoId) || null;
      const tFase = p.prefijoRel
        ? calculatePhaseTimeForAuxiliar(fase, p.prefijoRel, tp, p.cantidadItems)
        : getTiempoFaseActiva(p);
      cargaMinutos += tFase;
      sumaDificultadActiva += p.scoreDificultad || 0;
    }

    const experienciaSectorDificultad: Record<string, number> = {};
    const sectoresCount: Record<string, number> = {};
    const historialFases = [
      ...aux.pedidosFase1,
      ...aux.pedidosFase2,
      ...aux.pedidosFase3,
    ];

    for (const h of historialFases) {
      const sec = h.prefijoRel?.categoria_sector || "VARIOS";
      const dif = h.nivelDificultad || "Media";
      const key = `${sec}__${dif}`;
      experienciaSectorDificultad[key] =
        (experienciaSectorDificultad[key] || 0) + 1;
      sectoresCount[sec] = (sectoresCount[sec] || 0) + 1;
    }

    return {
      id: aux.id,
      nombre: aux.nombre,
      capacidadDiaria: aux.capacidad_diaria || 480,
      cargaMinutos,
      pedidosActivosCount: aux.pedidosAsignados.length,
      sumaDificultadActiva,
      preferencia: aux.preferencia,
      tiemposPrefijoMap: tiemposMap,
      experienciaSectorDificultad,
      sectoresCount,
    };
  });
}

function safeMediaLote(val: number): number {
  return Number.isFinite(val) && val > 0 ? val : 2.5;
}

/**
 * Función Objetivo Global Jerárquica (Z2 dominante sobre Z1 - Pág. 7 del PDF):
 * Mide el desbalance global de ocupación U_i entre TODOS los auxiliares activos tras aplicar
 * un vector de asignaciones `assignment` sobre `subsetOrders` partiendo de la carga previa de `auxState`.
 *
 * - Término Principal (peso wt = 12.0): 0.55 * RMSE(U) + 0.35 * (max(U) - min(U)) + 0.10 * mean(U)
 *   Garantiza matemáticamente que el tiempo/ocupación quede nivelado al máximo entre los 5 auxiliares
 *   (por ejemplo, Aux 1..5 convergiendo todos al mismo % de ocupación sin que Auxiliar 4 quede abajo).
 * - Término Secundario (peso ws = 1.0): 0.55 * RMSE(S̄)/4 + 0.45 * (max(S̄) - min(S̄))/4
 * - Término Terciario (peso wp = 0.30): Promedio de afinidad Pref_{i,j} + leve bono de rotación.
 */
function computeGlobalBalanceCost(
  auxState: AuxiliarRuntimeState[],
  timeMatrix: number[][], // [orderIdx][auxIdx]
  prefMatrix: number[][], // [orderIdx][auxIdx]
  subsetOrders: any[],
  assignment: number[],   // auxIdx asignado a cada pedido en subsetOrders (0 .. assignment.length-1)
  mediaLote: number
): number {
  const m = auxState.length;
  const cargas = auxState.map((a) => a.cargaMinutos);
  const counts = auxState.map((a) => a.pedidosActivosCount);
  const sumasDif = auxState.map((a) => a.sumaDificultadActiva);
  let totalPref = 0;
  let crossTrainingPenalty = 0;

  const nAssigned = assignment.length;
  for (let j = 0; j < nAssigned; j++) {
    const aIdx = assignment[j];
    const p = subsetOrders[j];
    cargas[aIdx] += timeMatrix[j][aIdx];
    counts[aIdx] += 1;
    sumasDif[aIdx] += p.scoreDificultad || 0;
    totalPref += prefMatrix[j][aIdx];

    const sec = p.prefijoRel?.categoria_sector || "VARIOS";
    const dif = p.nivelDificultad || "Media";
    const exp = auxState[aIdx].experienciaSectorDificultad[`${sec}__${dif}`] || 0;
    crossTrainingPenalty += Math.min(1, exp / 10) * 0.02;
  }

  const uVec = auxState.map((a, i) =>
    a.capacidadDiaria > 0 ? cargas[i] / a.capacidadDiaria : 0
  );
  const maxU = Math.max(...uVec);
  const minU = Math.min(...uVec);
  const rangeU = maxU - minU;
  const meanU = uVec.reduce((x, y) => x + y, 0) / m;
  const rmseU = Math.sqrt(
    uVec.reduce((s, u) => s + Math.pow(u - meanU, 2), 0) / m
  );

  const sVec = auxState.map((_, i) =>
    counts[i] > 0 ? sumasDif[i] / counts[i] : mediaLote
  );
  const rangeS = Math.max(...sVec) - Math.min(...sVec);
  const rmseS = Math.sqrt(
    sVec.reduce((s, v) => s + Math.pow(v - mediaLote, 2), 0) / m
  );

  const avgPref = nAssigned > 0 ? totalPref / nAssigned : 0;
  const avgCrossPen = nAssigned > 0 ? crossTrainingPenalty / nAssigned : 0;

  // Normalización por umbral de referencia para que los 3 indicadores estén en la misma magnitud
  // y los pesos porcentuales (0.60 + 0.22 + 0.18 = 1.00) actúen fielmente al 100%:
  const timeDisbalanceNorm =
    (0.55 * rmseU + 0.35 * rangeU + 0.10 * meanU) / TIME_DISBALANCE_REF;
  const diffDisbalanceNorm =
    (0.55 * rmseS + 0.45 * rangeS) / DIFF_DISBALANCE_REF;

  return (
    BALANCER_WEIGHTS.wt * timeDisbalanceNorm +
    BALANCER_WEIGHTS.ws * diffDisbalanceNorm -
    BALANCER_WEIGHTS.wp * avgPref +
    avgCrossPen
  );
}

/**
 * Optimiza un bloque de pedidos (dentro de una misma cubeta de urgencia EDD) combinando:
 * 1. Construcción Greedy guiada por la Función Objetivo Global Z2 (minimización directa de RMSE + Brecha de U_i).
 * 2. Búsqueda Local 2-opt (Relocation individual + Intercambio por pares Swap) hasta alcanzar el óptimo local,
 *    nivelando al máximo el porcentaje de ocupación y la dificultad promedio entre todos los auxiliares.
 */
function optimizeBucketAssignment(
  auxState: AuxiliarRuntimeState[],
  bucketOrders: any[],
  mediaDificultadLote: number
): number[] {
  const n = bucketOrders.length;
  const m = auxState.length;
  if (n === 0 || m === 0) return [];

  const mediaLote = safeMediaLote(mediaDificultadLote);

  // Precomputar matrices T_{j,i} y Pref_{j,i} en O(n * m) para evaluación instantánea en memoria
  const timeMatrix: number[][] = bucketOrders.map((p) =>
    auxState.map((aux) => getOrderTimeForAux(aux, p))
  );
  const prefMatrix: number[][] = bucketOrders.map((p) =>
    auxState.map((aux) => getOrderPrefForAux(aux, p))
  );

  // Fase 1: Construcción secuencial Greedy minimizando directamente el desbalance global Z2
  const assignment: number[] = [];
  for (let j = 0; j < n; j++) {
    let bestAuxIdx = 0;
    let bestCost = Infinity;

    for (let i = 0; i < m; i++) {
      assignment.push(i);
      const cost = computeGlobalBalanceCost(
        auxState,
        timeMatrix,
        prefMatrix,
        bucketOrders,
        assignment,
        mediaLote
      );
      assignment.pop();

      if (cost < bestCost) {
        bestCost = cost;
        bestAuxIdx = i;
      }
    }
    assignment.push(bestAuxIdx);
  }

  // Fase 2: Refinamiento Local 2-opt (Reubicación + Intercambio entre pares) si hay > 1 pedido
  if (n > 1) {
    let currentCost = computeGlobalBalanceCost(
      auxState,
      timeMatrix,
      prefMatrix,
      bucketOrders,
      assignment,
      mediaLote
    );
    let improved = true;
    let iterations = 0;
    const maxIterations = 60;

    while (improved && iterations < maxIterations) {
      improved = false;
      iterations++;

      // Movimiento 1: Reubicación de un pedido a otro auxiliar (1-move)
      for (let j = 0; j < n; j++) {
        const origAux = assignment[j];
        for (let i = 0; i < m; i++) {
          if (i === origAux) continue;
          assignment[j] = i;
          const candidateCost = computeGlobalBalanceCost(
            auxState,
            timeMatrix,
            prefMatrix,
            bucketOrders,
            assignment,
            mediaLote
          );
          if (candidateCost < currentCost - 1e-6) {
            currentCost = candidateCost;
            improved = true;
            break;
          } else {
            assignment[j] = origAux;
          }
        }
      }

      // Movimiento 2: Intercambio de pedidos entre dos auxiliares distintos (2-opt swap)
      for (let j1 = 0; j1 < n; j1++) {
        for (let j2 = j1 + 1; j2 < n; j2++) {
          if (assignment[j1] === assignment[j2]) continue;
          const a1 = assignment[j1];
          const a2 = assignment[j2];
          assignment[j1] = a2;
          assignment[j2] = a1;

          const candidateCost = computeGlobalBalanceCost(
            auxState,
            timeMatrix,
            prefMatrix,
            bucketOrders,
            assignment,
            mediaLote
          );
          if (candidateCost < currentCost - 1e-6) {
            currentCost = candidateCost;
            improved = true;
          } else {
            assignment[j1] = a1;
            assignment[j2] = a2;
          }
        }
      }
    }
  }

  return assignment;
}

/**
 * Construye los campos de actualización de Prisma para imputar la fase activa al auxiliar seleccionado,
 * recalculando el tiempo real de esa fase con la matriz individual del auxiliar.
 */
function buildPhaseAssignmentUpdateData(
  pedido: any,
  auxiliarId: string,
  tiempoFaseIndividual: number
) {
  const fase = pedido.faseActual || "FASE_1_GRABACION";
  let f1 = pedido.tiempoFase1Min || 0;
  let f2 = pedido.tiempoFase2Min || 0;
  let f3 = pedido.tiempoFase3Min || 0;

  const updateData: any = {
    auxiliarId,
    estado: EstadoPedido.EN_PROCESO,
    fechaAsignacion: pedido.fechaAsignacion || new Date(),
  };

  if (fase === "FASE_1_GRABACION") {
    f1 = tiempoFaseIndividual;
    updateData.tiempoFase1Min = f1;
    updateData.auxiliarFase1Id = auxiliarId;
    if (pedido.etapa1_grabacion === EstadoEtapa.PENDIENTE) {
      updateData.etapa1_grabacion = EstadoEtapa.EN_PROCESO;
    }
  } else if (fase === "FASE_2_CLASIFICACION") {
    f2 = tiempoFaseIndividual;
    updateData.tiempoFase2Min = f2;
    updateData.auxiliarFase2Id = auxiliarId;
    if (pedido.etapa2_clasificacion === EstadoEtapa.PENDIENTE) {
      updateData.etapa2_clasificacion = EstadoEtapa.EN_PROCESO;
    }
  } else if (fase === "FASE_3_LIQUIDACION") {
    f3 = tiempoFaseIndividual;
    updateData.tiempoFase3Min = f3;
    updateData.auxiliarFase3Id = auxiliarId;
    if (pedido.etapa3_liquidacion === EstadoEtapa.PENDIENTE) {
      updateData.etapa3_liquidacion = EstadoEtapa.EN_PROCESO;
    }
  }

  updateData.esfuerzoMinutosEstimado = parseFloat((f1 + f2 + f3).toFixed(2));
  return updateData;
}

/**
 * Asigna un pedido individual minimizando directamente el desbalance global Z2 del equipo.
 */
export async function autoAssignOrder(pedidoId: string) {
  const pedido = await prisma.pedido.findUnique({
    where: { id: pedidoId },
    include: {
      prefijoRel: {
        include: { tipoMercancia: true },
      },
    },
  });

  if (!pedido) {
    throw new Error(`Pedido no encontrado: ${pedidoId}`);
  }

  const auxiliaresState = await buildAuxiliaresRuntimeState();
  if (auxiliaresState.length === 0) {
    throw new Error("No hay auxiliares activos disponibles para asignación.");
  }

  const totalActivos = auxiliaresState.reduce(
    (sum, a) => sum + a.pedidosActivosCount,
    0
  );
  const sumaDifActivos = auxiliaresState.reduce(
    (sum, a) => sum + a.sumaDificultadActiva,
    0
  );
  const mediaDificultadLote =
    (sumaDifActivos + (pedido.scoreDificultad || 0)) / (totalActivos + 1);

  const [winnerIdx] = optimizeBucketAssignment(
    auxiliaresState,
    [pedido],
    mediaDificultadLote
  );
  const selected = auxiliaresState[winnerIdx];
  const tiempoFaseIndividual = getOrderTimeForAux(selected, pedido);
  const prefScore = getOrderPrefForAux(selected, pedido);

  const fase = pedido.faseActual || "FASE_1_GRABACION";
  const updateData = buildPhaseAssignmentUpdateData(
    pedido,
    selected.id,
    tiempoFaseIndividual
  );

  const pedidoActualizado = await prisma.pedido.update({
    where: { id: pedidoId },
    data: updateData,
    include: {
      auxiliar: true,
      auxiliarFase1: true,
      auxiliarFase2: true,
      auxiliarFase3: true,
      prefijoRel: {
        include: { tipoMercancia: true },
      },
    },
  });

  const nuevaCarga =
    Math.round((selected.cargaMinutos + tiempoFaseIndividual) * 10) / 10;
  const ocupacionPct =
    selected.capacidadDiaria > 0
      ? Math.round((nuevaCarga / selected.capacidadDiaria) * 1000) / 10
      : 0;

  return {
    assigned: true,
    reason: undefined as string | undefined,
    pedido: pedidoActualizado,
    auxiliarAsignado: {
      id: selected.id,
      nombre: selected.nombre,
      capacidad_diaria: selected.capacidadDiaria,
      cargaMinutosActual: nuevaCarga,
      porcentajeOcupacion: ocupacionPct,
    },
    faseAsignada: fase,
    tiempoFaseAsignada: tiempoFaseIndividual,
    scorePreferencia: prefScore,
    scoreMarginal: prefScore,
    nuevaCargaEstimada: nuevaCarga,
  };
}

/**
 * Reparto automático masivo con Optimización Global de Equidad de Tiempo (Z2 + Búsqueda Local 2-opt):
 * 1. Agrupa por prioridad de urgencia EDD (Grupo 1 <=48h -> Grupo 2 48-120h -> Grupo 3 >120h).
 * 2. Dentro de cada grupo ordena por LPT real (mediana de ocupación del pedido) y optimiza el bloque
 *    completo mediante Construcción Z2 + Búsqueda Local 2-opt (reubicaciones e intercambios entre pares),
 *    convergiendo a porcentajes de ocupación y dificultad prácticamente idénticos en los 5 auxiliares.
 */
export async function autoAssignPendingOrders() {
  const pedidos = await prisma.pedido.findMany({
    where: {
      faseActual: {
        not: "FINALIZADO" as any,
      },
      estado: {
        not: EstadoPedido.FINALIZADO,
      },
    },
    include: {
      prefijoRel: {
        include: { tipoMercancia: true },
      },
    },
  });

  const pedidosSinAsignar = pedidos.filter((p) => {
    const fase = p.faseActual || "FASE_1_GRABACION";
    if (p.estado === EstadoPedido.SIN_ASIGNAR || !p.auxiliarId) {
      return true;
    }
    if (fase === "FASE_1_GRABACION" && !p.auxiliarFase1Id) return true;
    if (fase === "FASE_2_CLASIFICACION" && !p.auxiliarFase2Id) return true;
    if (fase === "FASE_3_LIQUIDACION" && !p.auxiliarFase3Id) return true;
    return false;
  });

  if (pedidosSinAsignar.length === 0) {
    return {
      asignadosCount: 0,
      sinAsignarPorCapacidadCount: 0,
      detalles: [],
      noAsignados: [],
    };
  }

  const auxiliaresState = await buildAuxiliaresRuntimeState();
  if (auxiliaresState.length === 0) {
    throw new Error("No hay auxiliares activos disponibles para asignación.");
  }

  const now = new Date();

  const medianTeamOccupancyOfOrder = (p: any) => {
    const occs = auxiliaresState
      .map((aux) =>
        aux.capacidadDiaria > 0
          ? getOrderTimeForAux(aux, p) / aux.capacidadDiaria
          : 0
      )
      .sort((x, y) => x - y);
    const mid = Math.floor(occs.length / 2);
    return occs.length % 2 !== 0
      ? occs[mid]
      : (occs[mid - 1] + occs[mid]) / 2;
  };

  // Calcular dificultad media global (activos + pendientes)
  const totalActivosInicial = auxiliaresState.reduce(
    (sum, a) => sum + a.pedidosActivosCount,
    0
  );
  const sumaDifActivosInicial = auxiliaresState.reduce(
    (sum, a) => sum + a.sumaDificultadActiva,
    0
  );
  const sumaDifPendientes = pedidosSinAsignar.reduce(
    (sum, p) => sum + (p.scoreDificultad || 0),
    0
  );
  const totalLoteCount = totalActivosInicial + pedidosSinAsignar.length;
  const mediaDificultadLote =
    totalLoteCount > 0
      ? (sumaDifActivosInicial + sumaDifPendientes) / totalLoteCount
      : 2.5;

  const resultados: any[] = [];

  // Procesar respetando estrictamente los 3 bloques de urgencia EDD (1: <=48h, 2: 48-120h, 3: >120h)
  for (const bucketId of [1, 2, 3]) {
    const bucketOrders = pedidosSinAsignar
      .filter((p) => getETABucket((p as any).fechaETA, now) === bucketId)
      .sort((a, b) => {
        const occA = medianTeamOccupancyOfOrder(a);
        const occB = medianTeamOccupancyOfOrder(b);
        if (Math.abs(occB - occA) > 0.001) return occB - occA;
        const diffScore = (b.scoreDificultad || 0) - (a.scoreDificultad || 0);
        if (Math.abs(diffScore) > 0.01) return diffScore;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });

    if (bucketOrders.length === 0) continue;

    // Optimizar el bloque completo en memoria con Greedy Z2 + 2-opt Local Search
    const winningIndices = optimizeBucketAssignment(
      auxiliaresState,
      bucketOrders,
      mediaDificultadLote
    );

    // Consolidar el estado de este bloque y persistir en base de datos
    for (let j = 0; j < bucketOrders.length; j++) {
      const pedido = bucketOrders[j];
      const bestAux = auxiliaresState[winningIndices[j]];
      const tiempoFase = getOrderTimeForAux(bestAux, pedido);
      const prefScore = getOrderPrefForAux(bestAux, pedido);
      const fase = pedido.faseActual || "FASE_1_GRABACION";
      const sector = pedido.prefijoRel?.categoria_sector || "VARIOS";
      const dif = pedido.nivelDificultad || "Media";
      const expKey = `${sector}__${dif}`;

      bestAux.cargaMinutos += tiempoFase;
      bestAux.pedidosActivosCount += 1;
      bestAux.sumaDificultadActiva += pedido.scoreDificultad || 0;
      bestAux.experienciaSectorDificultad[expKey] =
        (bestAux.experienciaSectorDificultad[expKey] || 0) + 1;
      bestAux.sectoresCount[sector] = (bestAux.sectoresCount[sector] || 0) + 1;

      const updateData = buildPhaseAssignmentUpdateData(
        pedido,
        bestAux.id,
        tiempoFase
      );

      const updated = await prisma.pedido.update({
        where: { id: pedido.id },
        data: updateData,
        include: {
          auxiliar: true,
          auxiliarFase1: true,
          auxiliarFase2: true,
          auxiliarFase3: true,
          prefijoRel: {
            include: { tipoMercancia: true },
          },
        },
      });

      const nuevaCargaRedondeada = Math.round(bestAux.cargaMinutos * 10) / 10;
      const ocupacionPct =
        bestAux.capacidadDiaria > 0
          ? Math.round((nuevaCargaRedondeada / bestAux.capacidadDiaria) * 1000) /
            10
          : 0;

      resultados.push({
        pedido: updated,
        faseAsignada: fase,
        tiempoFaseAsignada: tiempoFase,
        scorePreferencia: prefScore,
        scoreMarginal: prefScore,
        etaBucket: bucketId,
        auxiliarAsignado: {
          id: bestAux.id,
          nombre: bestAux.nombre,
          capacidad_diaria: bestAux.capacidadDiaria,
          cargaMinutosActual: nuevaCargaRedondeada,
          porcentajeOcupacion: ocupacionPct,
        },
        nuevaCargaEstimada: nuevaCargaRedondeada,
      });
    }
  }

  return {
    asignadosCount: resultados.length,
    sinAsignarPorCapacidadCount: 0,
    detalles: resultados,
    noAsignados: [],
  };
}

/**
 * Recalcula los tiempos individuales de la fase activa cuando se reasigna manualmente un auxiliar.
 */
export async function recalculatePhaseTimeForManualAssignment(
  pedidoId: string,
  faseDestino: string,
  auxiliarId: string | null
): Promise<{
  tiempoFase1Min?: number;
  tiempoFase2Min?: number;
  tiempoFase3Min?: number;
  esfuerzoMinutosEstimado?: number;
}> {
  const pedido = await prisma.pedido.findUnique({
    where: { id: pedidoId },
    include: { prefijoRel: true },
  });
  if (!pedido || !pedido.prefijoRel) return {};

  const tiempoAux = auxiliarId
    ? await prisma.tiempoAuxiliarPrefijo.findUnique({
        where: {
          usuarioId_prefijoId: {
            usuarioId: auxiliarId,
            prefijoId: pedido.prefijoId,
          },
        },
      })
    : null;

  const nuevoTiempoFase = calculatePhaseTimeForAuxiliar(
    faseDestino,
    pedido.prefijoRel,
    tiempoAux,
    pedido.cantidadItems
  );

  let f1 = pedido.tiempoFase1Min || 0;
  let f2 = pedido.tiempoFase2Min || 0;
  let f3 = pedido.tiempoFase3Min || 0;

  const out: any = {};
  if (faseDestino === "FASE_1_GRABACION") {
    f1 = nuevoTiempoFase;
    out.tiempoFase1Min = f1;
  } else if (faseDestino === "FASE_2_CLASIFICACION") {
    f2 = nuevoTiempoFase;
    out.tiempoFase2Min = f2;
  } else if (faseDestino === "FASE_3_LIQUIDACION") {
    f3 = nuevoTiempoFase;
    out.tiempoFase3Min = f3;
  }
  out.esfuerzoMinutosEstimado = parseFloat((f1 + f2 + f3).toFixed(2));
  return out;
}
