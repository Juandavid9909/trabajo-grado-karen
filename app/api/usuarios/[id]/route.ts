import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updated = await prisma.usuario.update({
      where: { id },
      data: {
        nombre: body.nombre ? body.nombre.trim() : undefined,
        email: body.email ? body.email.trim().toLowerCase() : undefined,
        rol: body.rol,
        activo: body.activo !== undefined ? Boolean(body.activo) : undefined,
        capacidad_diaria: body.capacidad_diaria !== undefined ? Number(body.capacidad_diaria) : undefined,
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: "El email ya está en uso por otro usuario" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Error al actualizar usuario", details: error.message },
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
    const count = await prisma.pedido.count({
      where: { auxiliarId: id }
    });
    
    if (count > 0) {
      return NextResponse.json(
        { error: "No se puede eliminar el usuario porque tiene pedidos asignados. Desactívalo en su lugar." },
        { status: 400 }
      );
    }
    
    await prisma.usuario.delete({
      where: { id },
    });
    return NextResponse.json({ success: true, message: "Usuario eliminado correctamente" });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al eliminar usuario", details: error.message },
      { status: 500 }
    );
  }
}
