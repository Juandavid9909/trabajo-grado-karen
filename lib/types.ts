export enum SectorCategoria {
  AUTOS = "AUTOS",
  MOTOS = "MOTOS",
  VARIOS = "VARIOS",
}

export enum ViaTransporte {
  AEREA = "AEREA",
  MARITIMA = "MARITIMA",
  CABOTAJE = "CABOTAJE",
  AEREA_MARITIMA = "AEREA_MARITIMA",
}

export enum LugarNacionalizacion {
  CARTAGENA = "CARTAGENA",
  BUENAVENTURA = "BUENAVENTURA",
  BOGOTA = "BOGOTA",
  CALI = "CALI",
}


export enum FasePedido {
  FASE_1_GRABACION = "FASE_1_GRABACION",
  FASE_2_CLASIFICACION = "FASE_2_CLASIFICACION",
  FASE_3_LIQUIDACION = "FASE_3_LIQUIDACION",
  FINALIZADO = "FINALIZADO",
}

export enum EstadoEtapa {
  PENDIENTE = "PENDIENTE",
  EN_PROCESO = "EN_PROCESO",
  COMPLETADO = "COMPLETADO",
}

export enum EstadoPedido {
  SIN_ASIGNAR = "SIN_ASIGNAR",
  EN_PROCESO = "EN_PROCESO",
  FINALIZADO = "FINALIZADO",
}

export enum RolUsuario {
  ADMIN = "ADMIN",
  AUXILIAR = "AUXILIAR",
}

export type NivelDificultad = "Muy Baja" | "Baja" | "Media" | "Alta" | "Muy Alta";

export interface FactorBreakdown {
  nombre: string;
  pesoPorcentaje: number;
  valorOriginal: string | number | boolean;
  puntosAsignados: number;
  puntosPonderados: number;
  detalle: string;
}

export interface DifficultyResult {
  score: number;
  nivel: NivelDificultad;
  factors: {
    f1_volumen: FactorBreakdown;
    f2_vuce: FactorBreakdown;
    f3_tlc: FactorBreakdown;
    f4_aduana: FactorBreakdown;
    f5_tipoMercancia: FactorBreakdown;
  };
}

export interface SlaResult {
  tiempoTotalMinutos: number;
  tiempoTotalHoras: string;
  tiempoGrabacionMin: number;
  tiempoClasificacionMin: number;
  tiempoLiquidacionMin: number;
  tiempoTramitesMin: number;
}
