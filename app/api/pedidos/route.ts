import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateDifficultyScore } from "@/lib/algorithms/difficulty";
import { calculateEstimatedTimeMinutes } from "@/lib/algorithms/sla";
import { autoAssignOrder } from "@/lib/algorithms/balancing";
import { EstadoPedido } from "@/lib/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const estado = searchParams.get("estado");
    const auxiliarId = searchParams.get("auxiliarId");

    const where: any = {};
    if (estado) {
      where.estado = estado;
    }
    if (auxiliarId) {
      where.OR = [
        { auxiliarId },
        { auxiliarFase1Id: auxiliarId },
        { auxiliarFase2Id: auxiliarId },
        { auxiliarFase3Id: auxiliarId },
      ];
    }

    const pedidos = await prisma.pedido.findMany({
      where,
      include: {
        prefijoRel: {
          include: { tipoMercancia: true },
        },
        auxiliar: true,
        auxiliarFase1: true,
        auxiliarFase2: true,
        auxiliarFase3: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(pedidos);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al obtener pedidos", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      prefijoId,
      consecutivo,
      autoAssign,
      lugar_nacionalizacion,
      via_transporte,
      cantidadItems,
      fechaETA,
    } = body;

    if (!prefijoId || !consecutivo) {
      return NextResponse.json(
        { error: "Prefijo y Consecutivo son requeridos" },
        { status: 400 }
      );
    }

    const prefijo = await prisma.caracterizacionPrefijo.findUnique({
      where: { id: prefijoId },
      include: { tipoMercancia: true },
    });

    if (!prefijo) {
      return NextResponse.json(
        { error: "Prefijo no encontrado" },
        { status: 404 }
      );
    }

    const formattedConsecutivo = String(consecutivo).trim().padStart(5, "0");
    const codigoCompleto = `${prefijo.prefijo}-${formattedConsecutivo}`;

    // Verificar si ya existe
    const existente = await prisma.pedido.findUnique({
      where: { codigoCompleto },
    });

    if (existente) {
      return NextResponse.json(
        { error: `El pedido con código ${codigoCompleto} ya está registrado` },
        { status: 409 }
      );
    }

    // Tomar aduana, vía y cantidad de ítems seleccionadas (o por defecto las del prefijo)
    const finalItems = Number(cantidadItems) > 0 ? Number(cantidadItems) : prefijo.items_promedio;
    const finalAduana = lugar_nacionalizacion || prefijo.lugar_nacionalizacion;
    const finalVia = via_transporte || prefijo.via_transporte;

    // Calcular dificultad y SLA específicos para la cantidad real de este despacho
    const diff = calculateDifficultyScore({
      ...prefijo,
      items_promedio: finalItems,
      lugar_nacionalizacion: finalAduana,
      via_transporte: finalVia,
      tipo_mercancia: prefijo.tipoMercancia,
    } as any);
    const sla = calculateEstimatedTimeMinutes({
      ...prefijo,
      items_promedio: finalItems,
    });

    const parsedETA = fechaETA ? new Date(fechaETA) : null;
    const validETA =
      parsedETA && !isNaN(parsedETA.getTime()) ? parsedETA : null;

    // Crear el pedido (tiempoClasificacionMin ya incluye los +30m de VUCE si aplica)
    const pedido = await prisma.pedido.create({
      data: {
        prefijoId: prefijo.id,
        consecutivo: formattedConsecutivo,
        codigoCompleto,
        lugar_nacionalizacion: finalAduana,
        via_transporte: finalVia,
        cantidadItems: finalItems,
        fechaETA: validETA,
        scoreDificultad: diff.score,
        nivelDificultad: diff.nivel,
        esfuerzoMinutosEstimado: sla.tiempoTotalMinutos,
        tiempoFase1Min: sla.tiempoGrabacionMin,
        tiempoFase2Min: sla.tiempoClasificacionMin,
        tiempoFase3Min: sla.tiempoLiquidacionMin,
        faseActual: "FASE_1_GRABACION",
        estado: EstadoPedido.SIN_ASIGNAR,
      },
      include: {
        prefijoRel: {
          include: { tipoMercancia: true },
        },
        auxiliar: true,
      },
    });

    // Si se solicitó asignación automática inmediata
    if (autoAssign) {
      try {
        const asignacion = await autoAssignOrder(pedido.id);
        if (!asignacion.assigned) {
          return NextResponse.json(
            {
              pedido,
              warning: asignacion.reason,
            },
            { status: 201 }
          );
        }
        return NextResponse.json(
          {
            pedido: asignacion.pedido,
            assignedTo: asignacion.auxiliarAsignado,
            message: "Pedido registrado y asignado automáticamente con éxito",
          },
          { status: 201 }
        );
      } catch (assignError: any) {
        // Si no hay auxiliares disponibles, el pedido queda SIN_ASIGNAR
        return NextResponse.json(
          {
            pedido,
            warning: `Registrado sin asignar: ${assignError.message}`,
          },
          { status: 201 }
        );
      }
    }

    return NextResponse.json({ pedido }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al registrar pedido", details: error.message },
      { status: 500 }
    );
  }
}
