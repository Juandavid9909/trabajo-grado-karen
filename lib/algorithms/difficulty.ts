import { CaracterizacionPrefijo, TipoMercancia } from "@prisma/client";
import { DifficultyResult, NivelDificultad } from "../types";

export type PrefijoConTipo = CaracterizacionPrefijo & {
  tipoMercancia?: TipoMercancia | null;
  tipo_mercancia?: { nombre: string; puntos: number } | null;
};

/**
 * Evaluación del Score de Dificultad Multicriterio S_j ∈ [0.70, 5.00]
 * S_j = (P1 * 0.35) + (P2 * 0.15) + (P3 * 0.15) + (P4 * 0.10) + (P5 * 0.25)
 */
export function calculateDifficultyScore(
  prefijoData: PrefijoConTipo,
  cantidadItems?: number | null
): DifficultyResult {
  const items =
    cantidadItems !== undefined && cantidadItems !== null && Number(cantidadItems) > 0
      ? Number(cantidadItems)
      : prefijoData.items_promedio;

  // Factor 1: Volumen de Ítems / Líneas de Factura (W1 = 35%)
  let P1 = 1.0;
  let detalleVolumen = "Bajo volumen (< 20 ítems)";
  if (items < 20) {
    P1 = 1.0;
    detalleVolumen = "Bajo volumen (< 20 ítems)";
  } else if (items <= 80) {
    P1 = 2.0;
    detalleVolumen = "Volumen moderado (20 - 80 ítems)";
  } else if (items <= 300) {
    P1 = 3.0;
    detalleVolumen = "Volumen medio-alto (81 - 300 ítems)";
  } else if (items <= 800) {
    P1 = 4.0;
    detalleVolumen = "Volumen muy alto (301 - 800 ítems)";
  } else {
    P1 = 5.0;
    detalleVolumen = "Volumen masivo / extremo (> 800 ítems)";
  }

  // Factor 2: Trámites Legales Previos / VUCE (W2 = 15%) -> Escala {0, 5}
  const requiereVuce = Boolean(prefijoData.requiere_registro_importacion);
  const P2 = requiereVuce ? 5.0 : 0.0;
  const detalleVuce = requiereVuce
    ? "Requiere Registro / Licencia de Importación (VUCE)"
    : "Libre importación sin visto bueno previo";

  // Factor 3: Acuerdos Comerciales / TLC y Criterio de Origen (W3 = 15%) -> Escala {0, 5}
  const requiereTlc = Boolean(prefijoData.requiere_criterio_origen);
  const P3 = requiereTlc ? 5.0 : 0.0;
  const detalleTlc = requiereTlc
    ? "Aplica preferencia arancelaria / Certificado de Origen"
    : "No aplica desgravación arancelaria";

  // Factor 4: Lugar de Nacionalización / Jurisdicción Aduanera (W4 = 10%)
  let P4 = 1.0;
  let detalleAduana = "Cali: Operación local, aduana interior estándar";
  switch (prefijoData.lugar_nacionalizacion) {
    case "CARTAGENA":
      P4 = 5.0;
      detalleAduana = "Cartagena: Operación marítima con alto índice de aforo físico";
      break;
    case "BUENAVENTURA":
      P4 = 4.0;
      detalleAduana = "Buenaventura: Operación portuaria marítima prioritaria";
      break;
    case "BOGOTA":
      P4 = 2.0;
      detalleAduana = "Bogotá: Aduana aérea principal El Dorado";
      break;
    case "CALI":
    default:
      P4 = 1.0;
      detalleAduana = "Cali: Operación local, aduana interior estándar";
      break;
  }

  // Factor 5: Merceología y Tipo de Mercancía (W5 = 25%)
  const tipoObj = prefijoData.tipoMercancia || prefijoData.tipo_mercancia;
  const P5 = tipoObj?.puntos ?? 1.0;
  const nombreMercancia = tipoObj?.nombre || "ESTÁNDAR";
  const detalleMercancia = `Naturaleza arancelaria: ${nombreMercancia}`;

  // Ecuación general del Score
  const scoreRaw =
    P1 * 0.35 + P2 * 0.15 + P3 * 0.15 + P4 * 0.1 + P5 * 0.25;
  const score = parseFloat(scoreRaw.toFixed(2));

  let nivel: NivelDificultad = "Muy Baja";
  if (score >= 4.5) nivel = "Muy Alta";
  else if (score >= 3.5) nivel = "Alta";
  else if (score >= 2.5) nivel = "Media";
  else if (score >= 1.5) nivel = "Baja";

  return {
    score,
    nivel,
    factors: {
      f1_volumen: {
        nombre: "Volumen de Ítems",
        pesoPorcentaje: 35,
        valorOriginal: items,
        puntosAsignados: P1,
        puntosPonderados: parseFloat((P1 * 0.35).toFixed(2)),
        detalle: detalleVolumen,
      },
      f2_vuce: {
        nombre: "Trámites VUCE",
        pesoPorcentaje: 15,
        valorOriginal: requiereVuce ? "Sí" : "No",
        puntosAsignados: P2,
        puntosPonderados: parseFloat((P2 * 0.15).toFixed(2)),
        detalle: detalleVuce,
      },
      f3_tlc: {
        nombre: "Acuerdos TLC / Origen",
        pesoPorcentaje: 15,
        valorOriginal: requiereTlc ? "Sí" : "No",
        puntosAsignados: P3,
        puntosPonderados: parseFloat((P3 * 0.15).toFixed(2)),
        detalle: detalleTlc,
      },
      f4_aduana: {
        nombre: "Aduana de Nacionalización",
        pesoPorcentaje: 10,
        valorOriginal: prefijoData.lugar_nacionalizacion,
        puntosAsignados: P4,
        puntosPonderados: parseFloat((P4 * 0.1).toFixed(2)),
        detalle: detalleAduana,
      },
      f5_tipoMercancia: {
        nombre: "Merceología / Mercancía",
        pesoPorcentaje: 25,
        valorOriginal: nombreMercancia,
        puntosAsignados: P5,
        puntosPonderados: parseFloat((P5 * 0.25).toFixed(2)),
        detalle: detalleMercancia,
      },
    },
  };
}
