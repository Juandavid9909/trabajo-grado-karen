import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const usuarios = await prisma.usuario.findMany({
      orderBy: { nombre: "asc" },
    });
    return NextResponse.json(usuarios);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Error al obtener usuarios", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nombre, email, rol, activo, capacidad_diaria } = body;

    if (!nombre || !email) {
      return NextResponse.json(
        { error: "Campos obligatorios incompletos (nombre, email)" },
        { status: 400 }
      );
    }

    const nuevo = await prisma.usuario.create({
      data: {
        nombre: nombre.trim(),
        email: email.trim().toLowerCase(),
        rol: rol || "AUXILIAR",
        activo: activo !== undefined ? Boolean(activo) : true,
        capacidad_diaria: capacidad_diaria ? Number(capacidad_diaria) : 480,
      },
    });

    return NextResponse.json(nuevo, { status: 201 });
  } catch (error: any) {
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: "El email ya está registrado" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Error al crear usuario", details: error.message },
      { status: 500 }
    );
  }
}
