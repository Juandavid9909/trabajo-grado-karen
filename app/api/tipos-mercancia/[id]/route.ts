import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updated = await prisma.tipoMercancia.update({
      where: { id },
      data: {
        nombre: body.nombre ? String(body.nombre).toUpperCase().trim() : undefined,
        puntos: body.puntos !== undefined ? Number(body.puntos) : undefined,
        detalle: body.detalle,
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al actualizar tipo de mercancía", details: error.message },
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
    
    // Check if it's in use
    const count = await prisma.caracterizacionPrefijo.count({
      where: { tipoMercanciaId: id }
    });
    
    if (count > 0) {
      return NextResponse.json(
        { error: "No se puede eliminar el tipo de mercancía porque está asignado a uno o más prefijos" },
        { status: 400 }
      );
    }
    
    await prisma.tipoMercancia.delete({
      where: { id },
    });
    return NextResponse.json({ success: true, message: "Tipo eliminado correctamente" });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al eliminar tipo de mercancía", details: error.message },
      { status: 500 }
    );
  }
}
