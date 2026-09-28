import { PrismaClient, RolUsuario, SectorCategoria, ViaTransporte, LugarNacionalizacion } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🧹 Limpiando base de datos previa...');
  await prisma.tiempoAuxiliarPrefijo.deleteMany();
  await prisma.pedido.deleteMany();
  await prisma.usuario.deleteMany();
  await prisma.caracterizacionPrefijo.deleteMany();
  await prisma.tipoMercancia.deleteMany();

  console.log('🛠 Creando tipos de mercancía (Mercelogía)...');
  const tipos = [
    { nombre: 'AMBIENTAL', puntos: 5 },
    { nombre: 'AUTOPARTES', puntos: 5 },
    { nombre: 'TUBERIA', puntos: 5 },
    { nombre: 'MANTENIMIENTOS', puntos: 4 },
    { nombre: 'REPUESTOS_VARIOS', puntos: 4 },
    { nombre: 'REPUESTOS_AUTOS', puntos: 3 },
    { nombre: 'REPUESTOS_MOTOS', puntos: 2 },
    { nombre: 'ACEITES', puntos: 1 },
    { nombre: 'BUJIAS', puntos: 1 },
    { nombre: 'BATERIAS', puntos: 1 },
    { nombre: 'CADENAS', puntos: 1 },
  ];

  for (const t of tipos) {
    await prisma.tipoMercancia.create({ data: t });
  }
  const tiposDB = await prisma.tipoMercancia.findMany();
  const tiposMap = tiposDB.reduce((acc, val) => ({ ...acc, [val.nombre]: val.id }), {} as Record<string, string>);

  console.log('👥 Creando usuarios Auxiliar 1 a Auxiliar 5...');
  const usuarios = await Promise.all([
    prisma.usuario.create({ data: { nombre: 'Administrador', email: 'admin@empresa.com', rol: RolUsuario.ADMIN, capacidad_diaria: 480 } }),
    prisma.usuario.create({ data: { nombre: 'Auxiliar 1', email: 'auxiliar1@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 480 } }),
    prisma.usuario.create({ data: { nombre: 'Auxiliar 2', email: 'auxiliar2@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 480 } }),
    prisma.usuario.create({ data: { nombre: 'Auxiliar 3', email: 'auxiliar3@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 480 } }),
    prisma.usuario.create({ data: { nombre: 'Auxiliar 4', email: 'auxiliar4@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 480 } }),
    prisma.usuario.create({ data: { nombre: 'Auxiliar 5', email: 'auxiliar5@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 480 } }),
  ]);

  const auxList = usuarios.filter(u => u.rol === 'AUXILIAR');

  console.log('📦 Poblando Tabla 1: Caracterización Master de Prefijos...');
  const prefijosData = [
    // MOTOS
    { prefijo: 'HMG-Idemitsu', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Idemitsu', tipoMercanciaId: tiposMap['ACEITES'], items_promedio: 2, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'México', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 10.00, tiempo_clasificacion_min_per_item: 11.12, tiempo_liquidacion_min_per_item: 33.13 },
    { prefijo: 'HMG-Shell', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Shell', tipoMercanciaId: tiposMap['ACEITES'], items_promedio: 4, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CARTAGENA, pais_procedencia: 'Brasil', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 17.40, tiempo_clasificacion_min_per_item: 15.80, tiempo_liquidacion_min_per_item: 4.02 },
    { prefijo: 'HMG-Niterra', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Niterra', tipoMercanciaId: tiposMap['BUJIAS'], items_promedio: 12, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Brasil', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 4.48, tiempo_clasificacion_min_per_item: 4.43, tiempo_liquidacion_min_per_item: 7.35 },
    { prefijo: 'HMG-Poweroad', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Poweroad', tipoMercanciaId: tiposMap['BATERIAS'], items_promedio: 25, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'China', requiere_criterio_origen: true, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 2.90, tiempo_clasificacion_min_per_item: 2.57, tiempo_liquidacion_min_per_item: 1.12 },
    { prefijo: 'KMS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'KMC Power transmission', tipoMercanciaId: tiposMap['CADENAS'], items_promedio: 16, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'China', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 3.40, tiempo_clasificacion_min_per_item: 3.47, tiempo_liquidacion_min_per_item: 3.67 },
    { prefijo: 'MGV', categoria_sector: SectorCategoria.MOTOS, tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 2, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'EEUU / China', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 27.11, tiempo_clasificacion_min_per_item: 18.22, tiempo_liquidacion_min_per_item: 31.00 },
    { prefijo: 'MTS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Benserca', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 28, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'China', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 2.34, tiempo_clasificacion_min_per_item: 2.12, tiempo_liquidacion_min_per_item: 2.90 },
    { prefijo: 'PAD', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'American Honda', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 1, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 4.15, tiempo_clasificacion_min_per_item: 5.10, tiempo_liquidacion_min_per_item: 5.65 },
    { prefijo: 'PAS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'American Honda', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 1, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 0.75, tiempo_clasificacion_min_per_item: 1.05, tiempo_liquidacion_min_per_item: 0.65 },
    { prefijo: 'PAX', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'American Honda', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 1, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 4.15, tiempo_clasificacion_min_per_item: 5.10, tiempo_liquidacion_min_per_item: 5.65 },
    { prefijo: 'PCA', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda Motorcycle', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 70, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'China', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 1.78, tiempo_clasificacion_min_per_item: 2.91, tiempo_liquidacion_min_per_item: 1.69 },
    { prefijo: 'PCS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda Motorcycle', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 343, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'China', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 0.78, tiempo_clasificacion_min_per_item: 1.46, tiempo_liquidacion_min_per_item: 0.54 },
    { prefijo: 'PDA', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Moto Honda da Amazonia', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 18, via_transporte: ViaTransporte.CABOTAJE, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 4.16, tiempo_clasificacion_min_per_item: 5.09, tiempo_liquidacion_min_per_item: 5.65 },
    { prefijo: 'PDS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Moto Honda da Amazonia', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 324, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 0.75, tiempo_clasificacion_min_per_item: 1.04, tiempo_liquidacion_min_per_item: 0.64 },
    { prefijo: 'PDX', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Moto Honda da Amazonia', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 1, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 4.15, tiempo_clasificacion_min_per_item: 5.10, tiempo_liquidacion_min_per_item: 5.65 },
    { prefijo: 'PEA', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda del Peru', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 41, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Perú', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 1.76, tiempo_clasificacion_min_per_item: 5.38, tiempo_liquidacion_min_per_item: 3.68 },
    { prefijo: 'PES', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda del Peru', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 122, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Perú', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 0.81, tiempo_clasificacion_min_per_item: 1.97, tiempo_liquidacion_min_per_item: 0.86 },
    { prefijo: 'PEX', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda del Peru', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 1, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Perú', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 4.15, tiempo_clasificacion_min_per_item: 5.10, tiempo_liquidacion_min_per_item: 5.65 },
    { prefijo: 'PHA', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'HERO Motorcorp', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 9, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'India', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 5.56, tiempo_clasificacion_min_per_item: 8.34, tiempo_liquidacion_min_per_item: 10.22 },
    { prefijo: 'PHS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'HERO Motorcorp', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 184, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'India', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 0.46, tiempo_clasificacion_min_per_item: 1.60, tiempo_liquidacion_min_per_item: 0.48 },
    { prefijo: 'PJA', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda Motor Co', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 26, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.BOGOTA, pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 9.82, tiempo_clasificacion_min_per_item: 12.62, tiempo_liquidacion_min_per_item: 14.16 },
    { prefijo: 'PJM', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda Motor Co', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 580, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'Japón', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 0.58, tiempo_clasificacion_min_per_item: 1.21, tiempo_liquidacion_min_per_item: 0.47 },
    { prefijo: 'PJX', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda Motor Co', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 4, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.BOGOTA, pais_procedencia: 'Japón', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 12.50, tiempo_clasificacion_min_per_item: 16.25, tiempo_liquidacion_min_per_item: 10.30 },
    { prefijo: 'PKE', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Eastman', tipoMercanciaId: tiposMap['REPUESTOS_VARIOS'], items_promedio: 15, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'China', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 4.22, tiempo_clasificacion_min_per_item: 4.38, tiempo_liquidacion_min_per_item: 3.78 },
    { prefijo: 'PNA', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Nachi', tipoMercanciaId: tiposMap['REPUESTOS_VARIOS'], items_promedio: 41, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Taiwan', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 2.32, tiempo_clasificacion_min_per_item: 1.87, tiempo_liquidacion_min_per_item: 2.63 },
    { prefijo: 'PPS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Pirelli', tipoMercanciaId: tiposMap['REPUESTOS_VARIOS'], items_promedio: 19, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'Brasil / Indonesia', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 4.36, tiempo_clasificacion_min_per_item: 5.35, tiempo_liquidacion_min_per_item: 6.10 },
    { prefijo: 'PSA', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda Motor India', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 65, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'India', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 1.72, tiempo_clasificacion_min_per_item: 3.18, tiempo_liquidacion_min_per_item: 4.75 },
    { prefijo: 'PSS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Honda Motor India', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 610, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'India', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 0.47, tiempo_clasificacion_min_per_item: 0.73, tiempo_liquidacion_min_per_item: 0.23 },
    { prefijo: 'PTA', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Asian Honda Motor', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 27, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Tailandia', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 7.37, tiempo_clasificacion_min_per_item: 6.03, tiempo_liquidacion_min_per_item: 6.46 },
    { prefijo: 'PTS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Asian Honda Motor', tipoMercanciaId: tiposMap['REPUESTOS_MOTOS'], items_promedio: 311, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Tailandia', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 0.81, tiempo_clasificacion_min_per_item: 1.60, tiempo_liquidacion_min_per_item: 0.44 },
    { prefijo: 'PYS', categoria_sector: SectorCategoria.MOTOS, subcategoria_proveedor: 'Yuasa', tipoMercanciaId: tiposMap['BATERIAS'], items_promedio: 8, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Vietnam / Indonesia', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 7.28, tiempo_clasificacion_min_per_item: 10.35, tiempo_liquidacion_min_per_item: 12.11 },

    // AUTOS
    { prefijo: 'RAD', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'American Honda', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 24, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.BOGOTA, pais_procedencia: 'EEUU', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 5.16, tiempo_clasificacion_min_per_item: 6.97, tiempo_liquidacion_min_per_item: 8.20 },
    { prefijo: 'RAS', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'American Honda', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 220, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'EEUU', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 3.54, tiempo_clasificacion_min_per_item: 5.30, tiempo_liquidacion_min_per_item: 10.00 },
    { prefijo: 'RAX', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'American Honda', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 5, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'EEUU', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 10.20, tiempo_clasificacion_min_per_item: 21.27, tiempo_liquidacion_min_per_item: 38.91 },
    { prefijo: 'RDA', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Automoveis', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 19, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.BOGOTA, pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 4.47, tiempo_clasificacion_min_per_item: 5.85, tiempo_liquidacion_min_per_item: 8.03 },
    { prefijo: 'RDS', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Automoveis', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 165, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CARTAGENA, pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 0.79, tiempo_clasificacion_min_per_item: 3.63, tiempo_liquidacion_min_per_item: 0.97 },
    { prefijo: 'RDX', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Automoveis', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 19, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 4.21, tiempo_clasificacion_min_per_item: 7.54, tiempo_liquidacion_min_per_item: 6.42 },
    { prefijo: 'RJA', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Motor Co', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 13, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.BOGOTA, pais_procedencia: 'Japón', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 3.46, tiempo_clasificacion_min_per_item: 6.03, tiempo_liquidacion_min_per_item: 4.29 },
    { prefijo: 'RJM', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Motor Co', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 122, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'Japón', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 43.39, tiempo_clasificacion_min_per_item: 76.83, tiempo_liquidacion_min_per_item: 38.65 },
    { prefijo: 'RJX', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Motor Co', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 39, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Japón', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 3.65, tiempo_clasificacion_min_per_item: 4.31, tiempo_liquidacion_min_per_item: 0.89 },

    // VARIOS
    { prefijo: 'HBM', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['AMBIENTAL'], items_promedio: 4, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 8.99, tiempo_clasificacion_min_per_item: 36.05, tiempo_liquidacion_min_per_item: 10.26 },
    { prefijo: 'HBR', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['AMBIENTAL'], items_promedio: 2, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 13.33, tiempo_clasificacion_min_per_item: 35.61, tiempo_liquidacion_min_per_item: 26.07 },
    { prefijo: 'AUR', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['AUTOPARTES'], items_promedio: 3, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 19.38, tiempo_clasificacion_min_per_item: 34.90, tiempo_liquidacion_min_per_item: 38.41 },
    { prefijo: 'TAU', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['AUTOPARTES'], items_promedio: 4, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 15.03, tiempo_clasificacion_min_per_item: 34.25, tiempo_liquidacion_min_per_item: 23.30 },
    { prefijo: 'HMR', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['MANTENIMIENTOS'], items_promedio: 3, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 13.12, tiempo_clasificacion_min_per_item: 25.65, tiempo_liquidacion_min_per_item: 22.41 },
    { prefijo: 'PPR', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['MANTENIMIENTOS'], items_promedio: 1, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 16.00, tiempo_clasificacion_min_per_item: 30.00, tiempo_liquidacion_min_per_item: 17.00 },
    { prefijo: 'TUR', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['TUBERIA'], items_promedio: 6, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 11.85, tiempo_clasificacion_min_per_item: 38.49, tiempo_liquidacion_min_per_item: 25.50 },
    { prefijo: 'TR',  categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['REPUESTOS_VARIOS'], items_promedio: 12, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 13.14, tiempo_clasificacion_min_per_item: 11.10, tiempo_liquidacion_min_per_item: 23.32 },
    { prefijo: 'SIM', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['REPUESTOS_VARIOS'], items_promedio: 1, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 22.72, tiempo_clasificacion_min_per_item: 31.70, tiempo_liquidacion_min_per_item: 49.10 },
    { prefijo: 'WSH', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['REPUESTOS_VARIOS'], items_promedio: 4, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: true, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 13.53, tiempo_clasificacion_min_per_item: 16.62, tiempo_liquidacion_min_per_item: 22.94 },
    { prefijo: 'WSN', categoria_sector: SectorCategoria.VARIOS, subcategoria_proveedor: 'Varios', tipoMercanciaId: tiposMap['REPUESTOS_VARIOS'], items_promedio: 24, via_transporte: ViaTransporte.AEREA_MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Varios', requiere_criterio_origen: false, requiere_registro_importacion: false, tiempo_grabacion_min_per_item: 12.36, tiempo_clasificacion_min_per_item: 16.02, tiempo_liquidacion_min_per_item: 27.27 }
  ];

  for (const p of prefijosData) {
    const cp = await prisma.caracterizacionPrefijo.create({ data: p });

    // 🔗 Poblando Tabla 3: Matriz de Tiempos por Auxiliar vinculada a Tabla 1...
    // Generar tiempos específicos para los 5 auxiliares basándose en variaciones leves del tiempo estándar de la tabla master
    const variaciones = [
      { grab: 0.9,  clas: 1.0,  liq: 1.1 },  // Aux 1: rápido grabando, lento liquidando
      { grab: 1.05, clas: 0.95, liq: 1.0 },  // Aux 2: promedio
      { grab: 1.0,  clas: 1.1,  liq: 0.9 },  // Aux 3: rápido liquidando
      { grab: 0.95, clas: 0.95, liq: 0.95 }, // Aux 4: rápido en general
      { grab: 1.1,  clas: 1.05, liq: 1.05 }, // Aux 5: ligeramente más lento
    ];

    const records = auxList.map((aux, idx) => {
      const varFactor = variaciones[idx % variaciones.length];
      return {
        usuarioId: aux.id,
        prefijoId: cp.id,
        tiempo_grabacion_min_per_item: parseFloat((p.tiempo_grabacion_min_per_item * varFactor.grab).toFixed(2)),
        tiempo_clasificacion_min_per_item: parseFloat((p.tiempo_clasificacion_min_per_item * varFactor.clas).toFixed(2)),
        tiempo_liquidacion_min_per_item: parseFloat((p.tiempo_liquidacion_min_per_item * varFactor.liq).toFixed(2))
      };
    });

    await prisma.tiempoAuxiliarPrefijo.createMany({ data: records });
  }

  console.log('✅ Base de datos totalmente sincronizada e integrada.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
