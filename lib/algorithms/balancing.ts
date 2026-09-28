import { prisma } from "../prisma";
import { EstadoPedido, RolUsuario, FasePedido, EstadoEtapa } from "../types";

export interface AuxiliarCargaSummary {
  id: string;
  nombre: string;
  email: string;
  capacidad_diaria: number;
  cargaMinutosActual: number;
  pedidosPendientesCount: number;
  porcentajeOcupacion: number;
  sectoresAsignados?: Record<string, number>;
  fasesAsignadas?: Record<string, number>;
}

/**
 * Retorna el tiempo en minutos correspondiente a la fase activa de un pedido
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
 * Obtiene la carga actual de todos los auxiliares activos.
 * Solo se consideran pedidos en estado EN_PROCESO y se contabiliza
 * ÚNICAMENTE el tiempo de la fase activa que el auxiliar tiene asignada.
 */
export async function getAuxiliaresWorkload(): Promise<AuxiliarCargaSummary[]> {
  const auxiliares = await prisma.usuario.findMany({
    where: {
      rol: RolUsuario.AUXILIAR,
      activo: true,
    },
    include: {
      pedidosAsignados: {
        where: {
          estado: EstadoPedido.EN_PROCESO,
        },
        include: {
          prefijoRel: true,
        },
      },
    },
    orderBy: {
      nombre: "asc",
    },
  });

  return auxiliares.map((aux) => {
    // Sumar únicamente los minutos de la fase activa de cada pedido asignado al auxiliar
    const cargaMinutosActual = aux.pedidosAsignados.reduce((sum, p) => {
      // Verificar si este auxiliar es el asignado a la fase activa
      const minutosFase = getTiempoFaseActiva(p);
      return sum + minutosFase;
    }, 0);

    const pedidosPendientesCount = aux.pedidosAsignados.length;
    const porcentajeOcupacion =
      aux.capacidad_diaria > 0
        ? Math.round((cargaMinutosActual / aux.capacidad_diaria) * 1000) / 10
        : 0;

    const sectoresAsignados: Record<string, number> = {};
    const fasesAsignadas: Record<string, number> = {};

    for (const p of aux.pedidosAsignados) {
      const sector = p.prefijoRel?.categoria_sector || "OTROS";
      sectoresAsignados[sector] = (sectoresAsignados[sector] || 0) + 1;

      const fase = p.faseActual || "FASE_1_GRABACION";
      fasesAsignadas[fase] = (fasesAsignadas[fase] || 0) + 1;
    }

    return {
      id: aux.id,
      nombre: aux.nombre,
      email: aux.email,
      capacidad_diaria: aux.capacidad_diaria,
      cargaMinutosActual: Math.round(cargaMinutosActual * 10) / 10,
      pedidosPendientesCount,
      porcentajeOcupacion,
      sectoresAsignados,
      fasesAsignadas,
    };
  });
}

/**
 * Selecciona el auxiliar óptimo para la fase activa de un pedido, aplicando:
 * 1. PRIORIDAD MÁXIMA: Balanceo de tiempo/carga acumulada (evita sobrecargar).
 * 2. EQUIDAD Y ROTACIÓN (DESEMPATE/TOLERANCIA): Si varios auxiliares tienen cargas similares
 *    (dentro de 30 min), se asigna al auxiliar que menos pedidos de este sector/fase haya trabajado.
 */
function selectBestAuxiliar(
  auxiliaresState: Array<{
    id: string;
    nombre: string;
    cargaMinutos: number;
    pedidosCount: number;
    sectores: Record<string, number>;
    fases: Record<string, number>;
    dificultades: Record<string, number>;
    prefijos: Record<string, number>;
  }>,
  pedido: {
    esfuerzoMinutosEstimado: number;
    faseActual?: string;
    tiempoFase1Min?: number;
    tiempoFase2Min?: number;
    tiempoFase3Min?: number;
    scoreDificultad?: number;
    nivelDificultad?: string;
    prefijoRel?: {
      categoria_sector?: string;
      prefijo?: string;
    } | null;
  },
  toleranceMinutes: number = 30
) {
  if (auxiliaresState.length === 0) {
    throw new Error("No hay auxiliares activos disponibles.");
  }

  // 1. Carga mínima actual
  const minCarga = Math.min(...auxiliaresState.map((a) => a.cargaMinutos));

  // 2. Candidatos dentro del umbral de tolerancia
  const candidatos = auxiliaresState.filter(
    (a) => a.cargaMinutos <= minCarga + toleranceMinutes
  );

  const sectorPedido = pedido.prefijoRel?.categoria_sector || "VARIOS";
  const fasePedido = pedido.faseActual || "FASE_1_GRABACION";
  const dificultadPedido = pedido.nivelDificultad || "Media";
  const prefijoPedido = pedido.prefijoRel?.prefijo || "";

  // 3. Ordenar candidatos considerando Equidad y Variedad
  candidatos.sort((a, b) => {
    // Variedad por sector
    const countSectorA = a.sectores[sectorPedido] || 0;
    const countSectorB = b.sectores[sectorPedido] || 0;
    if (countSectorA !== countSectorB) {
      return countSectorA - countSectorB;
    }

    // Variedad por fase de importación (para que todos practiquen las 3 fases)
    const countFaseA = a.fases[fasePedido] || 0;
    const countFaseB = b.fases[fasePedido] || 0;
    if (countFaseA !== countFaseB) {
      return countFaseA - countFaseB;
    }

    // Variedad por dificultad
    const countDiffA = a.dificultades[dificultadPedido] || 0;
    const countDiffB = b.dificultades[dificultadPedido] || 0;
    if (countDiffA !== countDiffB) {
      return countDiffA - countDiffB;
    }

    // Variedad por prefijo
    const countPrefA = a.prefijos[prefijoPedido] || 0;
    const countPrefB = b.prefijos[prefijoPedido] || 0;
    if (countPrefA !== countPrefB) {
      return countPrefA - countPrefB;
    }

    // Carga acumulada más baja
    if (Math.abs(a.cargaMinutos - b.cargaMinutos) > 0.1) {
      return a.cargaMinutos - b.cargaMinutos;
    }

    // Menor cantidad total de pedidos
    return a.pedidosCount - b.pedidosCount;
  });

  return candidatos[0];
}

/**
 * Asigna la fase activa de un pedido específico al auxiliar óptimo
 */

export function getETABucket(fechaETA: Date, now: Date = new Date()): number {
  const diffMs = fechaETA.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffHours <= 48) {
    return 1; // 🔴 Rojo: <= 48 horas
  } else if (diffHours <= 120) {
    return 2; // 🟡 Amarillo: > 48h y <= 120h (5 días)
  } else {
    return 3; // 🟢 Verde: > 120h (> 5 días)
  }
}

export async function autoAssignOrder(pedidoId: string) {
  const pedido = await prisma.pedido.findUnique({
    where: { id: pedidoId },
    include: {
      prefijoRel: true,
    },
  });

  if (!pedido) {
    throw new Error(`Pedido no encontrado: ${pedidoId}`);
  }

  const auxiliares = await prisma.usuario.findMany({
    where: {
      rol: RolUsuario.AUXILIAR,
      activo: true,
    },
    include: {
      pedidosAsignados: {
        where: {
          estado: EstadoPedido.EN_PROCESO,
        },
        include: {
          prefijoRel: true,
        },
      },
    },
  });

  if (auxiliares.length === 0) {
    throw new Error("No hay auxiliares activos disponibles para asignación.");
  }

  const auxiliaresState = auxiliares.map((aux) => {
    const cargaMinutos = aux.pedidosAsignados.reduce(
      (sum, p) => sum + getTiempoFaseActiva(p),
      0
    );
    const sectores: Record<string, number> = {};
    const fases: Record<string, number> = {};
    const dificultades: Record<string, number> = {};
    const prefijos: Record<string, number> = {};

    for (const p of aux.pedidosAsignados) {
      const sec = p.prefijoRel?.categoria_sector || "OTROS";
      sectores[sec] = (sectores[sec] || 0) + 1;

      const f = p.faseActual || "FASE_1_GRABACION";
      fases[f] = (fases[f] || 0) + 1;

      const dif = p.nivelDificultad || "Media";
      dificultades[dif] = (dificultades[dif] || 0) + 1;

      const pre = p.prefijoRel?.prefijo || "";
      prefijos[pre] = (prefijos[pre] || 0) + 1;
    }

    return {
      id: aux.id,
      nombre: aux.nombre,
      cargaMinutos,
      pedidosCount: aux.pedidosAsignados.length,
      sectores,
      fases,
      dificultades,
      prefijos,
    };
  });

  const tiempoFase = getTiempoFaseActiva(pedido);
  const mejorAuxiliar = selectBestAuxiliar(auxiliaresState, pedido);

  // Determinar campos a actualizar según la fase activa
  const updateData: any = {
    auxiliarId: mejorAuxiliar.id,
    estado: EstadoPedido.EN_PROCESO,
    fechaAsignacion: new Date(),
  };

  const fase = pedido.faseActual || "FASE_1_GRABACION";
  if (fase === "FASE_1_GRABACION") {
    updateData.auxiliarFase1Id = mejorAuxiliar.id;
    if (pedido.etapa1_grabacion === EstadoEtapa.PENDIENTE) {
      updateData.etapa1_grabacion = EstadoEtapa.EN_PROCESO;
    }
  } else if (fase === "FASE_2_CLASIFICACION") {
    updateData.auxiliarFase2Id = mejorAuxiliar.id;
    if (pedido.etapa2_clasificacion === EstadoEtapa.PENDIENTE) {
      updateData.etapa2_clasificacion = EstadoEtapa.EN_PROCESO;
    }
  } else if (fase === "FASE_3_LIQUIDACION") {
    updateData.auxiliarFase3Id = mejorAuxiliar.id;
    if (pedido.etapa3_liquidacion === EstadoEtapa.PENDIENTE) {
      updateData.etapa3_liquidacion = EstadoEtapa.EN_PROCESO;
    }
  }

  const pedidoActualizado = await prisma.pedido.update({
    where: { id: pedidoId },
    data: updateData,
    include: {
      auxiliar: true,
      auxiliarFase1: true,
      auxiliarFase2: true,
      auxiliarFase3: true,
      prefijoRel: true,
    },
  });

  return {
    pedido: pedidoActualizado,
    auxiliarAsignado: mejorAuxiliar,
    faseAsignada: fase,
    tiempoFaseAsignada: tiempoFase,
    nuevaCargaEstimada:
      Math.round((mejorAuxiliar.cargaMinutos + tiempoFase) * 10) / 10,
  };
}

/**
 * Asigna automáticamente todos los pedidos que tengan su fase actual pendiente de asignación.
 *
 * Algoritmo LPT (Longest Processing Time First) por Fase:
 * 1. Identifica los pedidos cuya fase actual no tiene auxiliar asignado.
 * 2. Ordena los pedidos según el tiempo de su fase activa en forma descendente (LPT).
 * 3. Asigna la fase al auxiliar con menor carga de trabajo activa, aplicando rotación de equidad.
 */
export async function autoAssignPendingOrders() {
  // 1. Obtener todos los pedidos que requieren asignación en su fase actual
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
      prefijoRel: true,
    },
  });

  // Filtrar pedidos que no tengan auxiliar asignado a su fase activa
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
      detalles: [],
    };
  }

    const now = new Date();

  // 2. Ordenamiento Jerárquico: ETA Bucket -> LPT -> Score Dificultad
  pedidosSinAsignar.sort((a, b) => {
    // Si la DB no tiene fechaETA aún, simulamos/hacemos fallback a fechaIngreso + 7 días para no romper.
    // Si la añaden al esquema después, (a as any).fechaETA la tomará correctamente.
    const fechaETAA = (a as any).fechaETA || new Date(a.createdAt.getTime() + 7 * 24 * 60 * 60 * 1000);
    const fechaETAB = (b as any).fechaETA || new Date(b.createdAt.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Prioridad 1: Cubeta de Urgencia (Rojo = 1, Amarillo = 2, Verde = 3)
    const bucketA = getETABucket(fechaETAA, now);
    const bucketB = getETABucket(fechaETAB, now);

    if (bucketA !== bucketB) {
      return bucketA - bucketB; // Menor número = Mayor prioridad
    }

    // Prioridad 2: LPT (Mayor tiempo de Fase Activa primero)
    const tiempoFaseA = getTiempoFaseActiva(a);
    const tiempoFaseB = getTiempoFaseActiva(b);

    if (tiempoFaseB !== tiempoFaseA) {
      return tiempoFaseB - tiempoFaseA;
    }

    // Prioridad 3: Score de Dificultad (Mayor score primero)
    const diffScore = (b.scoreDificultad || 0) - (a.scoreDificultad || 0);
    if (Math.abs(diffScore) > 0.01) {
      return diffScore;
    }

    // Prioridad 4: Fecha de creación (FIFO)
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  // 3. Obtener auxiliares activos con sus pedidos actuales EN_PROCESO
  const auxiliaresDb = await prisma.usuario.findMany({
    where: {
      rol: RolUsuario.AUXILIAR,
      activo: true,
    },
    include: {
      pedidosAsignados: {
        where: {
          estado: EstadoPedido.EN_PROCESO,
        },
        include: {
          prefijoRel: true,
        },
      },
    },
  });

  if (auxiliaresDb.length === 0) {
    throw new Error("No hay auxiliares activos disponibles para asignación.");
  }

  // Inicializar estado en memoria
  const auxiliaresState = auxiliaresDb.map((aux) => {
    const cargaMinutos = aux.pedidosAsignados.reduce(
      (sum, p) => sum + getTiempoFaseActiva(p),
      0
    );
    const sectores: Record<string, number> = {};
    const fases: Record<string, number> = {};
    const dificultades: Record<string, number> = {};
    const prefijos: Record<string, number> = {};

    for (const p of aux.pedidosAsignados) {
      const sec = p.prefijoRel?.categoria_sector || "OTROS";
      sectores[sec] = (sectores[sec] || 0) + 1;

      const f = p.faseActual || "FASE_1_GRABACION";
      fases[f] = (fases[f] || 0) + 1;

      const dif = p.nivelDificultad || "Media";
      dificultades[dif] = (dificultades[dif] || 0) + 1;

      const pre = p.prefijoRel?.prefijo || "";
      prefijos[pre] = (prefijos[pre] || 0) + 1;
    }

    return {
      id: aux.id,
      nombre: aux.nombre,
      cargaMinutos,
      pedidosCount: aux.pedidosAsignados.length,
      sectores,
      fases,
      dificultades,
      prefijos,
    };
  });

  // 4. Asignar secuencialmente cada pedido (fase más pesada primero)
  const resultados = [];

  for (const pedido of pedidosSinAsignar) {
    const tiempoFase = getTiempoFaseActiva(pedido);
    const bestAux = selectBestAuxiliar(auxiliaresState, pedido, 30);

    // Actualizar estado en memoria
    bestAux.cargaMinutos += tiempoFase;
    bestAux.pedidosCount += 1;

    const sector = pedido.prefijoRel?.categoria_sector || "VARIOS";
    bestAux.sectores[sector] = (bestAux.sectores[sector] || 0) + 1;

    const fase = pedido.faseActual || "FASE_1_GRABACION";
    bestAux.fases[fase] = (bestAux.fases[fase] || 0) + 1;

    const dif = pedido.nivelDificultad || "Media";
    bestAux.dificultades[dif] = (bestAux.dificultades[dif] || 0) + 1;

    const pref = pedido.prefijoRel?.prefijo || "";
    bestAux.prefijos[pref] = (bestAux.prefijos[pref] || 0) + 1;

    // Actualizar en Base de Datos
    const updateData: any = {
      auxiliarId: bestAux.id,
      estado: EstadoPedido.EN_PROCESO,
      fechaAsignacion: new Date(),
    };

    if (fase === "FASE_1_GRABACION") {
      updateData.auxiliarFase1Id = bestAux.id;
      if (pedido.etapa1_grabacion === EstadoEtapa.PENDIENTE) {
        updateData.etapa1_grabacion = EstadoEtapa.EN_PROCESO;
      }
    } else if (fase === "FASE_2_CLASIFICACION") {
      updateData.auxiliarFase2Id = bestAux.id;
      if (pedido.etapa2_clasificacion === EstadoEtapa.PENDIENTE) {
        updateData.etapa2_clasificacion = EstadoEtapa.EN_PROCESO;
      }
    } else if (fase === "FASE_3_LIQUIDACION") {
      updateData.auxiliarFase3Id = bestAux.id;
      if (pedido.etapa3_liquidacion === EstadoEtapa.PENDIENTE) {
        updateData.etapa3_liquidacion = EstadoEtapa.EN_PROCESO;
      }
    }

    const updated = await prisma.pedido.update({
      where: { id: pedido.id },
      data: updateData,
      include: {
        auxiliar: true,
        auxiliarFase1: true,
        auxiliarFase2: true,
        auxiliarFase3: true,
        prefijoRel: true,
      },
    });

    resultados.push({
      pedido: updated,
      faseAsignada: fase,
      tiempoFaseAsignada: tiempoFase,
      auxiliarAsignado: {
        id: bestAux.id,
        nombre: bestAux.nombre,
        cargaMinutosActual: Math.round(bestAux.cargaMinutos * 10) / 10,
      },
      nuevaCargaEstimada: Math.round(bestAux.cargaMinutos * 10) / 10,
    });
  }

  return {
    asignadosCount: resultados.length,
    detalles: resultados,
  };
}
