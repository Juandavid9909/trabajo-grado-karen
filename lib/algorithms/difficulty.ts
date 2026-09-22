import {
  DifficultyResult,
  NivelDificultad,
  LugarNacionalizacion,
} from "../types";

export interface CaracterizacionInput {
  items_promedio: number;
  requiere_registro_importacion: boolean;
  requiere_criterio_origen: boolean;
  lugar_nacionalizacion: LugarNacionalizacion | string;
  tipo_mercancia: {
    nombre: string;
    puntos: number;
    detalle?: string | null;
  };
}

export function calculateDifficultyScore(
  prefijoData: CaracterizacionInput
): DifficultyResult {
  // Factor 1: Volumen de ítems Promedio (Peso: 40%)
  // Escala de 5 niveles:
  // - < 20 ítems: 1 punto (Bajo volumen)
  // - 20 a 80 ítems: 2 puntos (Volumen moderado)
  // - 81 a 300 ítems: 3 puntos (Volumen medio-alto)
  // - 301 a 800 ítems: 4 puntos (Volumen muy alto)
  // - 801 ítems en adelante: 5 puntos (Volumen extremo)
  const items = Number(prefijoData.items_promedio) || 0;
  let f1Points = 1;
  let f1Detalle = "< 20 ítems (Bajo volumen)";
  if (items > 800) {
    f1Points = 5;
    f1Detalle = "≥ 801 ítems (Volumen extremo)";
  } else if (items > 300) {
    f1Points = 4;
    f1Detalle = "301 - 800 ítems (Volumen muy alto)";
  } else if (items > 80) {
    f1Points = 3;
    f1Detalle = "81 - 300 ítems (Volumen medio-alto)";
  } else if (items >= 20) {
    f1Points = 2;
    f1Detalle = "20 - 80 ítems (Volumen moderado)";
  }
  const f1Weighted = f1Points * 0.40;

  // Factor 2: Trámites Legales / VUCE (Peso: 20%)
  const requiereVuce = Boolean(prefijoData.requiere_registro_importacion);
  const f2Points = requiereVuce ? 5 : 0;
  const f2Detalle = requiereVuce
    ? "Requiere Registro de Importación (VUCE / Licencias)"
    : "No requiere Registro de Importación";
  const f2Weighted = f2Points * 0.20;

  // Factor 3: TLC y Criterio de Origen (Peso: 10%)
  const requiereTlc = Boolean(prefijoData.requiere_criterio_origen);
  const f3Points = requiereTlc ? 5 : 0;
  const f3Detalle = requiereTlc
    ? "Aplica Criterio de Origen / Certificado TLC"
    : "Sin Criterio de Origen";
  const f3Weighted = f3Points * 0.10;

  // Factor 4: Lugar de Nacionalización / Aduana (Peso: 10%)
  let f4Points = 1;
  let f4Detalle = "Aduana de Cali (Agilidad estándar)";
  const aduana = String(prefijoData.lugar_nacionalizacion).toUpperCase();
  if (aduana === LugarNacionalizacion.CARTAGENA || aduana === "CARTAGENA") {
    f4Points = 5;
    f4Detalle = "Aduana de Cartagena (Alta inspección y aforo)";
  } else if (aduana === LugarNacionalizacion.BUENAVENTURA || aduana === "BUENAVENTURA") {
    f4Points = 4;
    f4Detalle = "Aduana de Buenaventura (Tránsito portuario complejo)";
  } else if (aduana === LugarNacionalizacion.BOGOTA || aduana === "BOGOTA") {
    f4Points = 2;
    f4Detalle = "Aduana de Bogotá (Operación aérea central)";
  }
  const f4Weighted = f4Points * 0.10;

  // Factor 5: Tipo de Mercancía Dinámico (Peso: 20%)
  const f5Points = prefijoData.tipo_mercancia.puntos;
  const f5Detalle = prefijoData.tipo_mercancia.detalle || "Clasificación basada en parámetros dinámicos";
  const tipo = prefijoData.tipo_mercancia.nombre;

  const f5Weighted = f5Points * 0.20;

  // Cálculo total
  const rawScore = f1Weighted + f2Weighted + f3Weighted + f4Weighted + f5Weighted;
  const score = Math.round(rawScore * 100) / 100;

  // Clasificación Final por Rango
  let nivel: NivelDificultad = "Muy Baja";
  if (score >= 4.5) {
    nivel = "Muy Alta";
  } else if (score >= 3.5) {
    nivel = "Alta";
  } else if (score >= 2.5) {
    nivel = "Media";
  } else if (score >= 1.5) {
    nivel = "Baja";
  }

  return {
    score,
    nivel,
    factors: {
      f1_volumen: {
        nombre: "Volumen de ítems Promedio",
        pesoPorcentaje: 40,
        valorOriginal: items,
        puntosAsignados: f1Points,
        puntosPonderados: Math.round(f1Weighted * 100) / 100,
        detalle: f1Detalle,
      },
      f2_vuce: {
        nombre: "Trámites Legales / VUCE",
        pesoPorcentaje: 20,
        valorOriginal: requiereVuce,
        puntosAsignados: f2Points,
        puntosPonderados: Math.round(f2Weighted * 100) / 100,
        detalle: f2Detalle,
      },
      f3_tlc: {
        nombre: "TLC y Criterio de Origen",
        pesoPorcentaje: 10,
        valorOriginal: requiereTlc,
        puntosAsignados: f3Points,
        puntosPonderados: Math.round(f3Weighted * 100) / 100,
        detalle: f3Detalle,
      },
      f4_aduana: {
        nombre: "Lugar de Nacionalización / Aduana",
        pesoPorcentaje: 10,
        valorOriginal: aduana,
        puntosAsignados: f4Points,
        puntosPonderados: Math.round(f4Weighted * 100) / 100,
        detalle: f4Detalle,
      },
      f5_tipoMercancia: {
        nombre: "Tipo de Mercancía",
        pesoPorcentaje: 20,
        valorOriginal: tipo,
        puntosAsignados: f5Points,
        puntosPonderados: Math.round(f5Weighted * 100) / 100,
        detalle: f5Detalle,
      },
    },
  };
}
