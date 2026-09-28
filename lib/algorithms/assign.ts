import { Pedido, Usuario, TiempoAuxiliarPrefijo, CaracterizacionPrefijo } from "@prisma/client";
import { calculateSLA } from "./sla";

// Interfaces para extender los tipos de Prisma
export type PedidoExtendido = Pedido & {
  prefijoRel: CaracterizacionPrefijo;
};

export type UsuarioExtendido = Usuario & {
  tiemposPrefijo: TiempoAuxiliarPrefijo[];
  pedidosAsignados: (Pedido & { prefijoRel: CaracterizacionPrefijo })[];
};

export function getETABucket(fechaETA: Date, now: Date = new Date()): number {
  const diffMs = fechaETA.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffHours <= 48) {
    return 1; // 🔴 Rojo: <= 48 horas
  } else if (diffHours <= 120) {
    return 2; // 🟡 Amarillo: > 48h y <= 120h (5 días)
  } else {
    return 3; // 🟢 Verde: > 120h (> 5 días)
  }
}

export function balancearCarga(
  pedidosPendientes: PedidoExtendido[],
  auxiliares: UsuarioExtendido[]
): { pedidoId: string; auxiliarId: string; fase: string }[] {
  const now = new Date();
  
  // 1. Calcular tiempo estimado (por fase activa) para cada pedido
  const pedidosConSLA = pedidosPendientes.map((p) => {
    const slaGlobal = calculateSLA(p.prefijoRel, null, p.cantidadItems); // "cantidadItems" is used in this schema
    let tiempoActivoGlobal = 0;
    if (p.faseActual === "FASE_1_GRABACION") tiempoActivoGlobal = slaGlobal.fase1_min;
    else if (p.faseActual === "FASE_2_CLASIFICACION") tiempoActivoGlobal = slaGlobal.fase2_min;
    else if (p.faseActual === "FASE_3_LIQUIDACION") tiempoActivoGlobal = slaGlobal.fase3_min;

    return { ...p, tiempoActivoGlobal };
  });

  // 2. Ordenamiento Jerárquico: ETA Bucket -> LPT -> Score Dificultad
  pedidosConSLA.sort((a, b) => {
    // Fallback de fechaETA a createdAt + 7 días si la DB no lo incluye nativamente aún
    const fechaETAA = (a as any).fechaETA || new Date(a.createdAt.getTime() + 7 * 24 * 60 * 60 * 1000);
    const fechaETAB = (b as any).fechaETA || new Date(b.createdAt.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Prioridad 1: Cubeta de Urgencia
    const bucketA = getETABucket(fechaETAA, now);
    const bucketB = getETABucket(fechaETAB, now);

    if (bucketA !== bucketB) {
      return bucketA - bucketB; // Menor número = Mayor prioridad (Rojo primero)
    }

    // Prioridad 2: LPT (Mayor tiempo de Fase Activa primero)
    if (b.tiempoActivoGlobal !== a.tiempoActivoGlobal) {
      return b.tiempoActivoGlobal - a.tiempoActivoGlobal;
    }

    // Prioridad 3: Desempate por Score de Dificultad (Mayor score primero)
    const scoreA = a.scoreDificultad || 0;
    const scoreB = b.scoreDificultad || 0;
    return scoreB - scoreA;
  });

  const asignaciones: { pedidoId: string; auxiliarId: string; fase: string }[] = [];

  // 3. Inicializar carga base
  const cargasAuxiliares = auxiliares.map((aux) => {
    let cargaMinutos = 0;
    for (const pa of aux.pedidosAsignados) {
      if (pa.estado === "FINALIZADO" || pa.faseActual === "FINALIZADO") continue;

      const tiempoAux = aux.tiemposPrefijo.find(t => t.prefijoId === pa.prefijoId) || null;
      const sla = calculateSLA(pa.prefijoRel, tiempoAux, pa.cantidadItems);
      
      if (pa.faseActual === "FASE_1_GRABACION" && pa.etapa1_grabacion !== "COMPLETADO") cargaMinutos += sla.fase1_min;
      else if (pa.faseActual === "FASE_2_CLASIFICACION" && pa.etapa2_clasificacion !== "COMPLETADO") cargaMinutos += sla.fase2_min;
      else if (pa.faseActual === "FASE_3_LIQUIDACION" && pa.etapa3_liquidacion !== "COMPLETADO") cargaMinutos += sla.fase3_min;
    }

    return { 
      aux, 
      cargaActiva: cargaMinutos,
      pedidosAsignados: [...aux.pedidosAsignados] // Copia mutable para aprendizaje cruzado
    };
  });

  // 4. Asignar cada pedido
  for (const pedido of pedidosConSLA) {
    if (pedido.faseActual === "FINALIZADO") continue;

    // Ordenar auxiliares por menor carga
    cargasAuxiliares.sort((a, b) => a.cargaActiva - b.cargaActiva);

    // Identificar candidatos con carga similar (diferencia <= 30 minutos respecto al primero)
    const cargaMinima = cargasAuxiliares[0].cargaActiva;
    const candidatos = cargasAuxiliares.filter(c => (c.cargaActiva - cargaMinima) <= 30);

    let auxiliarSeleccionado = candidatos[0];

    // Regla de Rotación y Aprendizaje Cruzado si hay más de 1 candidato
    if (candidatos.length > 1) {
      let menorExperiencia = Infinity;
      
      for (const candidato of candidatos) {
        // Contar cuántos pedidos ha hecho de este mismo sector y dificultad
        const exp = candidato.pedidosAsignados.filter(p => 
          p.prefijoRel.categoria_sector === pedido.prefijoRel.categoria_sector &&
          p.nivelDificultad === pedido.nivelDificultad
        ).length;

        if (exp < menorExperiencia) {
          menorExperiencia = exp;
          auxiliarSeleccionado = candidato;
        }
      }
    }

    // Calcular el tiempo que le tomará a este auxiliar la fase activa del pedido
    const tiempoAuxData = auxiliarSeleccionado.aux.tiemposPrefijo.find(t => t.prefijoId === pedido.prefijoId) || null;
    const slaEspecifico = calculateSLA(pedido.prefijoRel, tiempoAuxData, pedido.cantidadItems);
    
    let tiempoAdicional = 0;
    if (pedido.faseActual === "FASE_1_GRABACION") tiempoAdicional = slaEspecifico.fase1_min;
    else if (pedido.faseActual === "FASE_2_CLASIFICACION") tiempoAdicional = slaEspecifico.fase2_min;
    else if (pedido.faseActual === "FASE_3_LIQUIDACION") tiempoAdicional = slaEspecifico.fase3_min;

    // Ejecutar asignación
    asignaciones.push({ pedidoId: pedido.id, auxiliarId: auxiliarSeleccionado.aux.id, fase: pedido.faseActual });
    
    // Actualizar estado para la siguiente iteración
    auxiliarSeleccionado.cargaActiva += tiempoAdicional;
    auxiliarSeleccionado.pedidosAsignados.push(pedido as any);
  }

  return asignaciones;
}
