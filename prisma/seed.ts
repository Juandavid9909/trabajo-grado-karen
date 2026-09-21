import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando seed de base de datos...");

  // 1. Limpieza previa de la Base de Datos
  await prisma.pedido.deleteMany();
  await prisma.usuario.deleteMany();
  await prisma.caracterizacionPrefijo.deleteMany();

  // 2. Creación de Usuarios de Prueba
  console.log("Creando usuarios de prueba...");
  await prisma.usuario.createMany({
    data: [
      { nombre: 'Administrador Sistema', email: 'admin@empresa.com', rol: 'ADMIN', capacidad_diaria: 480 },
      { nombre: 'Auxiliar 1', email: 'auxiliar1@empresa.com', rol: 'AUXILIAR', capacidad_diaria: 480 },
      { nombre: 'Auxiliar 2', email: 'auxiliar2@empresa.com', rol: 'AUXILIAR', capacidad_diaria: 480 },
      { nombre: 'Auxiliar 3', email: 'auxiliar3@empresa.com', rol: 'AUXILIAR', capacidad_diaria: 480 },
      { nombre: 'Auxiliar 4', email: 'auxiliar4@empresa.com', rol: 'AUXILIAR', capacidad_diaria: 480 },
    ],
  });

  // 3. Extracción y Carga Masiva desde los 3 PDFs
  console.log("Creando caracterización de prefijos...");
  const prefijosData = [
    // MOTOS
    { prefijo: 'HMG-Idemitsu', categoria_sector: 'MOTOS', subcategoria_proveedor: 'Idemitsu', tipo_mercancia: 'ACEITES', items_promedio: 2, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'BUENAVENTURA', pais_procedencia: 'México', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'HMG-Shell', categoria_sector: 'MOTOS', subcategoria_proveedor: 'Shell', tipo_mercancia: 'ACEITES', items_promedio: 4, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CARTAGENA', pais_procedencia: 'Brasil', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'HMG-Niterra', categoria_sector: 'MOTOS', subcategoria_proveedor: 'Niterra', tipo_mercancia: 'BUJIAS', items_promedio: 12, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Brasil', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'HMG-Poweroad', categoria_sector: 'MOTOS', subcategoria_proveedor: 'Poweroad', tipo_mercancia: 'BATERIAS', items_promedio: 25, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'BUENAVENTURA', pais_procedencia: 'China', requiere_criterio_origen: true, requiere_registro_importacion: true },
    { prefijo: 'KMS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 16, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'BUENAVENTURA', pais_procedencia: 'China', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'MGV', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 2, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'EEUU / China', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'MTS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 28, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'BUENAVENTURA', pais_procedencia: 'China', requiere_criterio_origen: true, requiere_registro_importacion: true },
    { prefijo: 'PAD', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 1, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PAS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 1, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PAX', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 1, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PCA', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 70, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'China', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PCS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 18, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'China', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PDA', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 324, via_transporte: 'CABOTAJE', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true },
    { prefijo: 'PDS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 1, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true },
    { prefijo: 'PDX', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 41, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true },
    { prefijo: 'PEA', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 122, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Perú', requiere_criterio_origen: false, requiere_registro_importacion: true },
    { prefijo: 'PES', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 1, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Perú', requiere_criterio_origen: false, requiere_registro_importacion: true },
    { prefijo: 'PEX', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 9, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Perú', requiere_criterio_origen: false, requiere_registro_importacion: true },
    { prefijo: 'PHA', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 184, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'India', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PHS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 26, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'India', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PJA', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 4, via_transporte: 'AEREA', lugar_nacionalizacion: 'BOGOTA', pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PJM', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 15, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'BUENAVENTURA', pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: true },
    { prefijo: 'PJX', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 41, via_transporte: 'AEREA', lugar_nacionalizacion: 'BOGOTA', pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PKE', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 19, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'BUENAVENTURA', pais_procedencia: 'China', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PNA', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 65, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Taiwan', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PPS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 27, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'BUENAVENTURA', pais_procedencia: 'Brasil / Indonesia', requiere_criterio_origen: true, requiere_registro_importacion: false },
    { prefijo: 'PSA', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 311, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'India', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PSS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 8, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'India', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PTA', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 1, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Tailandia', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PTS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 1, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Tailandia', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'PYS', categoria_sector: 'MOTOS', tipo_mercancia: 'REPUESTOS_MOTOS', items_promedio: 1, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Vietnam / Indonesia', requiere_criterio_origen: false, requiere_registro_importacion: true },

    // AUTOS
    { prefijo: 'RAD', categoria_sector: 'AUTOS', tipo_mercancia: 'REPUESTOS_AUTOS', items_promedio: 24, via_transporte: 'AEREA', lugar_nacionalizacion: 'BOGOTA', pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: true },
    { prefijo: 'RAS', categoria_sector: 'AUTOS', tipo_mercancia: 'REPUESTOS_AUTOS', items_promedio: 220, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'BUENAVENTURA', pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: true },
    { prefijo: 'RAX', categoria_sector: 'AUTOS', tipo_mercancia: 'REPUESTOS_AUTOS', items_promedio: 5, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: true },
    { prefijo: 'RDA', categoria_sector: 'AUTOS', tipo_mercancia: 'REPUESTOS_AUTOS', items_promedio: 19, via_transporte: 'AEREA', lugar_nacionalizacion: 'BOGOTA', pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true },
    { prefijo: 'RDS', categoria_sector: 'AUTOS', tipo_mercancia: 'REPUESTOS_AUTOS', items_promedio: 165, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'CARTAGENA', pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true },
    { prefijo: 'RDX', categoria_sector: 'AUTOS', tipo_mercancia: 'REPUESTOS_AUTOS', items_promedio: 19, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true },
    { prefijo: 'RJA', categoria_sector: 'AUTOS', tipo_mercancia: 'REPUESTOS_AUTOS', items_promedio: 13, via_transporte: 'AEREA', lugar_nacionalizacion: 'BOGOTA', pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: true },
    { prefijo: 'RJM', categoria_sector: 'AUTOS', tipo_mercancia: 'REPUESTOS_AUTOS', items_promedio: 122, via_transporte: 'MARITIMA', lugar_nacionalizacion: 'BUENAVENTURA', pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: true },
    { prefijo: 'RJX', categoria_sector: 'AUTOS', tipo_mercancia: 'REPUESTOS_AUTOS', items_promedio: 39, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: true },

    // VARIOS
    { prefijo: 'HBM', categoria_sector: 'VARIOS', tipo_mercancia: 'AMBIENTAL', items_promedio: 4, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: false },
    { prefijo: 'HBR', categoria_sector: 'VARIOS', tipo_mercancia: 'AMBIENTAL', items_promedio: 2, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: false },
    { prefijo: 'AUR', categoria_sector: 'VARIOS', tipo_mercancia: 'AUTOPARTES', items_promedio: 3, via_transporte: 'AEREA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'TAU', categoria_sector: 'VARIOS', tipo_mercancia: 'AUTOPARTES', items_promedio: 4, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'HMR', categoria_sector: 'VARIOS', tipo_mercancia: 'MANTENIMIENTOS', items_promedio: 3, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: true },
    { prefijo: 'PPR', categoria_sector: 'VARIOS', tipo_mercancia: 'MANTENIMIENTOS', items_promedio: 1, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'TUR', categoria_sector: 'VARIOS', tipo_mercancia: 'TUBERIA', items_promedio: 6, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'TR', categoria_sector: 'VARIOS', tipo_mercancia: 'REPUESTOS_VARIOS', items_promedio: 12, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'SIM', categoria_sector: 'VARIOS', tipo_mercancia: 'REPUESTOS_VARIOS', items_promedio: 1, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: false },
    { prefijo: 'WSH', categoria_sector: 'VARIOS', tipo_mercancia: 'REPUESTOS_VARIOS', items_promedio: 4, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: false },
    { prefijo: 'WSN', categoria_sector: 'VARIOS', tipo_mercancia: 'REPUESTOS_VARIOS', items_promedio: 24, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false },
    { prefijo: 'WZN', categoria_sector: 'VARIOS', tipo_mercancia: 'REPUESTOS_VARIOS', items_promedio: 2, via_transporte: 'AEREA_MARITIMA', lugar_nacionalizacion: 'CALI', pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false },
  ] as const;

  await prisma.caracterizacionPrefijo.createMany({
    data: prefijosData as any
  });

  console.log(`Seed completado: ${prefijosData.length} prefijos insertados.`);
}

main()
  .catch((e) => {
    console.error("Error en seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
