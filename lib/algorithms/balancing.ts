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
}

/**
 * Obtiene la carga actual de todos los auxiliares activos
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
          estado: {
            in: [EstadoPedido.EN_PROCESO, EstadoPedido.SIN_ASIGNAR],
          },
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

    return {
      id: aux.id,
      nombre: aux.nombre,
      email: aux.email,
      capacidad_diaria: aux.capacidad_diaria,
      cargaMinutosActual: Math.round(cargaMinutosActual * 10) / 10,
      pedidosPendientesCount,
      porcentajeOcupacion,
    };
  });
}

/**
 * Asigna un pedido específico al auxiliar con menor carga de trabajo (Greedy Load Balancing)
 */
export async function autoAssignOrder(pedidoId: string) {
  const pedido = await prisma.pedido.findUnique({
    where: { id: pedidoId },
  });

  if (!pedido) {
    throw new Error(`Pedido no encontrado: ${pedidoId}`);
  }

  const auxiliares = await getAuxiliaresWorkload();

  if (auxiliares.length === 0) {
    throw new Error("No hay auxiliares activos disponibles para asignación.");
  }

  // Ordenar según menor carga acumulada; en caso de empate, menor cantidad de pedidos
  const mejorAuxiliar = [...auxiliares].sort((a, b) => {
    if (a.cargaMinutosActual !== b.cargaMinutosActual) {
      return a.cargaMinutosActual - b.cargaMinutosActual;
    }
    return a.pedidosPendientesCount - b.pedidosPendientesCount;
  })[0];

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
        (mejorAuxiliar.cargaMinutosActual + pedido.esfuerzoMinutosEstimado) * 10
      ) / 10,
  };
}

/**
 * Asigna automáticamente todos los pedidos que se encuentren en estado SIN_ASIGNAR
 */
export async function autoAssignPendingOrders() {
  const pedidosSinAsignar = await prisma.pedido.findMany({
    where: {
      OR: [
        { estado: EstadoPedido.SIN_ASIGNAR },
        { auxiliarId: null },
      ],
    },
    orderBy: {
      fechaIngreso: "asc",
    },
  });

  const resultados = [];
  for (const pedido of pedidosSinAsignar) {
    const res = await autoAssignOrder(pedido.id);
    resultados.push(res);
  }

  return {
    asignadosCount: resultados.length,
    detalles: resultados,
  };
}
