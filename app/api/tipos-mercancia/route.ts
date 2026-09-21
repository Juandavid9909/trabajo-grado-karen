import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const tipos = await prisma.tipoMercancia.findMany({
      orderBy: { nombre: "asc" },
    });
    return NextResponse.json(tipos);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al obtener tipos de mercancía", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nombre, puntos, detalle } = body;

    if (!nombre || !puntos) {
      return NextResponse.json(
        { error: "Campos obligatorios incompletos (nombre, puntos)" },
        { status: 400 }
      );
    }

    const nuevoTipo = await prisma.tipoMercancia.create({
      data: {
        nombre: String(nombre).toUpperCase().trim(),
        puntos: Number(puntos),
        detalle: detalle || null,
      },
    });

    return NextResponse.json(nuevoTipo, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al crear tipo de mercancía", details: error.message },
      { status: 500 }
    );
  }
}
