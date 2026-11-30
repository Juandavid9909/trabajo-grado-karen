import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateDifficultyScore } from "@/lib/algorithms/difficulty";
import { calculateEstimatedTimeMinutes } from "@/lib/algorithms/sla";
import { EstadoEtapa, EstadoPedido } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const keepPhase = Boolean(body.keepPhase);

    const pedidos = await prisma.pedido.findMany({
      include: {
        prefijoRel: {
          include: { tipoMercancia: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    if (pedidos.length === 0) {
      return NextResponse.json({
        success: true,
        updatedCount: 0,
        keepPhase,
        message: "No hay pedidos registrados para restaurar.",
      });
    }

    const updates = [];

    for (const pedido of pedidos) {
      if (keepPhase && pedido.estado === EstadoPedido.FINALIZADO) {
        continue;
      }

      const prefijo = pedido.prefijoRel;
      const items = pedido.cantidadItems || prefijo.items_promedio;
      const aduana = pedido.lugar_nacionalizacion || prefijo.lugar_nacionalizacion;
      const via = pedido.via_transporte || prefijo.via_transporte;

      const diff = calculateDifficultyScore(
        {
          ...prefijo,
          items_promedio: items,
          lugar_nacionalizacion: aduana,
          via_transporte: via,
        },
        items
      );
      const slaBase = calculateEstimatedTimeMinutes(prefijo, items);

      let updateData: Record<string, any>;

      if (keepPhase) {
        const fase = pedido.faseActual || "FASE_1_GRABACION";
        let f1 = pedido.tiempoFase1Min;
        let f2 = pedido.tiempoFase2Min;
        let f3 = pedido.tiempoFase3Min;

        updateData = {
          estado: EstadoPedido.SIN_ASIGNAR,
          auxiliarId: null,
          scoreDificultad: diff.score,
          nivelDificultad: diff.nivel,
        };

        if (fase === "FASE_1_GRABACION") {
          f1 = slaBase.tiempoGrabacionMin;
          updateData.auxiliarFase1Id = null;
          updateData.etapa1_grabacion = EstadoEtapa.PENDIENTE;
          updateData.tiempoFase1Min = f1;
        } else if (fase === "FASE_2_CLASIFICACION") {
          f2 = slaBase.tiempoClasificacionMin;
          updateData.auxiliarFase2Id = null;
          updateData.etapa2_clasificacion = EstadoEtapa.PENDIENTE;
          updateData.tiempoFase2Min = f2;
        } else if (fase === "FASE_3_LIQUIDACION") {
          f3 = slaBase.tiempoLiquidacionMin;
          updateData.auxiliarFase3Id = null;
          updateData.etapa3_liquidacion = EstadoEtapa.PENDIENTE;
          updateData.tiempoFase3Min = f3;
        }

        updateData.esfuerzoMinutosEstimado = parseFloat(
          (f1 + f2 + f3).toFixed(2)
        );
      } else {
        updateData = {
          estado: EstadoPedido.SIN_ASIGNAR,
          faseActual: "FASE_1_GRABACION",
          auxiliarId: null,
          auxiliarFase1Id: null,
          auxiliarFase2Id: null,
          auxiliarFase3Id: null,
          etapa1_grabacion: EstadoEtapa.PENDIENTE,
          etapa2_clasificacion: EstadoEtapa.PENDIENTE,
          etapa3_liquidacion: EstadoEtapa.PENDIENTE,
          fechaAsignacion: null,
          fechaFinalizacion: null,
          scoreDificultad: diff.score,
          nivelDificultad: diff.nivel,
          tiempoFase1Min: slaBase.tiempoGrabacionMin,
          tiempoFase2Min: slaBase.tiempoClasificacionMin,
          tiempoFase3Min: slaBase.tiempoLiquidacionMin,
          esfuerzoMinutosEstimado: slaBase.tiempoTotalMinutos,
        };
      }

      updates.push(
        prisma.pedido.update({
          where: { id: pedido.id },
          data: updateData,
        })
      );
    }

    if (updates.length > 0) {
      await prisma.$transaction(updates);
    }

    return NextResponse.json({
      success: true,
      updatedCount: updates.length,
      keepPhase,
      message: keepPhase
        ? `Se liberó la asignación de ${updates.length} pedido(s) conservando su fase actual.`
        : `Se restauraron ${updates.length} pedido(s) desde cero (Fase 1 y Sin Asignar).`,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        error: "Error al restaurar pedidos",
        details: error.message,
      },
      { status: 500 }
    );
  }
}
