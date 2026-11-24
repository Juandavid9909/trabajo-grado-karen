import { prisma } from "../prisma";
import { EstadoPedido, RolUsuario, EstadoEtapa } from "../types";
import { calculateSLA, calculatePhaseTimeForAuxiliar } from "./sla";
import { calculatePreferenceScore } from "./preferences";

// Ponderadores aprobados para el Score Marginal de Conveniencia (Sección 5, Pág. 9)
export const BALANCER_WEIGHTS = {
  wp: 0.35, // Premio por preferencia e idoneidad (Pref_{i,j})
  wt: 0.40, // Penalización por desbalance en tasa de ocupación (U_i)
  ws: 0.25, // Penalización por desbalance en dificultad promedio (S_i)
} as const;

// Umbral de empate técnico en Score_{i,j,k} para activar Aprendizaje Cruzado
const CROSS_TRAINING_SCORE_EPSILON = 0.05;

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
        select: { nivelDificultad: true, prefijoRel: { select: { categoria_sector: true } } },
      },
      pedidosFase2: {
        select: { nivelDificultad: true, prefijoRel: { select: { categoria_sector: true } } },
      },
      pedidosFase3: {
        select: { nivelDificultad: true, prefijoRel: { select: { categoria_sector: true } } },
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

    // Historial acumulado para Aprendizaje Cruzado (fases históricas + activas)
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
 * Evalúa el Score Marginal de Conveniencia Score_{i,j,k} (Pág. 9) para todos los auxiliares
 * que cumplan la restricción estricta de techo diario (Carga_i + T_{i,j,k} <= Cap_i).
 *
 * Score_{i,j,k} = wp * Pref_{i,j} - wt * |U_i^(nuevo) - Ū_grupo^(nuevo)| - ws * (|S̄_i^(nuevo) - S̄_lote| / 5)
 *
 * Desempate (Opción A): Si dos candidatos están a <= 0.05 en Score_{i,j,k}, aplica
 * Aprendizaje Cruzado eligiendo al de menor experiencia en (Sector + Nivel de Dificultad).
 */
function evaluateBestCandidateForOrder(
  auxiliaresState: AuxiliarRuntimeState[],
  pedido: any,
  mediaDificultadLote: number
): {
  selected: AuxiliarRuntimeState;
  tiempoFaseIndividual: number;
  scoreMarginal: number;
  scorePreferencia: number;
  ocupacionProyectadaPct: number;
} | null {
  const fase = pedido.faseActual || "FASE_1_GRABACION";
  const m = auxiliaresState.length;
  if (m === 0) return null;

  const sumaOcupacionActualTotal = auxiliaresState.reduce(
    (sum, a) => sum + (a.capacidadDiaria > 0 ? a.cargaMinutos / a.capacidadDiaria : 0),
    0
  );

  const sectorPedido = pedido.prefijoRel?.categoria_sector || "VARIOS";
  const dificultadPedido = pedido.nivelDificultad || "Media";
  const expKey = `${sectorPedido}__${dificultadPedido}`;
  const scoreDifPedido = pedido.scoreDificultad || 0;

  const evaluaciones: Array<{
    aux: AuxiliarRuntimeState;
    tiempoFase: number;
    scoreMarginal: number;
    prefScore: number;
    uNuevo: number;
    expCombo: number;
    expSector: number;
  }> = [];

  for (const aux of auxiliaresState) {
    const tp = aux.tiemposPrefijoMap.get(pedido.prefijoId) || null;
    const tiempoFase = pedido.prefijoRel
      ? calculatePhaseTimeForAuxiliar(
          fase,
          pedido.prefijoRel,
          tp,
          pedido.cantidadItems
        )
      : getTiempoFaseActiva(pedido);

    // Restricción estricta 2 (Pág. 8): Techo Máximo de Capacidad Diaria (Σ T_{i,j,k} <= Cap_i)
    if (aux.cargaMinutos + tiempoFase > aux.capacidadDiaria + 1e-6) {
      continue;
    }

    // 1. Score de Preferencia e Idoneidad Pref_{i,j} ∈ [0, 1]
    const prefResult = calculatePreferenceScore(aux.preferencia, tp, pedido);
    const prefScore = prefResult.score;

    // 2. Desbalance proyectado de Tasa de Ocupación U_i
    const uActualAux =
      aux.capacidadDiaria > 0 ? aux.cargaMinutos / aux.capacidadDiaria : 0;
    const uNuevo =
      aux.capacidadDiaria > 0
        ? (aux.cargaMinutos + tiempoFase) / aux.capacidadDiaria
        : 1;
    const uGrupoNuevo = (sumaOcupacionActualTotal - uActualAux + uNuevo) / m;
    const desbalanceOcupacion = Math.abs(uNuevo - uGrupoNuevo);

    // 3. Desbalance proyectado de Dificultad Promedio S̄_i (normalizado en escala [0, 1])
    const sNuevo =
      (aux.sumaDificultadActiva + scoreDifPedido) /
      (aux.pedidosActivosCount + 1);
    const desbalanceDificultadNorm = Math.abs(sNuevo - mediaDificultadLote) / 5.0;

    // Ecuación del Score Marginal de Conveniencia
    const scoreMarginal =
      BALANCER_WEIGHTS.wp * prefScore -
      BALANCER_WEIGHTS.wt * desbalanceOcupacion -
      BALANCER_WEIGHTS.ws * desbalanceDificultadNorm;

    evaluaciones.push({
      aux,
      tiempoFase,
      scoreMarginal,
      prefScore,
      uNuevo,
      expCombo: aux.experienciaSectorDificultad[expKey] || 0,
      expSector: aux.sectoresCount[sectorPedido] || 0,
    });
  }

  // Si ningún auxiliar tiene cupo disponible dentro de su Cap_i -> queda SIN_ASIGNAR
  if (evaluaciones.length === 0) {
    return null;
  }

  // Ordenar por Score Marginal descendente + Aprendizaje Cruzado en empates técnicos (Opción A)
  evaluaciones.sort((a, b) => {
    const diffScore = b.scoreMarginal - a.scoreMarginal;
    if (Math.abs(diffScore) > CROSS_TRAINING_SCORE_EPSILON) {
      return diffScore;
    }

    // Desempate por Aprendizaje Cruzado: menor experiencia en ese sector y nivel de dificultad
    if (a.expCombo !== b.expCombo) {
      return a.expCombo - b.expCombo;
    }
    if (a.expSector !== b.expSector) {
      return a.expSector - b.expSector;
    }

    // Menor tasa de ocupación proyectada U_i
    if (Math.abs(a.uNuevo - b.uNuevo) > 0.001) {
      return a.uNuevo - b.uNuevo;
    }

    return diffScore;
  });

  const winner = evaluaciones[0];
  return {
    selected: winner.aux,
    tiempoFaseIndividual: winner.tiempoFase,
    scoreMarginal: Math.round(winner.scoreMarginal * 10000) / 10000,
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

  // Calcular media de dificultad del lote activo + este pedido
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
    mediaDificultadLote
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
 * 1. Priorización jerárquica EDD (Cubetas ETA <=48h, 48-120h, >120h) + LPT por Fase Activa + Score Dificultad.
 * 2. Evaluación secuencial con Score Marginal de Conveniencia (wp=0.35, wt=0.40, ws=0.25).
 * 3. Respeto estricto del techo de capacidad diaria Cap_i (336 min Aux 1; 480 min Aux 2..5):
 *    si ningún auxiliar tiene cupo, el pedido permanece SIN_ASIGNAR.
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

  const now = new Date();

  // Calcular tiempo estándar base de la fase activa para ordenar justamente bajo LPT dentro de cada cubeta EDD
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

  // 1. Ordenamiento Jerárquico EDD + LPT + Score Dificultad + FIFO
  pedidosSinAsignar.sort((a, b) => {
    const bucketA = getETABucket((a as any).fechaETA, now);
    const bucketB = getETABucket((b as any).fechaETA, now);
    if (bucketA !== bucketB) {
      return bucketA - bucketB; // Grupo 1 (<=48h) -> Grupo 2 (48-120h) -> Grupo 3 (>120h)
    }

    // Si ambos tienen fechaETA dentro de la misma cubeta y uno vence mucho antes, LPT sigue mandando según Sección 4.2.b
    const tA = tiempoEstandarFase(a);
    const tB = tiempoEstandarFase(b);
    if (Math.abs(tB - tA) > 0.01) {
      return tB - tA; // LPT: mayor esfuerzo estimado en fase activa primero
    }

    const diffScore = (b.scoreDificultad || 0) - (a.scoreDificultad || 0);
    if (Math.abs(diffScore) > 0.01) {
      return diffScore; // Mayor complejidad primero
    }

    // Desempate por ETA más próxima (si existe) y luego FIFO de ingreso
    if ((a as any).fechaETA && (b as any).fechaETA) {
      const etaDiff =
        new Date((a as any).fechaETA).getTime() -
        new Date((b as any).fechaETA).getTime();
      if (etaDiff !== 0) return etaDiff;
    }

    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  // 2. Construir estado completo de auxiliares activos
  const auxiliaresState = await buildAuxiliaresRuntimeState();
  if (auxiliaresState.length === 0) {
    throw new Error("No hay auxiliares activos disponibles para asignación.");
  }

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

  // 3. Asignación secuencial evaluando Score_{i,j,k} y techo Cap_i
  for (const pedido of pedidosSinAsignar) {
    const decision = evaluateBestCandidateForOrder(
      auxiliaresState,
      pedido,
      mediaDificultadLote
    );

    if (!decision) {
      noAsignados.push({
        pedidoId: pedido.id,
        codigoCompleto: pedido.codigoCompleto,
        faseActual: pedido.faseActual || "FASE_1_GRABACION",
        motivo: "Capacidad diaria máxima alcanzada en todos los auxiliares compatibles.",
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
