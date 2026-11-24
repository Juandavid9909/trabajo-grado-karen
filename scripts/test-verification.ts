import { calculateDifficultyScore } from "../lib/algorithms/difficulty";
import { calculateSLA } from "../lib/algorithms/sla";
import { calculatePreferenceScore } from "../lib/algorithms/preferences";
import { prisma } from "../lib/prisma";
import {
  getAuxiliaresWorkload,
  autoAssignPendingOrders,
  getETABucket,
} from "../lib/algorithms/balancing";

async function verifyAll() {
  console.log("=== INICIANDO PRUEBAS INTEGRALES DEL MODELO FLOW-SHOP ===");

  // 1. Verificar Ecuación de Dificultad S_j (P2=5, P3=5)
  // Caso extremo: >800 ítems (P1=5*0.35=1.75) + VUCE (P2=5*0.15=0.75) + TLC (P3=5*0.15=0.75) + Cartagena (P4=5*0.10=0.50) + Autopartes (P5=5*0.25=1.25) = 5.00 (Muy Alta)
  const diffMax = calculateDifficultyScore(
    {
      items_promedio: 850,
      requiere_registro_importacion: true,
      requiere_criterio_origen: true,
      lugar_nacionalizacion: "CARTAGENA",
      tipoMercancia: { nombre: "AUTOPARTES", puntos: 5 },
    } as any,
    850
  );
  console.log("1. Dificultad Máxima:", diffMax.score, "-", diffMax.nivel);
  if (diffMax.score !== 5.0 || diffMax.nivel !== "Muy Alta") {
    throw new Error(`Error en Score Máximo: esperado 5.00 Muy Alta, recibido ${diffMax.score} ${diffMax.nivel}`);
  }

  // 2. Verificar SLA por Subproceso (+30m VUCE en Subproceso 2)
  const slaSample = calculateSLA(
    {
      items_promedio: 10,
      requiere_registro_importacion: true,
      tiempo_grabacion_min_per_item: 2.0,
      tiempo_clasificacion_min_per_item: 3.0,
      tiempo_liquidacion_min_per_item: 1.5,
    },
    null,
    10
  );
  console.log("2. SLA Subprocesos (10 ítems + VUCE):", slaSample);
  if (slaSample.fase1_min !== 20 || slaSample.fase2_min !== 60 || slaSample.fase3_min !== 15) {
    throw new Error(`Error en SLA por fase: recibido F1=${slaSample.fase1_min}, F2=${slaSample.fase2_min}, F3=${slaSample.fase3_min}`);
  }

  // 3. Verificar Cubetas EDD (<=48h, 48-120h, >120h)
  const now = new Date();
  const b1 = getETABucket(new Date(now.getTime() + 24 * 3600 * 1000), now);
  const b2 = getETABucket(new Date(now.getTime() + 72 * 3600 * 1000), now);
  const b3 = getETABucket(new Date(now.getTime() + 168 * 3600 * 1000), now);
  console.log("3. Cubetas ETA (24h, 72h, 168h):", b1, b2, b3);
  if (b1 !== 1 || b2 !== 2 || b3 !== 3) {
    throw new Error("Error en clasificación de cubetas ETA");
  }

  // 4. Verificar Capacidad Diaria en BD (Aux 1 = 336m, Aux 2..5 = 480m) y Preferencias
  const cargas = await getAuxiliaresWorkload();
  console.log("4. Auxiliares en BD:", cargas.length);
  for (const c of cargas) {
    console.log(
      `   - ${c.nombre}: Cap=${c.capacidad_diaria}m | Carga=${c.cargaMinutosActual}m (${c.porcentajeOcupacion}%) | S̄=${c.dificultadPromedio}`
    );
  }
  const aux1 = cargas.find((c) => c.nombre === "Auxiliar 1");
  if (!aux1 || aux1.capacidad_diaria !== 336) {
    throw new Error(`Capacidad de Auxiliar 1 incorrecta: ${aux1?.capacidad_diaria}`);
  }

  // 5. Verificar Preferencia e Idoneidad Pref_{i,j} en Auxiliar 4 para HBM (Ambiental, 4 ítems, Aérea, Cali)
  const aux4Db = await prisma.usuario.findFirst({
    where: { nombre: "Auxiliar 4" },
    include: { preferencia: true, tiemposPrefijo: true },
  });
  const hbmDb = await prisma.caracterizacionPrefijo.findUnique({
    where: { prefijo: "HBM" },
    include: { tipoMercancia: true },
  });
  if (aux4Db && hbmDb) {
    const tpHbm = aux4Db.tiemposPrefijo.find((t) => t.prefijoId === hbmDb.id);
    const prefRes = calculatePreferenceScore(aux4Db.preferencia, tpHbm, {
      cantidadItems: 4,
      via_transporte: "AEREA",
      lugar_nacionalizacion: "CALI",
      prefijoRel: hbmDb,
    });
    console.log("5. Preferencia Auxiliar 4 en HBM:", prefRes.score, prefRes.breakdown);
  }

  // 6. Probar ejecución en vacío/pendientes de autoAssignPendingOrders
  const reparto = await autoAssignPendingOrders();
  console.log(
    `6. Reparto ejecutado: ${reparto.asignadosCount} asignados, ${reparto.sinAsignarPorCapacidadCount} sin cupo.`
  );

  console.log("=== TODAS LAS VERIFICACIONES PASARON EXITOSAMENTE ===");
}

verifyAll()
  .catch((err) => {
    console.error("Error en verificación:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
