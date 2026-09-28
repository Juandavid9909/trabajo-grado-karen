import { CaracterizacionPrefijo, TiempoAuxiliarPrefijo } from "@prisma/client";
import { SlaResult } from "../types";

export function calculateSLA(
  prefijoData: CaracterizacionPrefijo,
  tiempoAuxiliar?: TiempoAuxiliarPrefijo | null,
  cantidadItems?: number | null
): {
  fase1_min: number;
  fase2_min: number;
  fase3_min: number;
  total_min: number;
  tramites_min: number;
} {
  const items = cantidadItems || prefijoData.items_promedio || 1;

  // Si hay tiempos del auxiliar, usarlos. Si no, usar los de la tabla master.
  const t_grabacion = tiempoAuxiliar ? tiempoAuxiliar.tiempo_grabacion_min_per_item : prefijoData.tiempo_grabacion_min_per_item;
  const t_clasificacion = tiempoAuxiliar ? tiempoAuxiliar.tiempo_clasificacion_min_per_item : prefijoData.tiempo_clasificacion_min_per_item;
  const t_liquidacion = tiempoAuxiliar ? tiempoAuxiliar.tiempo_liquidacion_min_per_item : prefijoData.tiempo_liquidacion_min_per_item;

  const tFase1 = items * (t_grabacion || 1.5);
  const tFase2 = items * (t_clasificacion || 3.0);
  
  const tLiqBase = items * (t_liquidacion || 1.0);
  const tTramitesFijos = prefijoData.requiere_registro_importacion ? 30.0 : 0.0;
  const tFase3 = tLiqBase + tTramitesFijos;

  const total = tFase1 + tFase2 + tFase3;

  return {
    fase1_min: parseFloat(tFase1.toFixed(2)),
    fase2_min: parseFloat(tFase2.toFixed(2)),
    fase3_min: parseFloat(tFase3.toFixed(2)),
    total_min: parseFloat(total.toFixed(2)),
    tramites_min: tTramitesFijos,
  };
}

// Adapter for frontend legacy code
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
