import { PrismaClient } from "@prisma/client";
import { calculateDifficultyScore } from "../lib/algorithms/difficulty";
import { calculateEstimatedTimeMinutes } from "../lib/algorithms/sla";

const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando Seed de la base de datos...");

  // 1. Limpiar datos previos si existen (orden dependencias)
  await prisma.pedido.deleteMany();
  await prisma.caracterizacionPrefijo.deleteMany();
  await prisma.usuario.deleteMany();

  // 2. Crear Usuarios (1 Admin y 4 Auxiliares Operativos)
  console.log("Creando usuarios...");
  const admin = await prisma.usuario.create({
    data: {
      nombre: "Karen Administradora",
      email: "karen.admin@importaciones.com",
      rol: "ADMIN",
      activo: true,
      capacidad_diaria: 480,
    },
  });

  const auxiliar1 = await prisma.usuario.create({
    data: {
      nombre: "Carlos Mendoza",
      email: "carlos.mendoza@importaciones.com",
      rol: "AUXILIAR",
      activo: true,
      capacidad_diaria: 480,
    },
  });

  const auxiliar2 = await prisma.usuario.create({
    data: {
      nombre: "Laura Gómez",
      email: "laura.gomez@importaciones.com",
      rol: "AUXILIAR",
      activo: true,
      capacidad_diaria: 480,
    },
  });

  const auxiliar3 = await prisma.usuario.create({
    data: {
      nombre: "Andrés Rivas",
      email: "andres.rivas@importaciones.com",
      rol: "AUXILIAR",
      activo: true,
      capacidad_diaria: 480,
    },
  });

  const auxiliar4 = await prisma.usuario.create({
    data: {
      nombre: "Mariana Valencia",
      email: "mariana.valencia@importaciones.com",
      rol: "AUXILIAR",
      activo: true,
      capacidad_diaria: 480,
    },
  });

  // 3. Crear Prefijos representativos según especificación
  console.log("Creando caracterización de prefijos...");
  const prefijosData = [
    {
      prefijo: "PDS",
      categoria_sector: "AUTOS" as const,
      subcategoria_proveedor: "Poweroad Direct",
      tipo_mercancia: "AUTOPARTES" as const,
      items_promedio: 324,
      via_transporte: "MARITIMA" as const,
      lugar_nacionalizacion: "CARTAGENA" as const,
      pais_procedencia: "EEUU",
      requiere_criterio_origen: true,
      requiere_registro_importacion: true,
      tiempo_grabacion_min_per_item: 1.5,
      tiempo_clasificacion_min_per_item: 3.0,
      tiempo_liquidacion_min_per_item: 1.0,
      tiempo_fijo_tramites_min: 30.0,
    },
    {
      prefijo: "RAS",
      categoria_sector: "AUTOS" as const,
      subcategoria_proveedor: "Repuestos Andinos",
      tipo_mercancia: "REPUESTOS_AUTOS" as const,
      items_promedio: 220,
      via_transporte: "MARITIMA" as const,
      lugar_nacionalizacion: "BUENAVENTURA" as const,
      pais_procedencia: "Japón",
      requiere_criterio_origen: true,
      requiere_registro_importacion: true,
      tiempo_grabacion_min_per_item: 1.5,
      tiempo_clasificacion_min_per_item: 3.0,
      tiempo_liquidacion_min_per_item: 1.0,
      tiempo_fijo_tramites_min: 30.0,
    },
    {
      prefijo: "HMG",
      categoria_sector: "MOTOS" as const,
      subcategoria_proveedor: "Shell Lubricantes",
      tipo_mercancia: "ACEITES" as const,
      items_promedio: 15,
      via_transporte: "AEREA" as const,
      lugar_nacionalizacion: "CALI" as const,
      pais_procedencia: "Alemania",
      requiere_criterio_origen: false,
      requiere_registro_importacion: false,
      tiempo_grabacion_min_per_item: 1.5,
      tiempo_clasificacion_min_per_item: 3.0,
      tiempo_liquidacion_min_per_item: 1.0,
      tiempo_fijo_tramites_min: 0.0,
    },
    {
      prefijo: "HBM",
      categoria_sector: "VARIOS" as const,
      subcategoria_proveedor: "Ambiental Filtration",
      tipo_mercancia: "AMBIENTAL" as const,
      items_promedio: 45,
      via_transporte: "AEREA" as const,
      lugar_nacionalizacion: "BOGOTA" as const,
      pais_procedencia: "Canadá",
      requiere_criterio_origen: false,
      requiere_registro_importacion: true,
      tiempo_grabacion_min_per_item: 1.5,
      tiempo_clasificacion_min_per_item: 3.0,
      tiempo_liquidacion_min_per_item: 1.0,
      tiempo_fijo_tramites_min: 30.0,
    },
    {
      prefijo: "RAD",
      categoria_sector: "AUTOS" as const,
      subcategoria_proveedor: "Radiadores y Tubos",
      tipo_mercancia: "TUBERIA" as const,
      items_promedio: 95,
      via_transporte: "MARITIMA" as const,
      lugar_nacionalizacion: "BUENAVENTURA" as const,
      pais_procedencia: "China",
      requiere_criterio_origen: false,
      requiere_registro_importacion: false,
      tiempo_grabacion_min_per_item: 1.5,
      tiempo_clasificacion_min_per_item: 3.0,
      tiempo_liquidacion_min_per_item: 1.0,
      tiempo_fijo_tramites_min: 0.0,
    },
    {
      prefijo: "MTR",
      categoria_sector: "MOTOS" as const,
      subcategoria_proveedor: "NGK Bujías",
      tipo_mercancia: "BUJIAS" as const,
      items_promedio: 30,
      via_transporte: "AEREA" as const,
      lugar_nacionalizacion: "BOGOTA" as const,
      pais_procedencia: "Japón",
      requiere_criterio_origen: true,
      requiere_registro_importacion: false,
      tiempo_grabacion_min_per_item: 1.2,
      tiempo_clasificacion_min_per_item: 2.5,
      tiempo_liquidacion_min_per_item: 1.0,
      tiempo_fijo_tramites_min: 0.0,
    },
  ];

  const prefijosCreados: Record<string, any> = {};
  for (const item of prefijosData) {
    const p = await prisma.caracterizacionPrefijo.create({
      data: item,
    });
    prefijosCreados[p.prefijo] = p;
  }

  // 4. Crear pedidos iniciales con cálculos de dificultad y SLA
  console.log("Creando pedidos de prueba para demostración...");
  const pedidosDemo = [
    {
      prefijo: "PDS",
      consecutivo: "00101",
      auxiliarId: auxiliar1.id,
      estado: "EN_PROCESO" as const,
      etapa1_grabacion: "COMPLETADO" as const,
      etapa2_clasificacion: "EN_PROCESO" as const,
      etapa3_liquidacion: "PENDIENTE" as const,
    },
    {
      prefijo: "RAS",
      consecutivo: "00102",
      auxiliarId: auxiliar2.id,
      estado: "EN_PROCESO" as const,
      etapa1_grabacion: "COMPLETADO" as const,
      etapa2_clasificacion: "COMPLETADO" as const,
      etapa3_liquidacion: "EN_PROCESO" as const,
    },
    {
      prefijo: "HMG",
      consecutivo: "00201",
      auxiliarId: auxiliar3.id,
      estado: "EN_PROCESO" as const,
      etapa1_grabacion: "EN_PROCESO" as const,
      etapa2_clasificacion: "PENDIENTE" as const,
      etapa3_liquidacion: "PENDIENTE" as const,
    },
    {
      prefijo: "HBM",
      consecutivo: "00301",
      auxiliarId: null, // Pendiente para probar el reparto
      estado: "SIN_ASIGNAR" as const,
      etapa1_grabacion: "PENDIENTE" as const,
      etapa2_clasificacion: "PENDIENTE" as const,
      etapa3_liquidacion: "PENDIENTE" as const,
    },
    {
      prefijo: "RAD",
      consecutivo: "00401",
      auxiliarId: null, // Pendiente para probar el reparto
      estado: "SIN_ASIGNAR" as const,
      etapa1_grabacion: "PENDIENTE" as const,
      etapa2_clasificacion: "PENDIENTE" as const,
      etapa3_liquidacion: "PENDIENTE" as const,
    },
  ];

  for (const demo of pedidosDemo) {
    const prefijoInfo = prefijosCreados[demo.prefijo];
    const diff = calculateDifficultyScore(prefijoInfo);
    const sla = calculateEstimatedTimeMinutes(prefijoInfo);

    await prisma.pedido.create({
      data: {
        prefijoId: prefijoInfo.id,
        consecutivo: demo.consecutivo,
        codigoCompleto: `${demo.prefijo}-${demo.consecutivo}`,
        scoreDificultad: diff.score,
        nivelDificultad: diff.nivel,
        esfuerzoMinutosEstimado: sla.tiempoTotalMinutos,
        estado: demo.estado,
        auxiliarId: demo.auxiliarId,
        fechaAsignacion: demo.auxiliarId ? new Date() : null,
        etapa1_grabacion: demo.etapa1_grabacion,
        etapa2_clasificacion: demo.etapa2_clasificacion,
        etapa3_liquidacion: demo.etapa3_liquidacion,
      },
    });
  }

  console.log("¡Seed completado exitosamente!");
}

main()
  .catch((e) => {
    console.error("Error en seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
