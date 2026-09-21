import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const prefijos = await prisma.caracterizacionPrefijo.findMany({
      orderBy: { prefijo: "asc" },
      include: {
        tipoMercancia: true,
        _count: {
          select: { pedidos: true },
        },
      },
    });
    return NextResponse.json(prefijos);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al obtener prefijos", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      prefijo,
      categoria_sector,
      subcategoria_proveedor,
      tipoMercanciaId,
      items_promedio,
      via_transporte,
      lugar_nacionalizacion,
      pais_procedencia,
      requiere_criterio_origen,
      requiere_registro_importacion,
      tiempo_grabacion_min_per_item,
      tiempo_clasificacion_min_per_item,
      tiempo_liquidacion_min_per_item,
      tiempo_fijo_tramites_min,
    } = body;

    if (!prefijo || !categoria_sector || !tipoMercanciaId || !items_promedio) {
      return NextResponse.json(
        { error: "Campos obligatorios incompletos" },
        { status: 400 }
      );
    }

    const nuevoPrefijo = await prisma.caracterizacionPrefijo.create({
      data: {
        prefijo: String(prefijo).toUpperCase().trim(),
        categoria_sector,
        subcategoria_proveedor: subcategoria_proveedor || null,
        tipoMercanciaId,
        items_promedio: Number(items_promedio),
        via_transporte: via_transporte || "AEREA",
        lugar_nacionalizacion: lugar_nacionalizacion || "BOGOTA",
        pais_procedencia: pais_procedencia || "EEUU",
        requiere_criterio_origen: Boolean(requiere_criterio_origen),
        requiere_registro_importacion: Boolean(requiere_registro_importacion),
        tiempo_grabacion_min_per_item:
          Number(tiempo_grabacion_min_per_item) || 1.5,
        tiempo_clasificacion_min_per_item:
          Number(tiempo_clasificacion_min_per_item) || 3.0,
        tiempo_liquidacion_min_per_item:
          Number(tiempo_liquidacion_min_per_item) || 1.0,
        tiempo_fijo_tramites_min: Number(tiempo_fijo_tramites_min) || 0.0,
      },
    });

    return NextResponse.json(nuevoPrefijo, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al crear prefijo", details: error.message },
      { status: 500 }
    );
  }
}
