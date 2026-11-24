import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { EstadoEtapa, EstadoPedido } from "@/lib/types";
import { recalculatePhaseTimeForManualAssignment } from "@/lib/algorithms/balancing";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const pedido = await prisma.pedido.findUnique({
      where: { id },
      include: {
        prefijoRel: true,
        auxiliar: true,
      },
    });
    if (!pedido) {
      return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    }
    return NextResponse.json(pedido);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al consultar pedido", details: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      etapa1_grabacion,
      etapa2_clasificacion,
      etapa3_liquidacion,
      auxiliarId,
      estado,
      fechaETA,
    } = body;

    const actual = await prisma.pedido.findUnique({
      where: { id },
    });

    if (!actual) {
      return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    }

    const nextEtapa1 = etapa1_grabacion ?? actual.etapa1_grabacion;
    const nextEtapa2 = etapa2_clasificacion ?? actual.etapa2_clasificacion;
    const nextEtapa3 = etapa3_liquidacion ?? actual.etapa3_liquidacion;

    // Calcular la nueva fase activa según el progreso de las 3 etapas
    let nextFaseActual: any = actual.faseActual;
    let nextEstado = estado ?? actual.estado;
    let fechaFinalizacion = actual.fechaFinalizacion;

    if (
      nextEtapa1 === EstadoEtapa.COMPLETADO &&
      nextEtapa2 === EstadoEtapa.COMPLETADO &&
      nextEtapa3 === EstadoEtapa.COMPLETADO
    ) {
      nextFaseActual = "FINALIZADO";
      nextEstado = EstadoPedido.FINALIZADO;
      fechaFinalizacion = fechaFinalizacion || new Date();
    } else if (nextEtapa1 !== EstadoEtapa.COMPLETADO) {
      nextFaseActual = "FASE_1_GRABACION";
    } else if (nextEtapa2 !== EstadoEtapa.COMPLETADO) {
      nextFaseActual = "FASE_2_CLASIFICACION";
    } else {
      nextFaseActual = "FASE_3_LIQUIDACION";
    }

    // Si hubo reapertura
    if (actual.estado === EstadoPedido.FINALIZADO && nextEstado !== EstadoPedido.FINALIZADO) {
      fechaFinalizacion = null;
    }

    const dataToUpdate: any = {
      etapa1_grabacion: nextEtapa1,
      etapa2_clasificacion: nextEtapa2,
      etapa3_liquidacion: nextEtapa3,
      faseActual: nextFaseActual,
      estado: nextEstado,
      fechaFinalizacion,
    };

    if (fechaETA !== undefined) {
      const parsedETA = fechaETA ? new Date(fechaETA) : null;
      dataToUpdate.fechaETA =
        parsedETA && !isNaN(parsedETA.getTime()) ? parsedETA : null;
    }

    // Detectar si avanzó de fase para dejar la nueva fase pendiente de reparto si no tiene auxiliar
    const faseCambio = actual.faseActual !== nextFaseActual;
    if (faseCambio && nextFaseActual !== "FINALIZADO") {
      if (nextFaseActual === "FASE_1_GRABACION") {
        dataToUpdate.auxiliarId = actual.auxiliarFase1Id || null;
        dataToUpdate.estado = actual.auxiliarFase1Id
          ? EstadoPedido.EN_PROCESO
          : EstadoPedido.SIN_ASIGNAR;
      } else if (nextFaseActual === "FASE_2_CLASIFICACION") {
        dataToUpdate.auxiliarId = actual.auxiliarFase2Id || null;
        dataToUpdate.estado = actual.auxiliarFase2Id
          ? EstadoPedido.EN_PROCESO
          : EstadoPedido.SIN_ASIGNAR;
      } else if (nextFaseActual === "FASE_3_LIQUIDACION") {
        dataToUpdate.auxiliarId = actual.auxiliarFase3Id || null;
        dataToUpdate.estado = actual.auxiliarFase3Id
          ? EstadoPedido.EN_PROCESO
          : EstadoPedido.SIN_ASIGNAR;
      }
    }

    // Asignación explícita de auxiliar (recalculando T_{i,j,k} con la matriz del auxiliar)
    if (auxiliarId !== undefined) {
      const targetAuxId = auxiliarId || null;
      dataToUpdate.auxiliarId = targetAuxId;

      if (targetAuxId) {
        dataToUpdate.estado = EstadoPedido.EN_PROCESO;
        if (!actual.fechaAsignacion) {
          dataToUpdate.fechaAsignacion = new Date();
        }
      } else {
        dataToUpdate.estado = EstadoPedido.SIN_ASIGNAR;
      }

      // Asignar al campo específico de la fase activa y actualizar su tiempo proyectado
      const faseDestino = dataToUpdate.faseActual || actual.faseActual;
      if (faseDestino === "FASE_1_GRABACION") {
        dataToUpdate.auxiliarFase1Id = targetAuxId;
      } else if (faseDestino === "FASE_2_CLASIFICACION") {
        dataToUpdate.auxiliarFase2Id = targetAuxId;
      } else if (faseDestino === "FASE_3_LIQUIDACION") {
        dataToUpdate.auxiliarFase3Id = targetAuxId;
      }

      if (faseDestino !== "FINALIZADO") {
        const recalculatedTimes = await recalculatePhaseTimeForManualAssignment(
          id,
          faseDestino,
          targetAuxId
        );
        Object.assign(dataToUpdate, recalculatedTimes);
      }
    }

    const updated = await prisma.pedido.update({
      where: { id },
      data: dataToUpdate,
      include: {
        prefijoRel: {
          include: { tipoMercancia: true },
        },
        auxiliar: true,
        auxiliarFase1: true,
        auxiliarFase2: true,
        auxiliarFase3: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al actualizar pedido", details: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.pedido.delete({
      where: { id },
    });
    return NextResponse.json({ success: true, message: "Pedido eliminado" });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al eliminar pedido", details: error.message },
      { status: 500 }
    );
  }
}
