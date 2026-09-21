import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RolUsuario } from "@/lib/types";

export async function GET() {
  try {
    const auxiliares = await prisma.usuario.findMany({
      where: {
        rol: RolUsuario.AUXILIAR,
        activo: true,
      },
      orderBy: { nombre: "asc" },
    });
    return NextResponse.json(auxiliares);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al obtener auxiliares", details: error.message },
      { status: 500 }
    );
  }
}
