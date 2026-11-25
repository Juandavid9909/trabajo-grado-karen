import { prisma } from "../lib/prisma";
import { calculateDifficultyScore } from "../lib/algorithms/difficulty";
import { calculateEstimatedTimeMinutes } from "../lib/algorithms/sla";
import { EstadoEtapa, EstadoPedido } from "../lib/types";

/**
 * Script para restaurar los pedidos registrados al estado SIN_ASIGNAR.
 *
 * Modos de uso:
 * 1) Reinicio completo a estado inicial (por defecto):
 *    npm run pedidos:reset
 *    -> Pone todos los pedidos en SIN_ASIGNAR, FASE_1_GRABACION, etapas en PENDIENTE,
 *       limpia auxiliares asignados y recalcula SLA/dificultad estándar.
 *
 * 2) Reiniciar únicamente la fase activa actual (conservando etapas previas completadas):
 *    npm run pedidos:reset-fase
 *    (equivale a pasar el flag --keep-phase)
 *
 * 3) Simulación sin modificar BD:
 *    npx tsx scripts/reset-pedidos.ts --dry-run
 */
async function resetPedidos() {
  const args = process.argv.slice(2);
  const keepPhase = args.includes("--keep-phase");
  const dryRun = args.includes("--dry-run");

  const pedidos = await prisma.pedido.findMany({
    include: {
      prefijoRel: {
        include: { tipoMercancia: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  if (pedidos.length === 0) {
    console.log("ℹ️ No hay pedidos registrados en la base de datos.");
    return;
  }

  console.log(
    `🔄 Procesando ${pedidos.length} pedido(s) [modo: ${
      keepPhase ? "Conservar fase actual" : "Reinicio completo a Fase 1"
    }${dryRun ? " | DRY-RUN" : ""}]...`
  );

  let updatedCount = 0;

  for (const pedido of pedidos) {
    if (keepPhase && pedido.estado === EstadoPedido.FINALIZADO) {
      continue;
    }

    const prefijo = pedido.prefijoRel;
    const items = pedido.cantidadItems || prefijo.items_promedio;
    const aduana = pedido.lugar_nacionalizacion || prefijo.lugar_nacionalizacion;
    const via = pedido.via_transporte || prefijo.via_transporte;

    // Recalcular dificultad y tiempos estándar base (sin auxiliar específico)
    const diff = calculateDifficultyScore(
      {
        ...prefijo,
        items_promedio: items,
        lugar_nacionalizacion: aduana,
        via_transporte: via,
      },
      items
    );
    const slaBase = calculateEstimatedTimeMinutes(prefijo, items);

    let updateData: Record<string, any>;

    if (keepPhase) {
      const fase = pedido.faseActual || "FASE_1_GRABACION";
      let f1 = pedido.tiempoFase1Min;
      let f2 = pedido.tiempoFase2Min;
      let f3 = pedido.tiempoFase3Min;

      updateData = {
        estado: EstadoPedido.SIN_ASIGNAR,
        auxiliarId: null,
        scoreDificultad: diff.score,
        nivelDificultad: diff.nivel,
      };

      if (fase === "FASE_1_GRABACION") {
        f1 = slaBase.tiempoGrabacionMin;
        updateData.auxiliarFase1Id = null;
        updateData.etapa1_grabacion = EstadoEtapa.PENDIENTE;
        updateData.tiempoFase1Min = f1;
      } else if (fase === "FASE_2_CLASIFICACION") {
        f2 = slaBase.tiempoClasificacionMin;
        updateData.auxiliarFase2Id = null;
        updateData.etapa2_clasificacion = EstadoEtapa.PENDIENTE;
        updateData.tiempoFase2Min = f2;
      } else if (fase === "FASE_3_LIQUIDACION") {
        f3 = slaBase.tiempoLiquidacionMin;
        updateData.auxiliarFase3Id = null;
        updateData.etapa3_liquidacion = EstadoEtapa.PENDIENTE;
        updateData.tiempoFase3Min = f3;
      }

      updateData.esfuerzoMinutosEstimado = parseFloat((f1 + f2 + f3).toFixed(2));
    } else {
      // Reinicio completo a estado inicial recién registrado
      updateData = {
        estado: EstadoPedido.SIN_ASIGNAR,
        faseActual: "FASE_1_GRABACION",
        auxiliarId: null,
        auxiliarFase1Id: null,
        auxiliarFase2Id: null,
        auxiliarFase3Id: null,
        etapa1_grabacion: EstadoEtapa.PENDIENTE,
        etapa2_clasificacion: EstadoEtapa.PENDIENTE,
        etapa3_liquidacion: EstadoEtapa.PENDIENTE,
        fechaAsignacion: null,
        fechaFinalizacion: null,
        scoreDificultad: diff.score,
        nivelDificultad: diff.nivel,
        tiempoFase1Min: slaBase.tiempoGrabacionMin,
        tiempoFase2Min: slaBase.tiempoClasificacionMin,
        tiempoFase3Min: slaBase.tiempoLiquidacionMin,
        esfuerzoMinutosEstimado: slaBase.tiempoTotalMinutos,
      };
    }

    if (!dryRun) {
      await prisma.pedido.update({
        where: { id: pedido.id },
        data: updateData,
      });
    }

    updatedCount += 1;
    console.log(
      `   ✓ ${pedido.codigoCompleto} -> SIN_ASIGNAR (${
        keepPhase ? pedido.faseActual : "FASE_1_GRABACION"
      } | S=${diff.score.toFixed(2)} ${diff.nivel})`
    );
  }

  console.log(
    `\n✅ ${
      dryRun ? "Simulación completada" : "Restauración completada"
    }: ${updatedCount} pedido(s) listos en estado SIN_ASIGNAR.`
  );
}

resetPedidos()
  .catch((err) => {
    console.error("❌ Error al restaurar pedidos:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
