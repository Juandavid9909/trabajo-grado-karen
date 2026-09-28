import { CaracterizacionPrefijo, TiempoAuxiliarPrefijo } from "@prisma/client";

export function calculateSLA(
  prefijoData: CaracterizacionPrefijo,
  tiempoAuxiliar?: TiempoAuxiliarPrefijo | null,
  cantidadItems?: number | null
): {
  fase1_min: number;
  fase2_min: number;
  fase3_min: number;
  total_min: number;
} {
  const items = cantidadItems || prefijoData.items_promedio;

  // Si hay tiempos del auxiliar, usarlos. Si no, usar los de la tabla master.
  const t_grabacion = tiempoAuxiliar ? tiempoAuxiliar.tiempo_grabacion_min_per_item : prefijoData.tiempo_grabacion_min_per_item;
  const t_clasificacion = tiempoAuxiliar ? tiempoAuxiliar.tiempo_clasificacion_min_per_item : prefijoData.tiempo_clasificacion_min_per_item;
  const t_liquidacion = tiempoAuxiliar ? tiempoAuxiliar.tiempo_liquidacion_min_per_item : prefijoData.tiempo_liquidacion_min_per_item;

  const tFase1 = items * t_grabacion;
  const tFase2 = items * t_clasificacion;
  
  const tLiqBase = items * t_liquidacion;
  const tTramitesFijos = prefijoData.requiere_registro_importacion ? 30.0 : 0.0;
  const tFase3 = tLiqBase + tTramitesFijos;

  const total = tFase1 + tFase2 + tFase3;

  return {
    fase1_min: parseFloat(tFase1.toFixed(2)),
    fase2_min: parseFloat(tFase2.toFixed(2)),
    fase3_min: parseFloat(tFase3.toFixed(2)),
    total_min: parseFloat(total.toFixed(2)),
  };
}
