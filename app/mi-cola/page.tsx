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

      const activeId = targetId || selectedAuxiliarId || (auxData.length > 0 ? auxData[0].id : "");
      if (activeId && !selectedAuxiliarId) {
        setSelectedAuxiliarId(activeId);
      }

      if (activeId) {
        const pedRes = await fetch(`/api/pedidos?auxiliarId=${activeId}`);
        const pedData = await pedRes.json();
        setPedidos(Array.isArray(pedData) ? pedData : []);
      }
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
      const pedRes = await fetch(`/api/pedidos?auxiliarId=${id}`);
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

  // Cálculos de métricas del auxiliar
  const pedidosActivos = pedidos.filter(
    (p) => p.estado === EstadoPedido.EN_PROCESO || p.estado === EstadoPedido.SIN_ASIGNAR
  );
  const pedidosFinalizados = pedidos.filter(
    (p) => p.estado === EstadoPedido.FINALIZADO
  );
  const cargaPendienteMinutos = pedidosActivos.reduce(
    (acc, p) => acc + (p.esfuerzoMinutosEstimado || 0),
    0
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
          classes: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
          buttonClasses: "bg-emerald-600/30 text-emerald-200 border-emerald-500/50 hover:bg-emerald-600/50",
        };
      case EstadoEtapa.EN_PROCESO:
        return {
          icon: PlayCircle,
          text: "En Proceso",
          classes: "bg-blue-500/20 text-blue-300 border-blue-500/40 animate-pulse",
          buttonClasses: "bg-blue-600/30 text-blue-200 border-blue-500/50 hover:bg-blue-600/50",
        };
      case EstadoEtapa.PENDIENTE:
      default:
        return {
          icon: Clock,
          text: "Pendiente",
          classes: "bg-slate-800/60 text-slate-400 border-slate-700/60",
          buttonClasses: "bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700/80",
        };
    }
  };

  const getNivelBadge = (nivel: string) => {
    switch (nivel) {
      case "Muy Alta":
        return "bg-rose-500/20 text-rose-300 border-rose-500/40";
      case "Alta":
        return "bg-orange-500/20 text-orange-300 border-orange-500/40";
      case "Media":
        return "bg-amber-500/20 text-amber-300 border-amber-500/40";
      case "Baja":
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
      default:
        return "bg-teal-500/20 text-teal-300 border-teal-500/40";
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Encabezado y Selector de Auxiliar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <ListTodo className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Panel de Trabajo del Auxiliar Operativo
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Seguimiento secuencial de las 3 etapas consecutivas por pedido.
            </p>
          </div>
        </div>

        {/* Selector de Auxiliar para simulación/conmutación de usuario */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-1.5 shadow-inner">
            <User className="w-4 h-4 text-indigo-400 shrink-0" />
            <span className="text-xs text-slate-400 font-medium whitespace-nowrap">
              Operador:
            </span>
            <select
              value={selectedAuxiliarId}
              onChange={(e) => handleAuxiliarChange(e.target.value)}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              {auxiliares.map((aux) => (
                <option key={aux.id} value={aux.id} className="bg-slate-900">
                  {aux.nombre}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => fetchAuxiliaresAndOrders()}
            disabled={loading}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
            title="Recargar cola"
          >
            <RotateCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Resumen del Auxiliar Seleccionado */}
      {selectedAuxiliar && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Pedidos en Cola Activa
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-black text-indigo-300">
                {pedidosActivos.length}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                pendientes por liquidar
              </span>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Tiempo Pendiente de Gestión
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-black text-cyan-300">
                {cargaPendienteMinutos}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                min (~{(cargaPendienteMinutos / 60).toFixed(1)} hrs de {selectedAuxiliar.capacidad_diaria}m)
              </span>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Pedidos Finalizados Hoy
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-black text-emerald-400">
                {pedidosFinalizados.length}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                completaron las 3 etapas
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Barra de Filtro de Estado */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStatusFilter("ACTIVOS")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              statusFilter === "ACTIVOS"
                ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Cola Activa ({pedidosActivos.length})
          </button>
          <button
            onClick={() => setStatusFilter("FINALIZADOS")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              statusFilter === "FINALIZADOS"
                ? "bg-emerald-600/30 text-emerald-300 border border-emerald-500/40"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Finalizados ({pedidosFinalizados.length})
          </button>
          <button
            onClick={() => setStatusFilter("TODOS")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              statusFilter === "TODOS"
                ? "bg-slate-800 text-slate-200 border border-slate-700"
                : "text-slate-400 hover:text-white"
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
              className="h-44 rounded-2xl bg-slate-900/50 border border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : displayedPedidos.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-dashed border-slate-800">
          <Sparkles className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-300 font-semibold">
            {statusFilter === "ACTIVOS"
              ? "¡No tienes pedidos pendientes en tu cola de trabajo!"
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
                className={`p-6 rounded-2xl border backdrop-blur-xl transition-all ${
                  isCompleted
                    ? "bg-slate-950/40 border-slate-800/60 opacity-80 hover:opacity-100"
                    : "bg-slate-900/80 border-slate-800 shadow-xl shadow-slate-950/40"
                }`}
              >
                {/* Cabecera del Pedido */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xl font-black text-white tracking-wider">
                      {pedido.codigoCompleto}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getNivelBadge(
                        pedido.nivelDificultad
                      )}`}
                    >
                      Dificultad {pedido.nivelDificultad} ({pedido.scoreDificultad.toFixed(2)})
                    </span>
                    {isCompleted && (
                      <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Finalizado
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <span className="flex items-center gap-1 text-cyan-300 font-mono font-semibold">
                      <Clock className="w-4 h-4 text-cyan-400" />
                      SLA: {pedido.esfuerzoMinutosEstimado} min
                    </span>
                    <span className="text-slate-400">
                      Ítems:{" "}
                      <strong className="text-slate-200">
                        {pedido.prefijoRel?.items_promedio}
                      </strong>
                    </span>
                    <span className="text-slate-400">
                      Aduana:{" "}
                      <strong className="text-slate-200">
                        {pedido.prefijoRel?.lugar_nacionalizacion}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Tracker de 3 Etapas Consecutivas */}
                <div className="mt-5 space-y-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                    Progreso de Etapas Operativas (Desarrollo Consecutivo):
                  </span>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Etapa 1: Grabación de Factura */}
                    <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-slate-200">
                            Etapa 1
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${etapa1.classes}`}
                          >
                            {etapa1.text}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 font-medium">
                          Grabación de Factura
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Digitación de cabeceras, líneas e ítems del pedido.
                        </p>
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
                        className={`w-full py-2 px-3 rounded-lg text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${etapa1.buttonClasses}`}
                      >
                        {pedido.etapa1_grabacion === EstadoEtapa.COMPLETADO ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            Completada (Reabrir)
                          </>
                        ) : pedido.etapa1_grabacion === EstadoEtapa.EN_PROCESO ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 text-blue-400" />
                            Marcar como Completada
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            Iniciar Grabación
                          </>
                        )}
                      </button>
                    </div>

                    {/* Etapa 2: Clasificación y Descripciones Mínimas */}
                    <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-slate-200">
                            Etapa 2
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${etapa2.classes}`}
                          >
                            {etapa2.text}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 font-medium">
                          Clasificación Arancelaria
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Descripciones mínimas, subpartidas y aranceles.
                        </p>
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
                        className={`w-full py-2 px-3 rounded-lg text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${etapa2.buttonClasses}`}
                      >
                        {pedido.etapa2_clasificacion === EstadoEtapa.COMPLETADO ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            Completada (Reabrir)
                          </>
                        ) : pedido.etapa2_clasificacion === EstadoEtapa.EN_PROCESO ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 text-blue-400" />
                            Marcar como Completada
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            Iniciar Clasificación
                          </>
                        )}
                      </button>
                    </div>

                    {/* Etapa 3: Declaración y Liquidación */}
                    <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-slate-200">
                            Etapa 3
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${etapa3.classes}`}
                          >
                            {etapa3.text}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 font-medium">
                          Declaración y Liquidación
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Tributos aduaneros, VUCE, TLC y cierre del pedido.
                        </p>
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
                        className={`w-full py-2 px-3 rounded-lg text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${etapa3.buttonClasses}`}
                      >
                        {pedido.etapa3_liquidacion === EstadoEtapa.COMPLETADO ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            Completada (Reabrir)
                          </>
                        ) : pedido.etapa3_liquidacion === EstadoEtapa.EN_PROCESO ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 text-blue-400" />
                            Completar y Finalizar Pedido
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            Iniciar Liquidación
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Nota de Descuento de Carga */}
                {isCompleted && (
                  <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-xs text-emerald-300/80">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      Pedido 100% completado. El esfuerzo de {pedido.esfuerzoMinutosEstimado} min ha sido descontado de la cola activa del auxiliar.
                    </span>
                    {pedido.fechaFinalizacion && (
                      <span className="text-[11px] text-slate-500">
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
