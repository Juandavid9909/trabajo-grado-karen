import { CaracterizacionPrefijo, TipoMercancia } from "@prisma/client";

export type PrefijoConTipo = CaracterizacionPrefijo & {
  tipoMercancia?: TipoMercancia; // Permite evaluación dinámica si se incluye
};

export function calculateDifficultyScore(
  prefijoData: PrefijoConTipo,
  cantidadItems?: number | null
): any {
  const items = cantidadItems || prefijoData.items_promedio;
  
  // Factor 1: Volumen de Ítems (35%)
  let P1 = 0.0;
  if (items < 20) P1 = 1.0;
  else if (items >= 20 && items <= 80) P1 = 2.0;
  else if (items >= 81 && items <= 300) P1 = 3.0;
  else if (items >= 301 && items <= 800) P1 = 4.0;
  else P1 = 5.0;

  // Factor 2: Trámites VUCE (15%)
  const P2 = prefijoData.requiere_registro_importacion ? 1.0 : 0.0;

  // Factor 3: TLC / Criterio de Origen (15%)
  const P3 = prefijoData.requiere_criterio_origen ? 1.0 : 0.0;

  // Factor 4: Aduana de Ingreso (10%)
  let P4 = 1.0;
  switch (prefijoData.lugar_nacionalizacion) {
    case "CARTAGENA": P4 = 5.0; break;
    case "BUENAVENTURA": P4 = 4.0; break;
    case "BOGOTA": P4 = 2.0; break;
    case "CALI": P4 = 1.0; break;
  }

  // Factor 5: Merceología (25%)
  const P5 = prefijoData.tipoMercancia?.puntos || 1.0;

  // Ecuación final
  const score = (P1 * 0.35) + (P2 * 0.15) + (P3 * 0.15) + (P4 * 0.10) + (P5 * 0.25);
  
  let nivel = "Muy Baja";
  if (score >= 4.50) nivel = "Muy Alta";
  else if (score >= 3.50) nivel = "Alta";
  else if (score >= 2.50) nivel = "Media";
  else if (score >= 1.50) nivel = "Baja";

  return { 
    score: parseFloat(score.toFixed(2)), 
    nivel,
    factors: {
      f1_volumen: {
        nombre: "Volumen ítems",
        pesoPorcentaje: 35,
        valorOriginal: items,
        puntosAsignados: P1,
        puntosPonderados: P1 * 0.35
      },
      f2_vuce: {
        nombre: "VUCE",
        pesoPorcentaje: 15,
        valorOriginal: prefijoData.requiere_registro_importacion,
        puntosAsignados: P2,
        puntosPonderados: P2 * 0.15
      },
      f3_tlc: {
        nombre: "TLC / Origen",
        pesoPorcentaje: 15,
        valorOriginal: prefijoData.requiere_criterio_origen,
        puntosAsignados: P3,
        puntosPonderados: P3 * 0.15
      },
      f4_aduana: {
        nombre: "Aduana",
        pesoPorcentaje: 10,
        valorOriginal: prefijoData.lugar_nacionalizacion,
        puntosAsignados: P4,
        puntosPonderados: P4 * 0.10
      },
      f5_tipoMercancia: {
        nombre: "Tipo Mercancía",
        pesoPorcentaje: 25,
        valorOriginal: prefijoData.tipoMercancia?.nombre || 'Desconocido',
        puntosAsignados: P5,
        puntosPonderados: P5 * 0.25
      }
    }
  };
}
