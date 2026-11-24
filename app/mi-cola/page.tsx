"use client";

import { useState, useEffect } from "react";
import {
  ListTodo,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  PlayCircle,
  ChevronRight,
  ShieldAlert,
  Flame,
  FileCheck2,
  Ship,
  Sparkles,
  RotateCw,
} from "lucide-react";
import { EstadoEtapa, EstadoPedido } from "@/lib/types";

export default function MiColaPage() {
  const [auxiliares, setAuxiliares] = useState<any[]>([]);
  const [selectedAuxiliarId, setSelectedAuxiliarId] = useState<string>("");
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ACTIVOS"); // "ACTIVOS" | "FINALIZADOS" | "TODOS"

  const fetchAuxiliaresAndOrders = async (targetId?: string) => {
    try {
      setLoading(true);
      const auxRes = await fetch("/api/auxiliares");
      const auxData = await auxRes.json();
      setAuxiliares(Array.isArray(auxData) ? auxData : []);

      const activeId = targetId !== undefined ? targetId : (selectedAuxiliarId || "ALL");
      setSelectedAuxiliarId(activeId);

      const url = activeId === "ALL" ? "/api/pedidos" : `/api/pedidos?auxiliarId=${activeId}`;
      const pedRes = await fetch(url);
      const pedData = await pedRes.json();
      setPedidos(Array.isArray(pedData) ? pedData : []);
    } catch (err) {
      console.error("Error al cargar cola de trabajo:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuxiliaresAndOrders();
  }, []);

  const handleAuxiliarChange = async (id: string) => {
    setSelectedAuxiliarId(id);
    try {
      setLoading(true);
      const url = id === "ALL" ? "/api/pedidos" : `/api/pedidos?auxiliarId=${id}`;
      const pedRes = await fetch(url);
      const pedData = await pedRes.json();
      setPedidos(Array.isArray(pedData) ? pedData : []);
    } catch (err) {
      console.error("Error al cambiar auxiliar:", err);
    } finally {
      setLoading(false);
    }
  };

  // Actualizar estado de una etapa consecutiva
  const handleStageToggle = async (
    pedidoId: string,
    etapaKey: "etapa1_grabacion" | "etapa2_clasificacion" | "etapa3_liquidacion",
    currentStatus: EstadoEtapa
  ) => {
    // Ciclo de estados: PENDIENTE -> EN_PROCESO -> COMPLETADO
    let nextStatus: EstadoEtapa = EstadoEtapa.EN_PROCESO;
    if (currentStatus === EstadoEtapa.PENDIENTE) {
      nextStatus = EstadoEtapa.EN_PROCESO;
    } else if (currentStatus === EstadoEtapa.EN_PROCESO) {
      nextStatus = EstadoEtapa.COMPLETADO;
    } else {
      nextStatus = EstadoEtapa.PENDIENTE; // Reabrir si se hizo click en completado
    }

    setUpdatingId(pedidoId);
    try {
      const res = await fetch(`/api/pedidos/${pedidoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          [etapaKey]: nextStatus,
        }),
      });

      const updated = await res.json();
      if (!res.ok) {
        throw new Error(updated.error || "Error al actualizar etapa");
      }

      // Actualizar estado local
      setPedidos((prev) =>
        prev.map((p) => (p.id === pedidoId ? updated : p))
      );
    } catch (err: any) {
      alert(err.message || "Error al actualizar la etapa");
    } finally {
      setUpdatingId(null);
    }
  };

  const selectedAuxiliar = auxiliares.find((a) => a.id === selectedAuxiliarId);

  const getTiempoFaseActiva = (p: any) => {
    const fase = p.faseActual || "FASE_1_GRABACION";
    switch (fase) {
      case "FASE_1_GRABACION":
        return p.tiempoFase1Min && p.tiempoFase1Min > 0
          ? p.tiempoFase1Min
          : Math.round(p.esfuerzoMinutosEstimado * 0.27);
      case "FASE_2_CLASIFICACION":
        return p.tiempoFase2Min && p.tiempoFase2Min > 0
          ? p.tiempoFase2Min
          : Math.round(p.esfuerzoMinutosEstimado * 0.54);
      case "FASE_3_LIQUIDACION":
        return p.tiempoFase3Min && p.tiempoFase3Min > 0
          ? p.tiempoFase3Min
          : Math.round(p.esfuerzoMinutosEstimado * 0.19);
      default:
        return 0;
    }
  };

  const getFaseBadge = (fase?: string) => {
    switch (fase) {
      case "FASE_1_GRABACION":
        return {
          label: "Fase 1: Grabación",
          classes: "bg-indigo-50 text-indigo-700 border-indigo-200",
        };
      case "FASE_2_CLASIFICACION":
        return {
          label: "Fase 2: Clasificación",
          classes: "bg-purple-50 text-purple-700 border-purple-200",
        };
      case "FASE_3_LIQUIDACION":
        return {
          label: "Fase 3: Liquidación",
          classes: "bg-cyan-50 text-cyan-700 border-cyan-200",
        };
      case "FINALIZADO":
        return {
          label: "Completado",
          classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
        };
      default:
        return {
          label: "Fase 1: Grabación",
          classes: "bg-indigo-50 text-indigo-700 border-indigo-200",
        };
    }
  };

  // Cálculos de métricas del auxiliar:
  // Solo suma minutos de los pedidos donde este auxiliar tiene asignada la fase activa
  const pedidosActivos = pedidos.filter(
    (p) => p.estado === EstadoPedido.EN_PROCESO || p.estado === EstadoPedido.SIN_ASIGNAR
  );
  const pedidosFinalizados = pedidos.filter(
    (p) => p.estado === EstadoPedido.FINALIZADO
  );
  const cargaPendienteMinutos = Math.round(
    pedidosActivos.reduce((acc, p) => {
      if (selectedAuxiliarId === "ALL" || p.auxiliarId === selectedAuxiliarId) {
        return acc + getTiempoFaseActiva(p);
      }
      return acc;
    }, 0)
  );

  const displayedPedidos = pedidos.filter((p) => {
    if (statusFilter === "ACTIVOS") {
      return p.estado !== EstadoPedido.FINALIZADO;
    }
    if (statusFilter === "FINALIZADOS") {
      return p.estado === EstadoPedido.FINALIZADO;
    }
    return true;
  });

  const getStageBadge = (status: EstadoEtapa) => {
    switch (status) {
      case EstadoEtapa.COMPLETADO:
        return {
          icon: CheckCircle2,
          text: "Completado",
          classes: "bg-emerald-50 text-emerald-800 border-emerald-300",
          buttonClasses: "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 shadow-xs",
        };
      case EstadoEtapa.EN_PROCESO:
        return {
          icon: PlayCircle,
          text: "En Proceso",
          classes: "bg-blue-50 text-blue-800 border-blue-300 animate-pulse",
          buttonClasses: "bg-indigo-600 text-white border-transparent hover:bg-indigo-700 shadow-xs",
        };
      case EstadoEtapa.PENDIENTE:
      default:
        return {
          icon: Clock,
          text: "Pendiente",
          classes: "bg-slate-100 text-slate-700 border-slate-300",
          buttonClasses: "bg-white text-slate-700 border-slate-300 hover:bg-slate-50 shadow-xs",
        };
    }
  };

  const getNivelBadge = (nivel: string) => {
    switch (nivel) {
      case "Muy Alta":
        return "bg-rose-100 text-rose-800 border-rose-300";
      case "Alta":
        return "bg-orange-100 text-orange-800 border-orange-300";
      case "Media":
        return "bg-amber-100 text-amber-800 border-amber-300";
      case "Baja":
        return "bg-emerald-100 text-emerald-800 border-emerald-300";
      default:
        return "bg-teal-100 text-teal-800 border-teal-300";
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Encabezado y Selector de Auxiliar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
            <ListTodo className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {selectedAuxiliar
                ? `Cola de Trabajo: ${selectedAuxiliar.nombre}`
                : "Cola de Trabajo: Todos los Auxiliares"}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {selectedAuxiliar
                ? `Seguimiento de pedidos y avance de fases asignadas a ${selectedAuxiliar.nombre}.`
                : "Visualización global de asignaciones y progreso de fases de todo el equipo operativo."}
            </p>
          </div>
        </div>

        {/* Selector de Auxiliar para simulación/conmutación de usuario */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-xl px-3 py-1.5 shadow-xs">
            <User className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
              Operador:
            </span>
            <select
              value={selectedAuxiliarId}
              onChange={(e) => handleAuxiliarChange(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
            >
              <option value="ALL" className="text-slate-900 font-bold">
                👥 Todos los Auxiliares (Vista Global)
              </option>
              <optgroup label="Auxiliares Individuales">
                {auxiliares.map((aux) => (
                  <option key={aux.id} value={aux.id} className="text-slate-900">
                    {aux.nombre}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <button
            onClick={() => fetchAuxiliaresAndOrders()}
            disabled={loading}
            className="p-2 rounded-xl bg-white border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shadow-xs cursor-pointer"
            title="Recargar cola"
          >
            <RotateCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Selector Rápido de Auxiliares (Botones Pill) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <span className="text-xs font-semibold text-slate-500 mr-1 flex items-center gap-1 shrink-0">
          <User className="w-3.5 h-3.5 text-indigo-600" />
          Ver cola de:
        </span>
        <button
          onClick={() => handleAuxiliarChange("ALL")}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            selectedAuxiliarId === "ALL"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
          }`}
        >
          👥 Todos los Auxiliares ({pedidos.length})
        </button>
        {auxiliares.map((aux) => {
          const isSelected = selectedAuxiliarId === aux.id;
          return (
            <button
              key={aux.id}
              onClick={() => handleAuxiliarChange(aux.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                isSelected
                  ? "bg-indigo-600 text-white font-bold shadow-xs"
                  : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
              }`}
            >
              {aux.nombre}
            </button>
          );
        })}
      </div>

      {/* Resumen del Auxiliar Seleccionado o Global */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {selectedAuxiliar ? `Pedidos Activos (${selectedAuxiliar.nombre})` : "Pedidos Activos (Equipo)"}
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-black text-indigo-700">
              {pedidosActivos.length}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              pendientes por liquidar
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {selectedAuxiliar ? `Tiempo Pendiente (${selectedAuxiliar.nombre})` : "Tiempo Pendiente Global"}
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-black text-blue-700">
              {cargaPendienteMinutos}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              min (~{(cargaPendienteMinutos / 60).toFixed(1)} hrs {selectedAuxiliar ? `de ${selectedAuxiliar.capacidad_diaria}m` : `en ${auxiliares.length} auxiliares`})
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {selectedAuxiliar ? `Finalizados Hoy (${selectedAuxiliar.nombre})` : "Finalizados Hoy (Equipo)"}
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-black text-emerald-700">
              {pedidosFinalizados.length}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              completaron las 3 etapas
            </span>
          </div>
        </div>
      </div>

      {/* Barra de Filtro de Estado */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStatusFilter("ACTIVOS")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === "ACTIVOS"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Cola Activa ({pedidosActivos.length})
          </button>
          <button
            onClick={() => setStatusFilter("FINALIZADOS")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === "FINALIZADOS"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Finalizados ({pedidosFinalizados.length})
          </button>
          <button
            onClick={() => setStatusFilter("TODOS")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === "TODOS"
                ? "bg-slate-200 text-slate-800 border border-slate-300"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Todos ({pedidos.length})
          </button>
        </div>
      </div>

      {/* Lista de Tarjetas de Pedidos en la Cola */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse shadow-xs"
            />
          ))}
        </div>
      ) : displayedPedidos.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white border border-dashed border-slate-300 shadow-xs">
          <Sparkles className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-slate-800 font-bold">
            {statusFilter === "ACTIVOS"
              ? selectedAuxiliarId === "ALL"
                ? "¡No hay pedidos pendientes en la cola general del equipo!"
                : "¡No tienes pedidos pendientes en tu cola de trabajo!"
              : "No se encontraron pedidos con este filtro."}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Los nuevos pedidos asignados por el balanceador inteligente aparecerán aquí.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {displayedPedidos.map((pedido) => {
            const etapa1 = getStageBadge(pedido.etapa1_grabacion);
            const etapa2 = getStageBadge(pedido.etapa2_clasificacion);
            const etapa3 = getStageBadge(pedido.etapa3_liquidacion);
            const isCompleted = pedido.estado === EstadoPedido.FINALIZADO;

            return (
              <div
                key={pedido.id}
                className={`p-6 rounded-2xl border transition-all ${
                  isCompleted
                    ? "bg-slate-50/70 border-slate-200 opacity-90 hover:opacity-100 shadow-xs"
                    : "bg-white border-slate-200 shadow-xs hover:border-slate-300"
                }`}
              >
                {/* Cabecera del Pedido */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xl font-black text-slate-900 tracking-wider">
                      {pedido.codigoCompleto}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border shadow-2xs ${
                        getFaseBadge(pedido.faseActual).classes
                      }`}
                    >
                      {getFaseBadge(pedido.faseActual).label}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getNivelBadge(
                        pedido.nivelDificultad
                      )}`}
                    >
                      Dificultad {pedido.nivelDificultad} ({pedido.scoreDificultad.toFixed(2)})
                    </span>
                    {isCompleted && (
                      <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Finalizado
                      </span>
                    )}
                    {/* Badge del Operador Asignado a la Fase Activa */}
                    {pedido.auxiliar ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 font-bold text-xs shadow-2xs">
                        <User className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Operador: <strong className="text-indigo-950 font-black">{pedido.auxiliar.nombre}</strong></span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold text-xs">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                        <span>Sin Asignar</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
                    <div className="flex items-center gap-1.5 font-mono">
                      <Clock className="w-4 h-4 text-indigo-600" />
                      <span className="text-slate-900 font-bold">
                        Fase: {getTiempoFaseActiva(pedido)} min
                      </span>
                      <span className="text-slate-400 font-normal">
                        (Total: {pedido.esfuerzoMinutosEstimado} min)
                      </span>
                    </div>
                    <span className="text-slate-600">
                      Ítems:{" "}
                      <strong className="text-slate-900 font-bold">
                        {pedido.cantidadItems || pedido.prefijoRel?.items_promedio}
                      </strong>
                    </span>
                    <span className="text-slate-600">
                      Aduana:{" "}
                      <strong className="text-slate-900 font-bold">
                        {pedido.lugar_nacionalizacion || pedido.prefijoRel?.lugar_nacionalizacion}
                      </strong>
                    </span>
                    <span className="text-slate-600">
                      Vía:{" "}
                      <strong className="text-slate-900 font-bold">
                        {pedido.via_transporte || pedido.prefijoRel?.via_transporte}
                      </strong>
                    </span>
                    {pedido.fechaETA && (
                      <span className="text-slate-600">
                        ETA:{" "}
                        <strong className="text-slate-900 font-bold">
                          {new Date(pedido.fechaETA).toLocaleDateString("es-CO", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                {/* Tracker de 3 Etapas Consecutivas */}
                <div className="mt-5 space-y-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
                    Progreso de Etapas Operativas (Desarrollo Consecutivo):
                  </span>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Etapa 1: Grabación de Factura */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-slate-800">
                            Etapa 1
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${etapa1.classes}`}
                          >
                            {etapa1.text}
                          </span>
                        </div>
                        <p className="text-xs text-slate-900 font-bold">
                          Grabación de Factura
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Digitación de cabeceras, líneas e ítems del pedido.
                        </p>
                        <div className="mt-2 text-[10px] text-slate-600 space-y-0.5 bg-white p-2 rounded-lg border border-slate-200">
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-medium">Tiempo Fase:</span>
                            <span className="font-mono font-bold text-slate-800">{pedido.tiempoFase1Min || Math.round(pedido.esfuerzoMinutosEstimado * 0.27)} min</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-medium">Auxiliar:</span>
                            <span className="font-semibold text-indigo-700">{pedido.auxiliarFase1?.nombre || (pedido.faseActual === "FASE_1_GRABACION" ? pedido.auxiliar?.nombre : null) || "Sin Asignar"}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() =>
                          handleStageToggle(
                            pedido.id,
                            "etapa1_grabacion",
                            pedido.etapa1_grabacion
                          )
                        }
                        disabled={updatingId === pedido.id}
                        className={`w-full py-2 px-3 rounded-lg text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${etapa1.buttonClasses}`}
                      >
                        {pedido.etapa1_grabacion === EstadoEtapa.COMPLETADO ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Completada (Reabrir)
                          </>
                        ) : pedido.etapa1_grabacion === EstadoEtapa.EN_PROCESO ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            Marcar como Completada
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            Iniciar Grabación
                          </>
                        )}
                      </button>
                    </div>

                    {/* Etapa 2: Clasificación y Descripciones Mínimas */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-slate-800">
                            Etapa 2
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${etapa2.classes}`}
                          >
                            {etapa2.text}
                          </span>
                        </div>
                        <p className="text-xs text-slate-900 font-bold">
                          Clasificación Arancelaria y VUCE
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Descripciones mínimas, subpartidas, vistos buenos VUCE y normas de origen.
                        </p>
                        <div className="mt-2 text-[10px] text-slate-600 space-y-0.5 bg-white p-2 rounded-lg border border-slate-200">
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-medium">Tiempo Fase:</span>
                            <span className="font-mono font-bold text-slate-800">{pedido.tiempoFase2Min || Math.round(pedido.esfuerzoMinutosEstimado * 0.54)} min</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-medium">Auxiliar:</span>
                            <span className="font-semibold text-indigo-700">{pedido.auxiliarFase2?.nombre || (pedido.faseActual === "FASE_2_CLASIFICACION" ? pedido.auxiliar?.nombre : null) || "Sin Asignar"}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() =>
                          handleStageToggle(
                            pedido.id,
                            "etapa2_clasificacion",
                            pedido.etapa2_clasificacion
                          )
                        }
                        disabled={updatingId === pedido.id}
                        className={`w-full py-2 px-3 rounded-lg text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${etapa2.buttonClasses}`}
                      >
                        {pedido.etapa2_clasificacion === EstadoEtapa.COMPLETADO ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Completada (Reabrir)
                          </>
                        ) : pedido.etapa2_clasificacion === EstadoEtapa.EN_PROCESO ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            Marcar como Completada
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            Iniciar Clasificación
                          </>
                        )}
                      </button>
                    </div>

                    {/* Etapa 3: Declaración y Liquidación */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-slate-800">
                            Etapa 3
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${etapa3.classes}`}
                          >
                            {etapa3.text}
                          </span>
                        </div>
                        <p className="text-xs text-slate-900 font-bold">
                          Declaración y Liquidación
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Formulario 500, tributos aduaneros, TRM y transmisión electrónica.
                        </p>
                        <div className="mt-2 text-[10px] text-slate-600 space-y-0.5 bg-white p-2 rounded-lg border border-slate-200">
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-medium">Tiempo Fase:</span>
                            <span className="font-mono font-bold text-slate-800">{pedido.tiempoFase3Min || Math.round(pedido.esfuerzoMinutosEstimado * 0.19)} min</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-medium">Auxiliar:</span>
                            <span className="font-semibold text-indigo-700">{pedido.auxiliarFase3?.nombre || (pedido.faseActual === "FASE_3_LIQUIDACION" ? pedido.auxiliar?.nombre : null) || "Sin Asignar"}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() =>
                          handleStageToggle(
                            pedido.id,
                            "etapa3_liquidacion",
                            pedido.etapa3_liquidacion
                          )
                        }
                        disabled={updatingId === pedido.id}
                        className={`w-full py-2 px-3 rounded-lg text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${etapa3.buttonClasses}`}
                      >
                        {pedido.etapa3_liquidacion === EstadoEtapa.COMPLETADO ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Completada (Reabrir)
                          </>
                        ) : pedido.etapa3_liquidacion === EstadoEtapa.EN_PROCESO ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            Completar y Finalizar Pedido
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            Iniciar Liquidación
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Nota de Descuento de Carga */}
                {isCompleted && (
                  <div className="mt-4 pt-3 border-t border-emerald-100 flex items-center justify-between text-xs text-emerald-800">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Pedido 100% completado. El esfuerzo de {pedido.esfuerzoMinutosEstimado} min ha sido descontado de la cola activa del auxiliar.
                    </span>
                    {pedido.fechaFinalizacion && (
                      <span className="text-[11px] text-slate-500 font-medium">
                        Finalizado el: {new Date(pedido.fechaFinalizacion).toLocaleString()}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
