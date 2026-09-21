import { SlaResult } from "../types";

export interface SlaInput {
  items_promedio: number;
  tiempo_grabacion_min_per_item?: number;
  tiempo_clasificacion_min_per_item?: number;
  tiempo_liquidacion_min_per_item?: number;
  tiempo_fijo_tramites_min?: number;
  requiere_registro_importacion: boolean;
}

export function calculateEstimatedTimeMinutes(data: SlaInput): SlaResult {
  const items = Math.max(0, Number(data.items_promedio) || 0);
  const grabacionUnit = typeof data.tiempo_grabacion_min_per_item === "number" ? data.tiempo_grabacion_min_per_item : 1.5;
  const clasificacionUnit = typeof data.tiempo_clasificacion_min_per_item === "number" ? data.tiempo_clasificacion_min_per_item : 3.0;
  const liquidacionUnit = typeof data.tiempo_liquidacion_min_per_item === "number" ? data.tiempo_liquidacion_min_per_item : 1.0;
  
  // Trámites fijos: si requiere registro de importación (VUCE) suma 30 minutos fijos
  const vuceExtra = data.requiere_registro_importacion ? 30.0 : 0.0;
  const tiempoFijoConfigurado = Number(data.tiempo_fijo_tramites_min) || 0;
  const tiempoTramitesMin = Math.max(vuceExtra, tiempoFijoConfigurado);

  const tiempoGrabacionMin = Math.round(items * grabacionUnit * 10) / 10;
  const tiempoClasificacionMin = Math.round(items * clasificacionUnit * 10) / 10;
  const tiempoLiquidacionMin = Math.round(items * liquidacionUnit * 10) / 10;

  const totalMinutos = Math.round(
    (items * (grabacionUnit + clasificacionUnit + liquidacionUnit) + tiempoTramitesMin) * 10
  ) / 10;

  const horas = Math.floor(totalMinutos / 60);
  const minutosRestantes = Math.round(totalMinutos % 60);
  const tiempoTotalHoras = `${horas}h ${minutosRestantes}m`;

  return {
    tiempoTotalMinutos: totalMinutos,
    tiempoTotalHoras,
    tiempoGrabacionMin,
    tiempoClasificacionMin,
    tiempoLiquidacionMin,
    tiempoTramitesMin,
  };
}
