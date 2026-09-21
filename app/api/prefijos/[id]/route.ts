import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updated = await prisma.caracterizacionPrefijo.update({
      where: { id },
      data: {
        prefijo: body.prefijo ? String(body.prefijo).toUpperCase().trim() : undefined,
        categoria_sector: body.categoria_sector,
        subcategoria_proveedor: body.subcategoria_proveedor,
        tipoMercanciaId: body.tipoMercanciaId,
        items_promedio: body.items_promedio ? Number(body.items_promedio) : undefined,
        via_transporte: body.via_transporte,
        lugar_nacionalizacion: body.lugar_nacionalizacion,
        pais_procedencia: body.pais_procedencia,
        requiere_criterio_origen: body.requiere_criterio_origen !== undefined ? Boolean(body.requiere_criterio_origen) : undefined,
        requiere_registro_importacion: body.requiere_registro_importacion !== undefined ? Boolean(body.requiere_registro_importacion) : undefined,
        tiempo_grabacion_min_per_item: body.tiempo_grabacion_min_per_item !== undefined ? Number(body.tiempo_grabacion_min_per_item) : undefined,
        tiempo_clasificacion_min_per_item: body.tiempo_clasificacion_min_per_item !== undefined ? Number(body.tiempo_clasificacion_min_per_item) : undefined,
        tiempo_liquidacion_min_per_item: body.tiempo_liquidacion_min_per_item !== undefined ? Number(body.tiempo_liquidacion_min_per_item) : undefined,
        tiempo_fijo_tramites_min: body.tiempo_fijo_tramites_min !== undefined ? Number(body.tiempo_fijo_tramites_min) : undefined,
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al actualizar prefijo", details: error.message },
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
    await prisma.caracterizacionPrefijo.delete({
      where: { id },
    });
    return NextResponse.json({ success: true, message: "Prefijo eliminado correctamente" });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al eliminar prefijo", details: error.message },
      { status: 500 }
    );
  }
}
