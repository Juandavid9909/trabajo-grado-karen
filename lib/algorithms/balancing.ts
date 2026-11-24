import { prisma } from "../prisma";
import { EstadoPedido, RolUsuario, EstadoEtapa } from "../types";
import { calculatePhaseTimeForAuxiliar } from "./sla";
import { calculatePreferenceScore } from "./preferences";

// Ponderadores aprobados para el Score Marginal de Conveniencia (Sección 5, Pág. 9)
export const BALANCER_WEIGHTS = {
  wp: 0.35, // Premio por preferencia e idoneidad (Pref_{i,j})
  wt: 0.40, // Penalización por desbalance en tasa de ocupación (U_i)
  ws: 0.25, // Penalización por desbalance en dificultad promedio (S̄_i)
} as const;

// Umbral de empate técnico en Score_{i,j,k} para activar Aprendizaje Cruzado
const CROSS_TRAINING_SCORE_EPSILON = 0.04;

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
    return 3; // Sin ETA explícita -> Grupo 3 Ordinario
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

      // Calcular el tiempo individual T_{i,p,k} para la fase activa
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

    // Historial acumulado para Aprendizaje Cruzado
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

/**
 * Evalúa el Score Marginal de Conveniencia Score_{i,j,k} (Pág. 9) garantizando:
 * 1. Techo estricto de capacidad diaria (Carga_i + T_{i,j,k} <= Cap_i) y protección anti-bloqueo
 *    para pedidos cuello de botella restantes en el lote.
 * 2. Penalización de ocupación normalizada sobre los candidatos factibles para evitar que auxiliares
 *    con menor preferencia queden en 0% mientras otros acumulan carga (Regla LPT Pág. 9 + Z2 Pág. 7).
 * 3. Penalización de dificultad bidireccional suavizada (evita penalizar colas vacías y empareja
 *    pedidos altos con colas de dificultad baja y viceversa).
 * 4. Desempate por Aprendizaje Cruzado cuando |ΔScore| <= 0.04.
 */
function evaluateBestCandidateForOrder(
  auxiliaresState: AuxiliarRuntimeState[],
  pedido: any,
  mediaDificultadLote: number,
  remainingOrders: any[] = []
): {
  selected: AuxiliarRuntimeState;
  tiempoFaseIndividual: number;
  scoreMarginal: number;
  scorePreferencia: number;
  ocupacionProyectadaPct: number;
} | null {
  const m = auxiliaresState.length;
  if (m === 0) return null;

  const sectorPedido = pedido.prefijoRel?.categoria_sector || "VARIOS";
  const dificultadPedido = pedido.nivelDificultad || "Media";
  const expKey = `${sectorPedido}__${dificultadPedido}`;
  const scoreDifPedido = pedido.scoreDificultad || 0;

  const rawCandidates: Array<{
    aux: AuxiliarRuntimeState;
    tiempoFase: number;
    prefScore: number;
    rawTimeCost: number;
    rawDiffCost: number;
    uNuevo: number;
    strandedFutureCount: number;
    expCombo: number;
    expSector: number;
    penTiempo?: number;
    penDificultad?: number;
    scoreMarginal?: number;
  }> = [];

  for (const aux of auxiliaresState) {
    const tp = aux.tiemposPrefijoMap.get(pedido.prefijoId) || null;
    const tiempoFase = getOrderTimeForAux(aux, pedido);

    // Restricción estricta 2 (Pág. 8): Techo Máximo de Capacidad Diaria (Σ T_{i,j,k} <= Cap_i)
    if (aux.cargaMinutos + tiempoFase > aux.capacidadDiaria + 1e-6) {
      continue;
    }

    // 1. Score de Preferencia e Idoneidad Pref_{i,j} ∈ [0, 1]
    const prefScore = calculatePreferenceScore(aux.preferencia, tp, pedido).score;

    // 2. Costo de Ocupación (combina ocupación previa uActual, proyectada uNuevo y dispersión grupal RMSE)
    const uActual =
      aux.capacidadDiaria > 0 ? aux.cargaMinutos / aux.capacidadDiaria : 0;
    const uNuevo =
      aux.capacidadDiaria > 0
        ? (aux.cargaMinutos + tiempoFase) / aux.capacidadDiaria
        : 1;
    const uVec = auxiliaresState.map((r) =>
      r.id === aux.id
        ? uNuevo
        : r.capacidadDiaria > 0
        ? r.cargaMinutos / r.capacidadDiaria
        : 0
    );
    const meanUNuevo = uVec.reduce((sum, u) => sum + u, 0) / m;
    const rmseU = Math.sqrt(
      uVec.reduce((sum, u) => sum + Math.pow(u - meanUNuevo, 2), 0) / m
    );
    const rawTimeCost = 0.45 * uActual + 0.35 * uNuevo + 0.20 * rmseU;

    // 3. Costo de Dificultad Bidireccional (con prior neutral en mediaDificultadLote cuando count=0)
    const sActual =
      aux.pedidosActivosCount === 0
        ? mediaDificultadLote
        : aux.sumaDificultadActiva / aux.pedidosActivosCount;
    const sSuavizado =
      aux.pedidosActivosCount === 0
        ? (scoreDifPedido + mediaDificultadLote) / 2
        : (aux.sumaDificultadActiva + scoreDifPedido) /
          (aux.pedidosActivosCount + 1);
    const devNuevo = Math.abs(sSuavizado - mediaDificultadLote);
    const devActual = Math.abs(sActual - mediaDificultadLote);

    const sActiveVec = auxiliaresState
      .filter((r) => r.id === aux.id || r.pedidosActivosCount > 0)
      .map((r) =>
        r.id === aux.id
          ? (r.sumaDificultadActiva + scoreDifPedido) /
            (r.pedidosActivosCount + 1)
          : r.sumaDificultadActiva / r.pedidosActivosCount
      );
    const meanSActive =
      sActiveVec.reduce((sum, s) => sum + s, 0) / (sActiveVec.length || 1);
    const rmseS = Math.sqrt(
      sActiveVec.reduce((sum, s) => sum + Math.pow(s - meanSActive, 2), 0) /
        (sActiveVec.length || 1)
    );

    const rawDiffCost = Math.max(
      0,
      0.60 * devNuevo + 0.25 * (devNuevo - devActual) + 0.15 * rmseS
    );

    // 4. Protección anti-bloqueo (evitar dejar sin cupo pedidos restringidos restantes en el lote)
    let strandedFutureCount = 0;
    for (const rem of remainingOrders) {
      const feasibleBefore = auxiliaresState.some(
        (r) => r.cargaMinutos + getOrderTimeForAux(r, rem) <= r.capacidadDiaria + 1e-6
      );
      if (!feasibleBefore) continue;

      const feasibleAfter = auxiliaresState.some((r) => {
        const cargaSim = r.id === aux.id ? r.cargaMinutos + tiempoFase : r.cargaMinutos;
        return cargaSim + getOrderTimeForAux(r, rem) <= r.capacidadDiaria + 1e-6;
      });
      if (!feasibleAfter) {
        strandedFutureCount += 1;
      }
    }

    rawCandidates.push({
      aux,
      tiempoFase,
      prefScore,
      rawTimeCost,
      rawDiffCost,
      uNuevo,
      strandedFutureCount,
      expCombo: aux.experienciaSectorDificultad[expKey] || 0,
      expSector: aux.sectoresCount[sectorPedido] || 0,
    });
  }

  if (rawCandidates.length === 0) {
    return null;
  }

  // Priorizar candidatos que no dejen varados pedidos cuello de botella posteriores
  const minStranded = Math.min(...rawCandidates.map((c) => c.strandedFutureCount));
  const viable = rawCandidates.filter(
    (c) => c.strandedFutureCount === minStranded
  );

  // Escalar costos de tiempo y dificultad a [0, 1] manteniendo proporción con Pref_{i,j} ∈ [0, 1]
  const minT = Math.min(...viable.map((c) => c.rawTimeCost));
  const maxT = Math.max(...viable.map((c) => c.rawTimeCost));
  const spanT = Math.max(0.12, maxT - minT);

  const minD = Math.min(...viable.map((c) => c.rawDiffCost));
  const maxD = Math.max(...viable.map((c) => c.rawDiffCost));
  const spanD = Math.max(0.50, maxD - minD);

  for (const c of viable) {
    c.penTiempo = Math.min(1, (c.rawTimeCost - minT) / spanT);
    c.penDificultad = Math.min(1, (c.rawDiffCost - minD) / spanD);
    c.scoreMarginal =
      BALANCER_WEIGHTS.wp * c.prefScore -
      BALANCER_WEIGHTS.wt * c.penTiempo -
      BALANCER_WEIGHTS.ws * c.penDificultad;
  }

  // Ordenar por Score Marginal descendente + Aprendizaje Cruzado en empates técnicos
  viable.sort((a, b) => {
    const diffScore = (b.scoreMarginal ?? 0) - (a.scoreMarginal ?? 0);
    if (Math.abs(diffScore) > CROSS_TRAINING_SCORE_EPSILON) {
      return diffScore;
    }

    if (a.expCombo !== b.expCombo) {
      return a.expCombo - b.expCombo;
    }
    if (a.expSector !== b.expSector) {
      return a.expSector - b.expSector;
    }
    if (Math.abs(a.uNuevo - b.uNuevo) > 0.001) {
      return a.uNuevo - b.uNuevo;
    }
    return diffScore;
  });

  const winner = viable[0];
  return {
    selected: winner.aux,
    tiempoFaseIndividual: winner.tiempoFase,
    scoreMarginal: Math.round((winner.scoreMarginal ?? 0) * 10000) / 10000,
    scorePreferencia: winner.prefScore,
    ocupacionProyectadaPct: Math.round(winner.uNuevo * 1000) / 10,
  };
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
 * Asigna la fase activa de un pedido específico al auxiliar óptimo según el modelo Flow-Shop multicriterio.
 * Si ningún auxiliar cuenta con capacidad disponible (Cap_i), mantiene el pedido SIN_ASIGNAR.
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

  const decision = evaluateBestCandidateForOrder(
    auxiliaresState,
    pedido,
    mediaDificultadLote,
    []
  );

  if (!decision) {
    return {
      assigned: false,
      pedido,
      reason:
        "El pedido permanece SIN ASIGNAR: ningún auxiliar activo dispone de capacidad diaria suficiente (Cap_i) para asumir esta fase sin sobrecarga.",
    };
  }

  const fase = pedido.faseActual || "FASE_1_GRABACION";
  const updateData = buildPhaseAssignmentUpdateData(
    pedido,
    decision.selected.id,
    decision.tiempoFaseIndividual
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
    Math.round(
      (decision.selected.cargaMinutos + decision.tiempoFaseIndividual) * 10
    ) / 10;

  return {
    assigned: true,
    pedido: pedidoActualizado,
    auxiliarAsignado: {
      id: decision.selected.id,
      nombre: decision.selected.nombre,
      capacidad_diaria: decision.selected.capacidadDiaria,
      cargaMinutosActual: nuevaCarga,
      porcentajeOcupacion: decision.ocupacionProyectadaPct,
    },
    faseAsignada: fase,
    tiempoFaseAsignada: decision.tiempoFaseIndividual,
    scorePreferencia: decision.scorePreferencia,
    scoreMarginal: decision.scoreMarginal,
    nuevaCargaEstimada: nuevaCarga,
  };
}

/**
 * Reparto automático masivo bajo el Modelo Flow-Shop Bidireccional:
 * 1. Priorización jerárquica EDD (Cubetas ETA <=48h, 48-120h, >120h) + Cuellos de Botella + LPT + Score Dificultad.
 * 2. Evaluación secuencial con Score Marginal de Conveniencia (wp=0.35, wt=0.40, ws=0.25).
 * 3. Respeto estricto del techo de capacidad diaria Cap_i (336 min Aux 1; 480 min Aux 2..5).
 * 4. Desempate por Aprendizaje Cruzado (rotación de sector y dificultad).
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

  // Filtrar pedidos cuya fase activa requiere asignación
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

  // 1. Construir estado actual de los auxiliares activos
  const auxiliaresState = await buildAuxiliaresRuntimeState();
  if (auxiliaresState.length === 0) {
    throw new Error("No hay auxiliares activos disponibles para asignación.");
  }

  const now = new Date();

  const tiempoEstandarFase = (p: any) => {
    const fase = p.faseActual || "FASE_1_GRABACION";
    if (p.prefijoRel) {
      return calculatePhaseTimeForAuxiliar(
        fase,
        p.prefijoRel,
        null,
        p.cantidadItems
      );
    }
    return getTiempoFaseActiva(p);
  };

  // Contar cuántos auxiliares tienen capacidad disponible inicial para cada pedido pendiente
  const feasibleAuxCount = (p: any) =>
    auxiliaresState.filter(
      (aux) => aux.cargaMinutos + getOrderTimeForAux(aux, p) <= aux.capacidadDiaria + 1e-6
    ).length;

  // 2. Ordenamiento Jerárquico EDD + Protección Cuellos de Botella + LPT + Score Dificultad + FIFO
  pedidosSinAsignar.sort((a, b) => {
    const bucketA = getETABucket((a as any).fechaETA, now);
    const bucketB = getETABucket((b as any).fechaETA, now);
    if (bucketA !== bucketB) {
      return bucketA - bucketB;
    }

    // Dentro de la misma cubeta de urgencia, priorizar pedidos restringidos (<= 2 auxiliares factibles)
    const fA = feasibleAuxCount(a);
    const fB = feasibleAuxCount(b);
    const bottleneckA = fA > 0 && fA <= 2 ? fA : 99;
    const bottleneckB = fB > 0 && fB <= 2 ? fB : 99;
    if (bottleneckA !== bottleneckB) {
      return bottleneckA - bottleneckB;
    }

    const tA = tiempoEstandarFase(a);
    const tB = tiempoEstandarFase(b);
    if (Math.abs(tB - tA) > 0.01) {
      return tB - tA; // LPT: mayor esfuerzo estimado en fase activa primero
    }

    const diffScore = (b.scoreDificultad || 0) - (a.scoreDificultad || 0);
    if (Math.abs(diffScore) > 0.01) {
      return diffScore;
    }

    if ((a as any).fechaETA && (b as any).fechaETA) {
      const etaDiff =
        new Date((a as any).fechaETA).getTime() -
        new Date((b as any).fechaETA).getTime();
      if (etaDiff !== 0) return etaDiff;
    }

    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  // Calcular dificultad media del lote diario completo (activos en cola + lote pendiente)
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
  const noAsignados: Array<{
    pedidoId: string;
    codigoCompleto: string;
    faseActual: string;
    motivo: string;
  }> = [];

  // 3. Asignación secuencial evaluando Score_{i,j,k}, lookahead de cuellos de botella y techo Cap_i
  for (let idx = 0; idx < pedidosSinAsignar.length; idx++) {
    const pedido = pedidosSinAsignar[idx];
    const remainingOrders = pedidosSinAsignar.slice(idx + 1);

    const decision = evaluateBestCandidateForOrder(
      auxiliaresState,
      pedido,
      mediaDificultadLote,
      remainingOrders
    );

    if (!decision) {
      noAsignados.push({
        pedidoId: pedido.id,
        codigoCompleto: pedido.codigoCompleto,
        faseActual: pedido.faseActual || "FASE_1_GRABACION",
        motivo:
          "Capacidad diaria máxima alcanzada en todos los auxiliares compatibles.",
      });
      continue;
    }

    const bestAux = decision.selected;
    const tiempoFase = decision.tiempoFaseIndividual;
    const fase = pedido.faseActual || "FASE_1_GRABACION";
    const sector = pedido.prefijoRel?.categoria_sector || "VARIOS";
    const dif = pedido.nivelDificultad || "Media";
    const expKey = `${sector}__${dif}`;

    // Actualizar estado dinámico en memoria para las siguientes iteraciones del lote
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

    resultados.push({
      pedido: updated,
      faseAsignada: fase,
      tiempoFaseAsignada: tiempoFase,
      scorePreferencia: decision.scorePreferencia,
      scoreMarginal: decision.scoreMarginal,
      etaBucket: getETABucket((pedido as any).fechaETA, now),
      auxiliarAsignado: {
        id: bestAux.id,
        nombre: bestAux.nombre,
        capacidad_diaria: bestAux.capacidadDiaria,
        cargaMinutosActual: nuevaCargaRedondeada,
        porcentajeOcupacion: decision.ocupacionProyectadaPct,
      },
      nuevaCargaEstimada: nuevaCargaRedondeada,
    });
  }

  return {
    asignadosCount: resultados.length,
    sinAsignarPorCapacidadCount: noAsignados.length,
    detalles: resultados,
    noAsignados,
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
