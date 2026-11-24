import { PrismaClient, RolUsuario, SectorCategoria, ViaTransporte, LugarNacionalizacion } from '@prisma/client';

const prisma = new PrismaClient();

// Tupla: [1. Grabación, 2. Revisión BL y mínimas, 4. DI y liquidación] en min/ítem
type TiemposFases = [number, number, number];

interface MatrizPrefijoAuxiliares {
  // Tiempos exactos para [Auxiliar 1, Auxiliar 2, Auxiliar 3, Auxiliar 4, Auxiliar 5] (Tablas 3.1, 3.2 y 3.3)
  tiempos: [TiemposFases, TiemposFases, TiemposFases, TiemposFases, TiemposFases];
  // Preferencia temporal (Agi) para [Auxiliar 1, Auxiliar 2, Auxiliar 3, Auxiliar 4, Auxiliar 5]
  agi: [number, number, number, number, number];
}

// Tablas 3.1, 3.2, 3.3 + Matriz de Preferencia Temporal (Agi)
const MATRIZ_AUXILIARES_POR_PREFIJO: Record<string, MatrizPrefijoAuxiliares> = {
  // === TABLA 3.1: Ambiental, Autopartes, Mantenimiento, Tubería y Repuestos Varios ===
  'HBM': {
    tiempos: [[8.99, 6.00, 4.90], [36.60, 21.40, 10.20], [1.90, 10.16, 5.36], [34.90, 17.80, 56.50], [11.23, 45.06, 12.83]],
    agi: [5, 2, 5, 1, 2],
  },
  'HBR': {
    tiempos: [[13.33, 13.50, 26.07], [43.50, 47.50, 108.00], [13.33, 35.61, 26.07], [11.00, 16.50, 54.50], [16.66, 44.51, 32.59]],
    agi: [5, 0, 3, 2, 2],
  },
  'AUR': {
    tiempos: [[32.00, 39.00, 25.00], [40.53, 40.67, 87.88], [2.42, 10.92, 38.41], [24.23, 43.62, 48.01], [24.23, 43.62, 48.01]],
    agi: [2, 1, 5, 2, 2],
  },
  'TAU': {
    tiempos: [[15.03, 34.25, 23.30], [47.08, 47.17, 77.00], [8.18, 15.29, 43.75], [29.20, 42.81, 29.12], [18.79, 42.81, 29.12]],
    agi: [4, 0, 4, 2, 2],
  },
  'HMR': {
    tiempos: [[33.97, 30.22, 58.90], [21.55, 35.81, 37.69], [10.85, 18.00, 32.25], [11.50, 12.24, 19.82], [16.40, 32.06, 28.01]],
    agi: [0, 1, 4, 5, 2],
  },
  'PPR': {
    tiempos: [[16.00, 30.00, 17.00], [16.00, 30.00, 17.00], [16.00, 30.00, 17.00], [20.00, 37.50, 21.25], [20.00, 37.50, 21.25]],
    agi: [3, 3, 3, 2, 2],
  },
  'TUR': {
    tiempos: [[14.35, 18.93, 11.18], [14.38, 72.55, 34.04], [7.40, 25.00, 50.00], [13.82, 15.36, 28.10], [14.81, 48.11, 31.88]],
    agi: [5, 1, 2, 5, 2],
  },
  'TR': {
    tiempos: [[14.69, 11.51, 18.23], [19.62, 12.94, 39.03], [22.00, 12.75, 53.00], [8.98, 8.00, 3.40], [5.21, 3.63, 40.00]],
    agi: [4, 1, 1, 5, 2],
  },
  'SIM': {
    tiempos: [[29.58, 28.93, 59.00], [27.75, 35.13, 51.38], [13.86, 25.58, 26.33], [28.40, 39.63, 61.38], [40.00, 17.00, 61.38]],
    agi: [2, 2, 5, 2, 2],
  },
  'WSH': {
    tiempos: [[14.65, 13.12, 22.83], [14.23, 20.03, 30.70], [14.17, 39.17, 14.00], [15.63, 40.00, 28.68], [16.92, 20.77, 28.68]],
    agi: [4, 2, 2, 1, 2],
  },
  'WSN': {
    tiempos: [[15.40, 11.65, 26.47], [15.33, 10.08, 21.11], [26.00, 45.00, 66.00], [11.23, 6.97, 3.66], [4.50, 3.84, 1.31]],
    agi: [4, 4, 0, 5, 5],
  },

  // === TABLA 3.2: Línea Repuestos Autos ===
  'RAD': {
    tiempos: [[4.29, 5.67, 3.19], [7.64, 9.19, 14.04], [9.97, 13.07, 24.71], [2.28, 3.11, 4.57], [4.21, 7.35, 6.97]],
    agi: [5, 1, 0, 5, 4],
  },
  'RAS': {
    tiempos: [[1.01, 2.79, 2.31], [11.88, 11.33, 26.94], [1.36, 1.32, 0.80], [4.43, 6.63, 12.50], [4.43, 6.63, 12.50]],
    agi: [5, 0, 5, 2, 2],
  },
  'RAX': {
    tiempos: [[25.75, 33.65, 101.60], [5.45, 7.93, 160.57], [14.83, 31.26, 36.44], [12.75, 26.59, 48.63], [12.75, 26.59, 48.63]],
    agi: [0, 0, 2, 2, 2],
  },
  'RDA': {
    tiempos: [[4.47, 5.85, 8.03], [8.19, 10.55, 15.54], [2.00, 4.31, 4.09], [3.68, 2.58, 12.84], [6.98, 2.20, 2.50]],
    agi: [3, 1, 5, 2, 5],
  },
  'RDS': {
    tiempos: [[0.56, 0.64, 0.41], [1.19, 2.49, 1.55], [0.59, 4.21, 0.97], [1.65, 1.55, 1.62], [0.98, 1.73, 1.79]],
    agi: [5, 4, 2, 4, 4],
  },
  'RDX': {
    tiempos: [[4.21, 7.54, 6.41], [5.08, 18.81, 13.40], [2.92, 3.01, 3.50], [12.75, 9.43, 14.00], [5.26, 9.43, 8.02]],
    agi: [4, 0, 5, 1, 2],
  },
  'RJA': {
    tiempos: [[2.50, 6.03, 4.29], [3.80, 6.89, 8.88], [5.83, 8.92, 2.42], [4.32, 7.54, 5.36], [1.42, 7.54, 5.36]],
    agi: [4, 2, 2, 2, 2],
  },
  'RJM': {
    tiempos: [[43.39, 76.83, 38.65], [43.39, 76.83, 38.65], [43.39, 76.83, 38.65], [54.24, 96.04, 48.31], [54.24, 96.04, 48.31]],
    agi: [5, 3, 3, 2, 2],
  },
  'RJX': {
    tiempos: [[0.57, 4.31, 0.89], [3.65, 4.31, 0.89], [4.47, 7.47, 0.89], [4.56, 5.38, 1.11], [0.41, 3.03, 15.09]],
    agi: [5, 3, 2, 2, 0],
  },

  // === TABLA 3.3: Línea Repuestos Motos e Insumos Motos ===
  'HMG-Idemitsu': {
    tiempos: [[10.00, 11.12, 33.13], [79.00, 11.00, 246.00], [8.00, 13.00, 33.13], [12.50, 13.90, 41.41], [12.50, 13.90, 41.41]],
    agi: [3, 0, 4, 2, 2],
  },
  'HMG-Shell': {
    tiempos: [[17.40, 15.80, 4.02], [17.40, 15.80, 4.02], [17.40, 15.80, 4.02], [21.75, 19.75, 5.03], [21.75, 19.75, 5.03]],
    agi: [3, 3, 3, 2, 2],
  },
  'HMG-Niterra': {
    tiempos: [[4.48, 4.43, 7.35], [5.26, 5.48, 9.57], [4.48, 4.43, 7.35], [2.99, 5.54, 8.72], [5.60, 5.54, 9.19]],
    agi: [3, 2, 3, 2, 2],
  },
  'HMG-Poweroad': {
    tiempos: [[2.90, 2.57, 1.12], [2.90, 2.57, 1.12], [2.90, 2.57, 1.12], [3.63, 3.21, 1.40], [3.63, 3.21, 1.40]],
    agi: [3, 3, 3, 2, 2],
  },
  'KMS': {
    tiempos: [[6.43, 10.71, 0.43], [4.35, 3.77, 6.05], [1.98, 2.09, 2.40], [5.83, 4.34, 4.59], [4.25, 4.34, 4.59]],
    agi: [1, 2, 5, 2, 2],
  },
  'MGV': {
    tiempos: [[27.11, 18.22, 31.00], [27.11, 18.22, 31.00], [27.11, 18.22, 31.00], [33.89, 22.78, 38.75], [33.89, 22.78, 38.75]],
    agi: [3, 3, 3, 2, 2],
  },
  'MTS': {
    tiempos: [[2.34, 2.12, 2.90], [2.74, 1.63, 3.37], [2.34, 2.12, 2.90], [2.92, 2.65, 3.62], [2.92, 2.65, 3.62]],
    agi: [3, 2, 3, 2, 2],
  },
  'PAD': {
    tiempos: [[4.15, 5.10, 5.65], [4.15, 5.10, 5.65], [4.15, 5.10, 5.65], [5.19, 6.38, 7.06], [5.19, 6.38, 7.06]],
    agi: [3, 3, 3, 2, 2],
  },
  'PAS': {
    tiempos: [[0.75, 1.05, 0.65], [0.75, 1.05, 0.65], [0.75, 1.05, 0.65], [0.94, 1.31, 0.81], [0.94, 1.31, 0.81]],
    agi: [3, 3, 3, 2, 2],
  },
  'PAX': {
    tiempos: [[4.15, 5.10, 5.65], [4.15, 5.10, 5.65], [4.15, 5.10, 5.65], [5.19, 6.38, 7.06], [5.19, 6.38, 7.06]],
    agi: [3, 3, 3, 2, 2],
  },
  'PCA': {
    tiempos: [[1.08, 2.22, 1.08], [2.75, 2.22, 2.68], [1.34, 3.31, 2.31], [3.77, 4.47, 1.44], [2.23, 3.63, 2.12]],
    agi: [5, 2, 2, 1, 2],
  },
  'PCS': {
    tiempos: [[0.47, 0.55, 0.22], [0.92, 1.90, 0.93], [1.15, 1.52, 0.91], [0.98, 1.82, 0.67], [3.00, 3.20, 0.44]],
    agi: [5, 2, 2, 2, 0],
  },
  'PDA': {
    tiempos: [[7.25, 11.00, 9.25], [12.71, 3.91, 9.84], [5.27, 7.00, 8.16], [2.97, 1.68, 2.82], [5.20, 6.36, 7.07]],
    agi: [1, 1, 2, 5, 2],
  },
  'PDS': {
    tiempos: [[0.75, 1.04, 0.64], [0.62, 0.77, 0.92], [0.78, 0.88, 0.39], [1.91, 0.98, 0.99], [0.94, 1.30, 0.80]],
    agi: [3, 4, 4, 1, 2],
  },
  'PDX': {
    tiempos: [[4.15, 5.10, 5.65], [4.15, 5.10, 5.65], [4.15, 5.10, 5.65], [5.19, 6.38, 7.06], [5.19, 6.38, 7.06]],
    agi: [3, 3, 3, 2, 2],
  },
  'PEA': {
    tiempos: [[1.76, 5.38, 3.68], [1.76, 5.38, 3.68], [1.76, 5.38, 3.68], [2.20, 6.73, 4.60], [2.20, 6.73, 4.60]],
    agi: [3, 3, 3, 2, 2],
  },
  'PES': {
    tiempos: [[0.63, 1.97, 0.86], [0.98, 2.42, 1.26], [0.81, 1.97, 0.86], [0.98, 1.28, 1.08], [1.01, 2.47, 1.08]],
    agi: [4, 2, 3, 4, 2],
  },
  'PEX': {
    tiempos: [[4.15, 5.10, 5.65], [4.15, 5.10, 5.65], [4.15, 5.10, 5.65], [5.19, 6.38, 7.06], [5.19, 6.38, 7.06]],
    agi: [3, 3, 3, 2, 2],
  },
  'PHA': {
    tiempos: [[5.56, 8.34, 10.22], [5.56, 8.34, 10.22], [5.56, 8.33, 10.22], [6.95, 10.43, 12.78], [6.95, 10.43, 12.78]],
    agi: [3, 3, 4, 2, 2],
  },
  'PHS': {
    tiempos: [[0.54, 1.02, 0.36], [0.55, 1.18, 0.83], [0.38, 0.50, 0.48], [0.57, 2.00, 0.60], [0.57, 2.00, 0.60]],
    agi: [5, 2, 5, 2, 2],
  },
  'PJA': {
    tiempos: [[9.82, 12.62, 14.16], [15.30, 12.21, 24.43], [11.92, 19.74, 5.67], [10.51, 0.77, 1.28], [12.27, 15.77, 17.70]],
    agi: [3, 2, 2, 5, 2],
  },
  'PJM': {
    tiempos: [[0.27, 0.16, 0.21], [0.61, 0.85, 0.27], [1.75, 2.08, 2.50], [0.72, 1.51, 0.59], [0.72, 1.51, 0.59]],
    agi: [5, 5, 0, 2, 2],
  },
  'PJX': {
    tiempos: [[12.50, 16.25, 10.30], [12.50, 16.25, 10.30], [12.50, 16.25, 10.30], [15.63, 20.31, 12.88], [15.63, 20.31, 12.88]],
    agi: [3, 3, 3, 2, 2],
  },
  'PKE': {
    tiempos: [[2.38, 4.38, 3.78], [7.15, 6.13, 5.81], [8.85, 6.93, 3.75], [2.59, 2.80, 5.24], [5.27, 5.48, 4.73]],
    agi: [4, 1, 1, 4, 2],
  },
  'PNA': {
    tiempos: [[2.32, 1.87, 2.63], [4.84, 5.70, 8.76], [6.11, 1.87, 2.63], [2.14, 1.00, 1.65], [2.90, 2.34, 3.28]],
    agi: [3, 0, 1, 5, 2],
  },
  'PPS': {
    tiempos: [[2.92, 4.46, 1.92], [5.68, 8.35, 8.17], [3.21, 4.54, 4.41], [5.65, 0.73, 2.07], [5.45, 6.68, 7.63]],
    agi: [5, 2, 5, 5, 2],
  },
  'PSA': {
    tiempos: [[2.49, 2.61, 4.75], [1.84, 2.99, 2.03], [2.15, 6.91, 2.68], [2.15, 3.97, 5.94], [2.15, 3.97, 5.94]],
    agi: [2, 5, 2, 2, 2],
  },
  'PSS': {
    tiempos: [[0.27, 0.38, 0.20], [0.48, 0.63, 0.30], [0.57, 1.29, 0.12], [1.82, 0.19, 0.49], [0.59, 0.92, 0.28]],
    agi: [5, 4, 2, 1, 2],
  },
  'PTA': {
    tiempos: [[3.17, 2.31, 6.46], [7.88, 5.15, 7.35], [36.00, 13.00, 6.46], [5.25, 18.75, 17.00], [9.21, 7.54, 8.08]],
    agi: [5, 2, 0, 0, 2],
  },
  'PTS': {
    tiempos: [[0.81, 1.60, 0.44], [0.89, 1.65, 0.17], [0.57, 1.00, 0.21], [1.98, 1.27, 1.02], [1.01, 1.99, 0.54]],
    agi: [3, 4, 5, 2, 2],
  },
  'PYS': {
    tiempos: [[7.28, 10.35, 12.11], [7.28, 10.35, 12.11], [10.75, 51.00, 7.88], [15.13, 8.00, 15.14], [9.10, 12.94, 15.14]],
    agi: [3, 3, 0, 2, 2],
  },
};

async function main() {
  console.log('🧹 Limpiando base de datos previa...');
  await prisma.tiempoAuxiliarPrefijo.deleteMany();
  await prisma.preferenciaAuxiliar.deleteMany();
  await prisma.pedido.deleteMany();
  await prisma.usuario.deleteMany();
  await prisma.caracterizacionPrefijo.deleteMany();
  await prisma.tipoMercancia.deleteMany();

  console.log('🛠 Creando tipos de mercancía (Merceología)...');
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
  const admin = await prisma.usuario.create({
    data: { nombre: 'Administrador', email: 'admin@empresa.com', rol: RolUsuario.ADMIN, capacidad_diaria: 480 },
  });
  const aux1 = await prisma.usuario.create({
    data: { nombre: 'Auxiliar 1', email: 'auxiliar1@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 336 },
  });
  const aux2 = await prisma.usuario.create({
    data: { nombre: 'Auxiliar 2', email: 'auxiliar2@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 480 },
  });
  const aux3 = await prisma.usuario.create({
    data: { nombre: 'Auxiliar 3', email: 'auxiliar3@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 480 },
  });
  const aux4 = await prisma.usuario.create({
    data: { nombre: 'Auxiliar 4', email: 'auxiliar4@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 480 },
  });
  const aux5 = await prisma.usuario.create({
    data: { nombre: 'Auxiliar 5', email: 'auxiliar5@empresa.com', rol: RolUsuario.AUXILIAR, capacidad_diaria: 480 },
  });

  const auxList = [aux1, aux2, aux3, aux4, aux5];
  void admin;

  console.log('⭐ Poblando Matriz de Preferencia general por Auxiliar (Vol, Lin, Via, Adm)...');
  const preferenciasGenerales = [
    {
      // Auxiliar 1
      usuarioId: aux1.id,
      vol_pequenos: 2, vol_medianos: 3, vol_grandes: 4, vol_muy_grandes: 5, vol_masivos: 4,
      lin_rptos_autos: 5, lin_rptos_motos: 5, lin_ambiental: 0, lin_autopartes: 0, lin_mantenimiento: 5, lin_tuberia: 0, lin_repuestos_varios: 5,
      via_aerea: 5, via_maritima: 5, via_cabotaje: 5,
      adm_cali: 5, adm_buenaventura: 5, adm_bogota: 0, adm_cartagena: 0,
    },
    {
      // Auxiliar 2
      usuarioId: aux2.id,
      vol_pequenos: 2, vol_medianos: 3, vol_grandes: 4, vol_muy_grandes: 5, vol_masivos: 4,
      lin_rptos_autos: 5, lin_rptos_motos: 5, lin_ambiental: 0, lin_autopartes: 0, lin_mantenimiento: 5, lin_tuberia: 0, lin_repuestos_varios: 5,
      via_aerea: 5, via_maritima: 5, via_cabotaje: 5,
      adm_cali: 5, adm_buenaventura: 5, adm_bogota: 0, adm_cartagena: 0,
    },
    {
      // Auxiliar 3
      usuarioId: aux3.id,
      vol_pequenos: 5, vol_medianos: 5, vol_grandes: 3, vol_muy_grandes: 2, vol_masivos: 1,
      lin_rptos_autos: 5, lin_rptos_motos: 5, lin_ambiental: 0, lin_autopartes: 0, lin_mantenimiento: 0, lin_tuberia: 0, lin_repuestos_varios: 5,
      via_aerea: 5, via_maritima: 5, via_cabotaje: 5,
      adm_cali: 5, adm_buenaventura: 0, adm_bogota: 5, adm_cartagena: 0,
    },
    {
      // Auxiliar 4
      usuarioId: aux4.id,
      vol_pequenos: 3, vol_medianos: 5, vol_grandes: 5, vol_muy_grandes: 3, vol_masivos: 1,
      lin_rptos_autos: 5, lin_rptos_motos: 0, lin_ambiental: 5, lin_autopartes: 0, lin_mantenimiento: 5, lin_tuberia: 5, lin_repuestos_varios: 5,
      via_aerea: 5, via_maritima: 0, via_cabotaje: 5,
      adm_cali: 5, adm_buenaventura: 0, adm_bogota: 5, adm_cartagena: 5,
    },
    {
      // Auxiliar 5
      usuarioId: aux5.id,
      vol_pequenos: 5, vol_medianos: 4, vol_grandes: 3, vol_muy_grandes: 2, vol_masivos: 1,
      lin_rptos_autos: 5, lin_rptos_motos: 5, lin_ambiental: 5, lin_autopartes: 0, lin_mantenimiento: 0, lin_tuberia: 0, lin_repuestos_varios: 5,
      via_aerea: 5, via_maritima: 0, via_cabotaje: 5,
      adm_cali: 5, adm_buenaventura: 5, adm_bogota: 0, adm_cartagena: 5,
    },
  ];

  await prisma.preferenciaAuxiliar.createMany({ data: preferenciasGenerales });

  console.log('📦 Poblando Tabla 1 (Caracterización Master) y Tabla 3 (Tiempos y Agilidad por Auxiliar)...');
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

    // AUTOS (Tabla 1.2)
    { prefijo: 'RAD', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'American Honda', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 24, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.BOGOTA, pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 5.16, tiempo_clasificacion_min_per_item: 6.97, tiempo_liquidacion_min_per_item: 8.20 },
    { prefijo: 'RAS', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'American Honda', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 220, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 3.54, tiempo_clasificacion_min_per_item: 5.30, tiempo_liquidacion_min_per_item: 10.00 },
    { prefijo: 'RAX', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'American Honda', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 5, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'EEUU', requiere_criterio_origen: false, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 10.20, tiempo_clasificacion_min_per_item: 21.27, tiempo_liquidacion_min_per_item: 38.91 },
    { prefijo: 'RDA', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Automoveis', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 19, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.BOGOTA, pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 4.47, tiempo_clasificacion_min_per_item: 5.85, tiempo_liquidacion_min_per_item: 8.03 },
    { prefijo: 'RDS', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Automoveis', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 165, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.CARTAGENA, pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 0.79, tiempo_clasificacion_min_per_item: 3.63, tiempo_liquidacion_min_per_item: 0.97 },
    { prefijo: 'RDX', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Automoveis', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 19, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Brasil', requiere_criterio_origen: true, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 4.21, tiempo_clasificacion_min_per_item: 7.54, tiempo_liquidacion_min_per_item: 6.42 },
    { prefijo: 'RJA', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Motor Co', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 13, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.BOGOTA, pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 3.46, tiempo_clasificacion_min_per_item: 6.03, tiempo_liquidacion_min_per_item: 4.29 },
    { prefijo: 'RJM', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Motor Co', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 122, via_transporte: ViaTransporte.MARITIMA, lugar_nacionalizacion: LugarNacionalizacion.BUENAVENTURA, pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 43.39, tiempo_clasificacion_min_per_item: 76.83, tiempo_liquidacion_min_per_item: 38.65 },
    { prefijo: 'RJX', categoria_sector: SectorCategoria.AUTOS, subcategoria_proveedor: 'Honda Motor Co', tipoMercanciaId: tiposMap['REPUESTOS_AUTOS'], items_promedio: 39, via_transporte: ViaTransporte.AEREA, lugar_nacionalizacion: LugarNacionalizacion.CALI, pais_procedencia: 'Japón', requiere_criterio_origen: false, requiere_registro_importacion: true, tiempo_grabacion_min_per_item: 3.65, tiempo_clasificacion_min_per_item: 4.31, tiempo_liquidacion_min_per_item: 0.89 },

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
    const matriz = MATRIZ_AUXILIARES_POR_PREFIJO[p.prefijo];

    if (!matriz) {
      throw new Error(`No se encontró matriz de tiempos/agilidad para el prefijo: ${p.prefijo}`);
    }

    const records = auxList.map((aux, idx) => {
      const [grab, clas, liq] = matriz.tiempos[idx];
      const agi = matriz.agi[idx];
      return {
        usuarioId: aux.id,
        prefijoId: cp.id,
        tiempo_grabacion_min_per_item: grab,
        tiempo_clasificacion_min_per_item: clas,
        tiempo_liquidacion_min_per_item: liq,
        preferencia_temporal_agi: agi,
      };
    });

    await prisma.tiempoAuxiliarPrefijo.createMany({ data: records });
  }

  console.log('✅ Base de datos totalmente sincronizada con tiempos reales (Tablas 3.1-3.3) y Matriz de Preferencias.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
