import { NextResponse } from "next/server";
import {
  getAuxiliaresWorkload,
  autoAssignOrder,
  autoAssignPendingOrders,
} from "@/lib/algorithms/balancing";
import { prisma } from "@/lib/prisma";
import { EstadoPedido } from "@/lib/types";

export async function GET() {
  try {
    const auxiliares = await getAuxiliaresWorkload();
    const pedidosSinAsignar = await prisma.pedido.findMany({
      where: {
        faseActual: {
          not: "FINALIZADO" as any,
        },
        estado: {
          not: EstadoPedido.FINALIZADO,
        },
        OR: [
          { estado: EstadoPedido.SIN_ASIGNAR },
          { auxiliarId: null },
          { faseActual: "FASE_1_GRABACION" as any, auxiliarFase1Id: null },
          { faseActual: "FASE_2_CLASIFICACION" as any, auxiliarFase2Id: null },
          { faseActual: "FASE_3_LIQUIDACION" as any, auxiliarFase3Id: null },
        ],
      },
      include: {
        prefijoRel: {
          include: { tipoMercancia: true },
        },
        auxiliar: true,
        auxiliarFase1: true,
        auxiliarFase2: true,
        auxiliarFase3: true,
      },
      orderBy: { createdAt: "asc" },
    });

    const totalCargaMinutos = auxiliares.reduce(
      (sum, a) => sum + a.cargaMinutosActual,
      0
    );
    const totalCapacidadMinutos = auxiliares.reduce(
      (sum, a) => sum + a.capacidad_diaria,
      0
    );
    const porcentajeGlobal =
      totalCapacidadMinutos > 0
        ? Math.round((totalCargaMinutos / totalCapacidadMinutos) * 1000) / 10
        : 0;

    return NextResponse.json({
      auxiliares,
      pedidosSinAsignar,
      stats: {
        totalCargaMinutos: Math.round(totalCargaMinutos * 10) / 10,
        totalCapacidadMinutos,
        porcentajeGlobal,
        pedidosPendientesCount: pedidosSinAsignar.length,
        auxiliaresActivosCount: auxiliares.length,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al obtener datos de reparto", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { pedidoId } = body;

    if (pedidoId) {
      const result = await autoAssignOrder(pedidoId);
      return NextResponse.json(result);
    } else {
      const result = await autoAssignPendingOrders();
      return NextResponse.json(result);
    }
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al ejecutar reparto automático", details: error.message },
      { status: 500 }
    );
  }
}
