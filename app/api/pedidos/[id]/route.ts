import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { EstadoEtapa, EstadoPedido } from "@/lib/types";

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

    // Si las 3 etapas están completadas, el pedido pasa automáticamente a FINALIZADO
    let nextEstado = estado ?? actual.estado;
    let fechaFinalizacion = actual.fechaFinalizacion;

    if (
      nextEtapa1 === EstadoEtapa.COMPLETADO &&
      nextEtapa2 === EstadoEtapa.COMPLETADO &&
      nextEtapa3 === EstadoEtapa.COMPLETADO
    ) {
      nextEstado = EstadoPedido.FINALIZADO;
      fechaFinalizacion = fechaFinalizacion || new Date();
    } else if (actual.estado === EstadoPedido.FINALIZADO && nextEstado !== EstadoPedido.FINALIZADO) {
      // Si se reabre
      fechaFinalizacion = null;
    } else if (auxiliarId && actual.estado === EstadoPedido.SIN_ASIGNAR) {
      nextEstado = EstadoPedido.EN_PROCESO;
    } else if (!auxiliarId && auxiliarId !== undefined) {
      nextEstado = EstadoPedido.SIN_ASIGNAR;
    }

    const dataToUpdate: any = {
      etapa1_grabacion: nextEtapa1,
      etapa2_clasificacion: nextEtapa2,
      etapa3_liquidacion: nextEtapa3,
      estado: nextEstado,
      fechaFinalizacion,
    };

    if (auxiliarId !== undefined) {
      dataToUpdate.auxiliarId = auxiliarId || null;
      if (auxiliarId && !actual.fechaAsignacion) {
        dataToUpdate.fechaAsignacion = new Date();
      }
    }

    const updated = await prisma.pedido.update({
      where: { id },
      data: dataToUpdate,
      include: {
        prefijoRel: true,
        auxiliar: true,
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
