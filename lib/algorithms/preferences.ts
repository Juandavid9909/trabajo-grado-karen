import { PreferenciaAuxiliar, TiempoAuxiliarPrefijo } from "@prisma/client";

export interface PreferenceBreakdown {
  vol: number; // 0..5
  lin: number; // 0..5
  via: number; // 0..5
  adm: number; // 0..5
  agi: number; // 0..5
}

export interface PreferenceResult {
  score: number; // Pref_{i,j} ∈ [0.00, 1.00]
  breakdown: PreferenceBreakdown;
}

// Ponderadores exactos β_k (Sección III.B del PDF, Σ β_k = 1.00)
export const PREFERENCE_WEIGHTS = {
  b1_vol: 0.30, // Volumen de referencias asignadas
  b2_lin: 0.22, // Especialización en la línea de negocio
  b3_via: 0.13, // Compatibilidad con el modo de transporte
  b4_adm: 0.10, // Compatibilidad con la aduana de nacionalización
  b5_agi: 0.25, // Agilidad y experiencia histórica en el prefijo (Agi)
} as const;

/**
 * Ecuación de Preferencia e Idoneidad Individual: Pref_{i,j} ∈ [0.00, 1.00]
 * Pref_{i,j} = 0.30*(Vol/5) + 0.22*(Lin/5) + 0.13*(Via/5) + 0.10*(Adm/5) + 0.25*(Agi/5)
 */
export function calculatePreferenceScore(
  preferenciaAuxiliar: PreferenciaAuxiliar | null | undefined,
  tiempoAuxiliarPrefijo: Pick<TiempoAuxiliarPrefijo, "preferencia_temporal_agi"> | null | undefined,
  pedido: {
    cantidadItems?: number | null;
    via_transporte?: string | null;
    lugar_nacionalizacion?: string | null;
    prefijoRel?: {
      items_promedio?: number;
      categoria_sector?: string;
      via_transporte?: string;
      lugar_nacionalizacion?: string;
      tipoMercancia?: { nombre?: string } | null;
    } | null;
  }
): PreferenceResult {
  const items =
    pedido.cantidadItems !== undefined &&
    pedido.cantidadItems !== null &&
    Number(pedido.cantidadItems) > 0
      ? Number(pedido.cantidadItems)
      : pedido.prefijoRel?.items_promedio || 1;

  const sector = pedido.prefijoRel?.categoria_sector || "VARIOS";
  const tipoMercanciaNombre = (
    pedido.prefijoRel?.tipoMercancia?.nombre || ""
  ).toUpperCase();
  const via =
    pedido.via_transporte || pedido.prefijoRel?.via_transporte || "AEREA";
  const aduana =
    pedido.lugar_nacionalizacion ||
    pedido.prefijoRel?.lugar_nacionalizacion ||
    "CALI";

  // 1. Volumen ideal (Vol: escala 0 a 5)
  let vol = 3;
  if (preferenciaAuxiliar) {
    if (items <= 20) vol = preferenciaAuxiliar.vol_pequenos;
    else if (items <= 80) vol = preferenciaAuxiliar.vol_medianos;
    else if (items <= 300) vol = preferenciaAuxiliar.vol_grandes;
    else if (items <= 800) vol = preferenciaAuxiliar.vol_muy_grandes;
    else vol = preferenciaAuxiliar.vol_masivos;
  }

  // 2. Línea de negocio (Lin: escala 0 a 5)
  let lin = 3;
  if (preferenciaAuxiliar) {
    if (sector === "AUTOS") {
      lin = preferenciaAuxiliar.lin_rptos_autos;
    } else if (sector === "MOTOS") {
      lin = preferenciaAuxiliar.lin_rptos_motos;
    } else {
      if (tipoMercanciaNombre === "AMBIENTAL") {
        lin = preferenciaAuxiliar.lin_ambiental;
      } else if (tipoMercanciaNombre === "AUTOPARTES") {
        lin = preferenciaAuxiliar.lin_autopartes;
      } else if (tipoMercanciaNombre.startsWith("MANTENIMIENTO")) {
        lin = preferenciaAuxiliar.lin_mantenimiento;
      } else if (tipoMercanciaNombre === "TUBERIA") {
        lin = preferenciaAuxiliar.lin_tuberia;
      } else {
        lin = preferenciaAuxiliar.lin_repuestos_varios;
      }
    }
  }

  // 3. Vía preferida (Via: escala 0 a 5)
  let viaScore = 3;
  if (preferenciaAuxiliar) {
    if (via === "AEREA") {
      viaScore = preferenciaAuxiliar.via_aerea;
    } else if (via === "MARITIMA") {
      viaScore = preferenciaAuxiliar.via_maritima;
    } else if (via === "CABOTAJE") {
      viaScore = preferenciaAuxiliar.via_cabotaje;
    } else if (via === "AEREA_MARITIMA") {
      viaScore =
        (preferenciaAuxiliar.via_aerea + preferenciaAuxiliar.via_maritima) / 2;
    }
  }

  // 4. Lugar de nacionalización (Adm: escala 0 a 5)
  let adm = 3;
  if (preferenciaAuxiliar) {
    switch (aduana) {
      case "CALI":
        adm = preferenciaAuxiliar.adm_cali;
        break;
      case "BUENAVENTURA":
        adm = preferenciaAuxiliar.adm_buenaventura;
        break;
      case "BOGOTA":
        adm = preferenciaAuxiliar.adm_bogota;
        break;
      case "CARTAGENA":
        adm = preferenciaAuxiliar.adm_cartagena;
        break;
      default:
        adm = 3;
    }
  }

  // 5. Índice de Agilidad / Eficiencia Histórica por Prefijo (Agi: escala 0 a 5)
  const agi =
    tiempoAuxiliarPrefijo?.preferencia_temporal_agi !== undefined
      ? tiempoAuxiliarPrefijo.preferencia_temporal_agi
      : 2;

  const rawPref =
    PREFERENCE_WEIGHTS.b1_vol * (vol / 5) +
    PREFERENCE_WEIGHTS.b2_lin * (lin / 5) +
    PREFERENCE_WEIGHTS.b3_via * (viaScore / 5) +
    PREFERENCE_WEIGHTS.b4_adm * (adm / 5) +
    PREFERENCE_WEIGHTS.b5_agi * (agi / 5);

  return {
    score: parseFloat(rawPref.toFixed(4)),
    breakdown: {
      vol,
      lin,
      via: viaScore,
      adm,
      agi,
    },
  };
}
