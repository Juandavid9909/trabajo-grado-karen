import { CaracterizacionPrefijo, TiempoAuxiliarPrefijo } from "@prisma/client";
import { SlaResult } from "../types";

/**
 * Tiempo Estándar Proyectado por Subproceso (T_{i,j,k} en minutos):
 * - Subproceso 1 (Grabación): T_{i,j,1} = N_{items,j} * t_{i,grab/item}
 * - Subproceso 2 (Clasificación y VUCE): T_{i,j,2} = (N_{items,j} * t_{i,clas/item}) + ΔT_{VUCE}
 *     donde ΔT_{VUCE} = 30 min si requiere_registro_importacion === true, 0 en otro caso.
 * - Subproceso 3 (Declaración y Liquidación): T_{i,j,3} = N_{items,j} * t_{i,liqu/item}
 */
export function calculateSLA(
  prefijoData: Pick<
    CaracterizacionPrefijo,
    | "items_promedio"
    | "requiere_registro_importacion"
    | "tiempo_grabacion_min_per_item"
    | "tiempo_clasificacion_min_per_item"
    | "tiempo_liquidacion_min_per_item"
  >,
  tiempoAuxiliar?: Pick<
    TiempoAuxiliarPrefijo,
    | "tiempo_grabacion_min_per_item"
    | "tiempo_clasificacion_min_per_item"
    | "tiempo_liquidacion_min_per_item"
  > | null,
  cantidadItems?: number | null
): {
  fase1_min: number;
  fase2_min: number;
  fase3_min: number;
  fase2_base_min: number;
  total_min: number;
  tramites_min: number;
} {
  const items =
    cantidadItems !== undefined && cantidadItems !== null && Number(cantidadItems) > 0
      ? Number(cantidadItems)
      : prefijoData.items_promedio || 1;

  const rawGrab = tiempoAuxiliar
    ? tiempoAuxiliar.tiempo_grabacion_min_per_item
    : prefijoData.tiempo_grabacion_min_per_item;
  const rawClas = tiempoAuxiliar
    ? tiempoAuxiliar.tiempo_clasificacion_min_per_item
    : prefijoData.tiempo_clasificacion_min_per_item;
  const rawLiq = tiempoAuxiliar
    ? tiempoAuxiliar.tiempo_liquidacion_min_per_item
    : prefijoData.tiempo_liquidacion_min_per_item;

  const t_grabacion = Math.max(0, rawGrab ?? 1.5);
  const t_clasificacion = Math.max(0, rawClas ?? 3.0);
  const t_liquidacion = Math.max(0, rawLiq ?? 1.0);

  // Subproceso 1: Grabación
  const tFase1 = items * t_grabacion;

  // Subproceso 2: Clasificación + ΔT_VUCE (30 min si requiere VUCE)
  const tFase2Base = items * t_clasificacion;
  const deltaVuce = prefijoData.requiere_registro_importacion ? 30.0 : 0.0;
  const tFase2 = tFase2Base + deltaVuce;

  // Subproceso 3: Declaración y Liquidación
  const tFase3 = items * t_liquidacion;

  const total = tFase1 + tFase2 + tFase3;

  return {
    fase1_min: parseFloat(tFase1.toFixed(2)),
    fase2_min: parseFloat(tFase2.toFixed(2)),
    fase3_min: parseFloat(tFase3.toFixed(2)),
    fase2_base_min: parseFloat(tFase2Base.toFixed(2)),
    total_min: parseFloat(total.toFixed(2)),
    tramites_min: deltaVuce,
  };
}

/**
 * Calcula el tiempo específico T_{i,j,k} para la fase activa k de un pedido y un auxiliar dado.
 */
export function calculatePhaseTimeForAuxiliar(
  faseActual: string,
  prefijoData: Pick<
    CaracterizacionPrefijo,
    | "items_promedio"
    | "requiere_registro_importacion"
    | "tiempo_grabacion_min_per_item"
    | "tiempo_clasificacion_min_per_item"
    | "tiempo_liquidacion_min_per_item"
  >,
  tiempoAuxiliar?: Pick<
    TiempoAuxiliarPrefijo,
    | "tiempo_grabacion_min_per_item"
    | "tiempo_clasificacion_min_per_item"
    | "tiempo_liquidacion_min_per_item"
  > | null,
  cantidadItems?: number | null
): number {
  const sla = calculateSLA(prefijoData, tiempoAuxiliar, cantidadItems);
  switch (faseActual) {
    case "FASE_1_GRABACION":
      return sla.fase1_min;
    case "FASE_2_CLASIFICACION":
      return sla.fase2_min;
    case "FASE_3_LIQUIDACION":
      return sla.fase3_min;
    default:
      return 0;
  }
}

/**
 * Adaptador estándar (sin auxiliar específico) para previsualización y registro inicial del pedido.
 * Nota: tiempoClasificacionMin ya incluye tiempoTramitesMin (+30 min si aplica VUCE).
 */
export function calculateEstimatedTimeMinutes(
  prefijoData: any,
  itemsReales?: number | null
): SlaResult {
  const result = calculateSLA(prefijoData, null, itemsReales);
  return {
    tiempoTotalMinutos: result.total_min,
    tiempoTotalHoras: (result.total_min / 60).toFixed(1) + "h",
    tiempoGrabacionMin: result.fase1_min,
    tiempoClasificacionMin: result.fase2_min,
    tiempoLiquidacionMin: result.fase3_min,
    tiempoTramitesMin: result.tramites_min,
  };
}
