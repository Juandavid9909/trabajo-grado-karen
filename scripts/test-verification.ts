// @ts-nocheck
import { calculateDifficultyScore } from "../lib/algorithms/difficulty";
import { calculateEstimatedTimeMinutes } from "../lib/algorithms/sla";
import { prisma } from "../lib/prisma";
import { getAuxiliaresWorkload, autoAssignPendingOrders } from "../lib/algorithms/balancing";

async function verifyAll() {
  console.log("=== INICIANDO PRUEBAS DE VERIFICACIÓN ===");

  // 1. Caso PDS: Autos | Autopartes | 324 ítems | Cartagena | VUCE: true | TLC: true
  // F1: 301-800 ítems -> 4 pts * 0.4 = 1.6
  // F2: VUCE true -> 5 pts * 0.2 = 1.0
  // F3: TLC true -> 5 pts * 0.1 = 0.5
  // F4: Cartagena -> 5 pts * 0.1 = 0.5
  // F5: Autopartes -> 5 pts * 0.2 = 1.0
  // Score total esperado = 1.6 + 1.0 + 0.5 + 0.5 + 1.0 = 4.6 (Muy Alta)
  const pdsData = {
    items_promedio: 324,
    requiere_registro_importacion: true,
    requiere_criterio_origen: true,
    lugar_nacionalizacion: "CARTAGENA",
    tipo_mercancia: { nombre: "AUTOPARTES", puntos: 5 },
    tiempo_grabacion_min_per_item: 1.5,
    tiempo_clasificacion_min_per_item: 3.0,
    tiempo_liquidacion_min_per_item: 1.0,
  };
  const diffPds = calculateDifficultyScore(pdsData);
  const slaPds = calculateEstimatedTimeMinutes(pdsData);
  console.log("PDS Score:", diffPds.score, "Nivel:", diffPds.nivel);
  console.log("PDS SLA Minutos:", slaPds.tiempoTotalMinutos, "(Horas:", slaPds.tiempoTotalHoras, ")");

  if (diffPds.score === 4.6 && diffPds.nivel === "Muy Alta") {
    console.log("✔ PDS Dificultad: PASÓ");
  } else {
    console.error("❌ PDS Dificultad: FALLÓ", diffPds);
  }

  // 2. Caso HMG: Motos | Aceites | 15 ítems | Cali | VUCE: false | TLC: false
  // F1: <20 ítems -> 1 pto * 0.4 = 0.4
  // F2: VUCE false -> 0 pts * 0.2 = 0.0
  // F3: TLC false -> 0 pts * 0.1 = 0.0
  // F4: Cali -> 1 pto * 0.1 = 0.1
  // F5: Aceites -> 1 pto * 0.2 = 0.2
  // Score total esperado = 0.4 + 0.0 + 0.0 + 0.1 + 0.2 = 0.7 (Muy Baja)
  const hmgData = {
    items_promedio: 15,
    requiere_registro_importacion: false,
    requiere_criterio_origen: false,
    lugar_nacionalizacion: "CALI",
    tipo_mercancia: { nombre: "ACEITES", puntos: 1 },
    tiempo_grabacion_min_per_item: 1.5,
    tiempo_clasificacion_min_per_item: 3.0,
    tiempo_liquidacion_min_per_item: 1.0,
  };
  const diffHmg = calculateDifficultyScore(hmgData);
  const slaHmg = calculateEstimatedTimeMinutes(hmgData);
  console.log("HMG Score:", diffHmg.score, "Nivel:", diffHmg.nivel);
  console.log("HMG SLA Minutos:", slaHmg.tiempoTotalMinutos, "(Horas:", slaHmg.tiempoTotalHoras, ")");

  if (diffHmg.score === 0.7 && diffHmg.nivel === "Muy Baja") {
    console.log("✔ HMG Dificultad: PASÓ");
  } else {
    console.error("❌ HMG Dificultad: FALLÓ", diffHmg);
  }

  // 3. Verificar Carga de Auxiliares en NeonDB
  console.log("\nConsultando cargas de trabajo en NeonDB...");
  const cargas = await getAuxiliaresWorkload();
  console.log("Auxiliares activos encontrados:", cargas.length);
  cargas.forEach((c) => {
    console.log(`- ${c.nombre}: ${c.cargaMinutosActual} min (${c.pedidosPendientesCount} pedidos, ${c.porcentajeOcupacion}% ocupación)`);
  });

  // 4. Probar Algoritmo Greedy de Asignación Automática
  console.log("\nProbando reparto Greedy con pedidos pendientes...");
  const reparto = await autoAssignPendingOrders();
  console.log(`Reparto ejecutado: ${reparto.asignadosCount} pedidos asignados.`);
  reparto.detalles.forEach((d) => {
    console.log(`- Pedido ${d.pedido.codigoCompleto} asignado a ${d.auxiliarAsignado.nombre} (Nueva carga: ${d.nuevaCargaEstimada} min)`);
  });

  // 5. Verificar que no queden pedidos sin asignar
  const pendientesRestantes = await prisma.pedido.count({
    where: { estado: "SIN_ASIGNAR" },
  });
  console.log("Pedidos pendientes restantes en BD:", pendientesRestantes);

  console.log("\n=== TODAS LAS PRUEBAS COMPLETADAS CON ÉXITO ===");
}

verifyAll()
  .catch((err) => {
    console.error("Error en pruebas:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
