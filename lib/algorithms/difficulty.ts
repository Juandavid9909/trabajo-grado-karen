import { CaracterizacionPrefijo, TipoMercancia } from "@prisma/client";

export type PrefijoConTipo = CaracterizacionPrefijo & {
  tipoMercancia?: TipoMercancia; // Permite evaluación dinámica si se incluye
};

export function calculateDifficultyScore(
  prefijoData: PrefijoConTipo,
  cantidadItems?: number | null
): { score: number; nivel: string } {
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
  // Tomado dinámicamente de la base de datos (puntos de TipoMercancia)
  // Si por alguna razón no viene incluido el objeto, asumimos 1 punto por defecto.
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
    nivel 
  };
}
