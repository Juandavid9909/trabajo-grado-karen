import { prisma } from "../prisma";
import { EstadoPedido, RolUsuario } from "../types";

export interface AuxiliarCargaSummary {
  id: string;
  nombre: string;
  email: string;
  capacidad_diaria: number;
  cargaMinutosActual: number;
  pedidosPendientesCount: number;
  porcentajeOcupacion: number;
  sectoresAsignados?: Record<string, number>;
}

/**
 * Obtiene la carga actual de todos los auxiliares activos.
 * Solo se consideran pedidos en estado EN_PROCESO (asignados y no finalizados).
 * Los pedidos SIN_ASIGNAR no suman minutos a ningún auxiliar.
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
    const cargaMinutosActual = aux.pedidosAsignados.reduce(
      (sum, p) => sum + (p.esfuerzoMinutosEstimado || 0),
      0
    );
    const pedidosPendientesCount = aux.pedidosAsignados.length;
    const porcentajeOcupacion =
      aux.capacidad_diaria > 0
        ? Math.round((cargaMinutosActual / aux.capacidad_diaria) * 1000) / 10
        : 0;

    const sectoresAsignados: Record<string, number> = {};
    for (const p of aux.pedidosAsignados) {
      const sector = p.prefijoRel?.categoria_sector || "OTROS";
      sectoresAsignados[sector] = (sectoresAsignados[sector] || 0) + 1;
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
    };
  });
}

/**
 * Selecciona el auxiliar óptimo para un pedido dado, aplicando:
 * 1. PRIORIDAD MÁXIMA: Balanceo de tiempo/carga acumulada (evita sobrecargar auxiliares).
 * 2. EQUIDAD Y ROTACIÓN (DESEMPATE/TOLERANCIA): Si varios auxiliares tienen cargas similares
 *    (dentro de una ventana de tolerancia), se asigna al auxiliar que menos pedidos de este
 *    sector/complejidad haya recibido, fomentando el aprendizaje cruzado y variedad.
 */
function selectBestAuxiliar(
  auxiliaresState: Array<{
    id: string;
    nombre: string;
    cargaMinutos: number;
    pedidosCount: number;
    sectores: Record<string, number>;
    dificultades: Record<string, number>;
    prefijos: Record<string, number>;
  }>,
  pedido: {
    esfuerzoMinutosEstimado: number;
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

  // 1. Encontrar la carga mínima actual
  const minCarga = Math.min(...auxiliaresState.map((a) => a.cargaMinutos));

  // 2. Candidatos elegibles dentro del umbral de tolerancia de carga mínima
  // Si la diferencia supera la tolerancia (ej. 4000 min vs 200 min), el sobrecargado queda EXCLUIDO
  const candidatos = auxiliaresState.filter(
    (a) => a.cargaMinutos <= minCarga + toleranceMinutes
  );

  const sectorPedido = pedido.prefijoRel?.categoria_sector || "VARIOS";
  const dificultadPedido = pedido.nivelDificultad || "Media";
  const prefijoPedido = pedido.prefijoRel?.prefijo || "";

  // 3. Ordenar candidatos considerando Equidad y Variedad
  candidatos.sort((a, b) => {
    // Criterio 1 de variedad: Menor cantidad de pedidos de este sector (aprender nuevas categorías)
    const countSectorA = a.sectores[sectorPedido] || 0;
    const countSectorB = b.sectores[sectorPedido] || 0;
    if (countSectorA !== countSectorB) {
      return countSectorA - countSectorB;
    }

    // Criterio 2 de variedad: Menor cantidad de pedidos de este nivel de dificultad
    const countDiffA = a.dificultades[dificultadPedido] || 0;
    const countDiffB = b.dificultades[dificultadPedido] || 0;
    if (countDiffA !== countDiffB) {
      return countDiffA - countDiffB;
    }

    // Criterio 3 de variedad: Menor cantidad de pedidos de este prefijo específico
    const countPrefA = a.prefijos[prefijoPedido] || 0;
    const countPrefB = b.prefijos[prefijoPedido] || 0;
    if (countPrefA !== countPrefB) {
      return countPrefA - countPrefB;
    }

    // Criterio 4: Carga acumulada más baja
    if (Math.abs(a.cargaMinutos - b.cargaMinutos) > 0.1) {
      return a.cargaMinutos - b.cargaMinutos;
    }

    // Criterio 5: Menor número total de pedidos
    return a.pedidosCount - b.pedidosCount;
  });

  return candidatos[0];
}

/**
 * Asigna un pedido específico al auxiliar óptimo según carga y equidad
 */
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
      (sum, p) => sum + (p.esfuerzoMinutosEstimado || 0),
      0
    );
    const sectores: Record<string, number> = {};
    const dificultades: Record<string, number> = {};
    const prefijos: Record<string, number> = {};

    for (const p of aux.pedidosAsignados) {
      const sec = p.prefijoRel?.categoria_sector || "OTROS";
      sectores[sec] = (sectores[sec] || 0) + 1;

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
      dificultades,
      prefijos,
    };
  });

  const mejorAuxiliar = selectBestAuxiliar(auxiliaresState, pedido);

  const pedidoActualizado = await prisma.pedido.update({
    where: { id: pedidoId },
    data: {
      auxiliarId: mejorAuxiliar.id,
      estado: EstadoPedido.EN_PROCESO,
      fechaAsignacion: new Date(),
    },
    include: {
      auxiliar: true,
      prefijoRel: true,
    },
  });

  return {
    pedido: pedidoActualizado,
    auxiliarAsignado: mejorAuxiliar,
    nuevaCargaEstimada:
      Math.round(
        (mejorAuxiliar.cargaMinutos + pedido.esfuerzoMinutosEstimado) * 10
      ) / 10,
  };
}

/**
 * Asigna automáticamente todos los pedidos que se encuentren en estado SIN_ASIGNAR.
 *
 * Algoritmo LPT (Longest Processing Time First) + Equidad Multicriterio:
 * 1. Ordena los pedidos pendientes de mayor a menor tiempo de SLA estimado y complejidad.
 * 2. Asigna cada pedido al auxiliar con menor carga de trabajo (dando máxima prioridad al balanceo).
 * 3. En rangos de carga balanceada, rota los sectores y tipos de pedido para garantizar equidad formativa.
 */
export async function autoAssignPendingOrders() {
  // 1. Obtener todos los pedidos pendientes de reparto
  const pedidosSinAsignar = await prisma.pedido.findMany({
    where: {
      OR: [
        { estado: EstadoPedido.SIN_ASIGNAR },
        { auxiliarId: null },
      ],
    },
    include: {
      prefijoRel: true,
    },
  });

  if (pedidosSinAsignar.length === 0) {
    return {
      asignadosCount: 0,
      detalles: [],
    };
  }

  // 2. Limpieza de seguridad: Si tenían un auxiliarId residual previo, limpiarlo
  await prisma.pedido.updateMany({
    where: {
      id: { in: pedidosSinAsignar.map((p) => p.id) },
    },
    data: {
      auxiliarId: null,
      estado: EstadoPedido.SIN_ASIGNAR,
    },
  });

  // 3. Ordenar pedidos por complejidad / tiempo estimado DESCENDENTE (LPT - Graham's algorithm)
  // De esta manera los pedidos más pesados (ej. 4000 min) se reparten primero en auxiliares distintos
  pedidosSinAsignar.sort((a, b) => {
    // Prioridad 1: Mayor tiempo estimado de gestión (minutos)
    const diffMinutos =
      (b.esfuerzoMinutosEstimado || 0) - (a.esfuerzoMinutosEstimado || 0);
    if (Math.abs(diffMinutos) > 0.01) {
      return diffMinutos;
    }

    // Prioridad 2: Mayor score de dificultad
    const diffScore = (b.scoreDificultad || 0) - (a.scoreDificultad || 0);
    if (Math.abs(diffScore) > 0.01) {
      return diffScore;
    }

    // Prioridad 3: FIFO por fecha de creación
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  // 4. Obtener auxiliares activos con sus pedidos actuales EN_PROCESO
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

  // Inicializar estado en memoria para el cálculo dinámico durante el lote
  const auxiliaresState = auxiliaresDb.map((aux) => {
    const cargaMinutos = aux.pedidosAsignados.reduce(
      (sum, p) => sum + (p.esfuerzoMinutosEstimado || 0),
      0
    );
    const sectores: Record<string, number> = {};
    const dificultades: Record<string, number> = {};
    const prefijos: Record<string, number> = {};

    for (const p of aux.pedidosAsignados) {
      const sec = p.prefijoRel?.categoria_sector || "OTROS";
      sectores[sec] = (sectores[sec] || 0) + 1;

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
      dificultades,
      prefijos,
    };
  });

  // 5. Asignar secuencialmente cada pedido (del más complejo al más sencillo)
  const resultados = [];

  for (const pedido of pedidosSinAsignar) {
    const bestAux = selectBestAuxiliar(auxiliaresState, pedido, 30);

    // Actualizar estado en memoria
    bestAux.cargaMinutos += pedido.esfuerzoMinutosEstimado;
    bestAux.pedidosCount += 1;

    const sector = pedido.prefijoRel?.categoria_sector || "VARIOS";
    bestAux.sectores[sector] = (bestAux.sectores[sector] || 0) + 1;

    const dif = pedido.nivelDificultad || "Media";
    bestAux.dificultades[dif] = (bestAux.dificultades[dif] || 0) + 1;

    const pref = pedido.prefijoRel?.prefijo || "";
    bestAux.prefijos[pref] = (bestAux.prefijos[pref] || 0) + 1;

    // Actualizar en Base de Datos
    const updated = await prisma.pedido.update({
      where: { id: pedido.id },
      data: {
        auxiliarId: bestAux.id,
        estado: EstadoPedido.EN_PROCESO,
        fechaAsignacion: new Date(),
      },
      include: {
        auxiliar: true,
        prefijoRel: true,
      },
    });

    resultados.push({
      pedido: updated,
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
