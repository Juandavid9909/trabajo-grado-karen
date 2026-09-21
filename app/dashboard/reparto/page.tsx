"use client";

import { useState, useEffect } from "react";
import {
  Boxes,
  Users,
  Clock,
  Play,
  UserCheck,
  AlertTriangle,
  RotateCw,
  Search,
  CheckCircle,
  ExternalLink,
  ChevronRight,
  Shield,
} from "lucide-react";
import Link from "next/link";

export default function RepartoDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [auxiliaresList, setAuxiliaresList] = useState<any[]>([]);
  const [distributing, setDistributing] = useState(false);
  const [reassigningId, setReassigningId] = useState<string | null>(null);
  const [targetAuxiliarId, setTargetAuxiliarId] = useState<string>("");
  const [actionMessage, setActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [filterAuxiliar, setFilterAuxiliar] = useState<string>("ALL");
  const [filterEstado, setFilterEstado] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const fetchData = async () => {
    try {
      setLoading(true);
      const [repartoRes, pedidosRes, auxRes] = await Promise.all([
        fetch("/api/reparto"),
        fetch("/api/pedidos"),
        fetch("/api/auxiliares"),
      ]);

      const repartoData = await repartoRes.json();
      const pedidosData = await pedidosRes.json();
      const auxData = await auxRes.json();

      setData(repartoData);
      setPedidos(Array.isArray(pedidosData) ? pedidosData : []);
      setAuxiliaresList(Array.isArray(auxData) ? auxData : []);
    } catch (err: any) {
      console.error("Error fetching dashboard data:", err);
      setActionMessage({
        type: "error",
        text: "Error de conexión al cargar datos del tablero",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Reparto automático masivo (Greedy)
  const handleAutoAssignAll = async () => {
    setDistributing(true);
    setActionMessage(null);
    try {
      const res = await fetch("/api/reparto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Fallo en el reparto automático");
      }

      setActionMessage({
        type: "success",
        text: `¡Reparto completado! Se asignaron ${result.asignadosCount} pedidos mediante Greedy Load Balancing.`,
      });
      await fetchData();
    } catch (err: any) {
      setActionMessage({
        type: "error",
        text: err.message || "Error al procesar reparto automático",
      });
    } finally {
      setDistributing(false);
    }
  };

  // Asignar pedido individual pendiente
  const handleAssignSingle = async (pedidoId: string) => {
    try {
      const res = await fetch("/api/reparto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pedidoId }),
      });
      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Fallo al asignar el pedido");
      }

      setActionMessage({
        type: "success",
        text: `Pedido asignado exitosamente a ${result.auxiliarAsignado.nombre}.`,
      });
      await fetchData();
    } catch (err: any) {
      setActionMessage({
        type: "error",
        text: err.message || "Error al asignar pedido",
      });
    }
  };

  // Reasignación manual de contingencia
  const handleManualReassign = async (pedidoId: string) => {
    if (!targetAuxiliarId) return;

    try {
      const res = await fetch(`/api/pedidos/${pedidoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auxiliarId: targetAuxiliarId }),
      });
      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Error al reasignar");
      }

      const auxNombre =
        auxiliaresList.find((a) => a.id === targetAuxiliarId)?.nombre ||
        "el auxiliar";
      setActionMessage({
        type: "success",
        text: `Pedido ${result.codigoCompleto} reasignado exitosamente a ${auxNombre}.`,
      });
      setReassigningId(null);
      setTargetAuxiliarId("");
      await fetchData();
    } catch (err: any) {
      setActionMessage({
        type: "error",
        text: err.message || "Error al reasignar pedido",
      });
    }
  };

  // Filtrado de pedidos
  const filteredPedidos = pedidos.filter((p) => {
    const matchAux =
      filterAuxiliar === "ALL"
        ? true
        : filterAuxiliar === "UNASSIGNED"
        ? !p.auxiliarId
        : p.auxiliarId === filterAuxiliar;

    const matchEstado =
      filterEstado === "ALL" ? true : p.estado === filterEstado;

    const matchSearch =
      searchQuery.trim() === ""
        ? true
        : p.codigoCompleto.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.prefijoRel?.prefijo.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.auxiliar?.nombre &&
            p.auxiliar.nombre.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchAux && matchEstado && matchSearch;
  });

  const getDificultadBadge = (nivel: string) => {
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

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "FINALIZADO":
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
      case "EN_PROCESO":
        return "bg-blue-500/20 text-blue-300 border-blue-500/40";
      case "SIN_ASIGNAR":
      default:
        return "bg-slate-500/20 text-slate-300 border-slate-500/40";
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Encabezado con Botón de Reparto Masivo */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <Boxes className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Reparto Estratégico y Balanceo de Carga
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Monitoreo en tiempo real de capacidad vs. carga acumulada por
                auxiliar operativo (Algoritmo Greedy).
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={fetchData}
            disabled={loading}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            title="Actualizar datos"
          >
            <RotateCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            onClick={handleAutoAssignAll}
            disabled={
              distributing ||
              loading ||
              !data?.pedidosSinAsignar ||
              data.pedidosSinAsignar.length === 0
            }
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white text-sm font-semibold shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {distributing ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Play className="w-4 h-4 fill-white" />
            )}
            Repartir Todos los Pendientes (
            {data?.stats?.pedidosPendientesCount ?? 0})
          </button>
        </div>
      </div>

      {/* Notificación de Acción */}
      {actionMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
            actionMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-200"
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            {actionMessage.type === "success" ? (
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            )}
            {actionMessage.text}
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-xs text-slate-400 hover:text-white"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Tarjetas KPI Superiores */}
      {data?.stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Carga Total Activa
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-white">
                {data.stats.totalCargaMinutos}
              </span>
              <span className="text-sm font-medium text-slate-400">min</span>
            </div>
            <span className="text-xs text-slate-500 mt-1 block">
              ~{(data.stats.totalCargaMinutos / 60).toFixed(1)} horas de esfuerzo
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Capacidad Total Diaria
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-indigo-300">
                {data.stats.totalCapacidadMinutos}
              </span>
              <span className="text-sm font-medium text-slate-400">min</span>
            </div>
            <span className="text-xs text-slate-500 mt-1 block">
              {data.stats.auxiliaresActivosCount} auxiliares activos (480m c/u)
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Ocupación Global del Equipo
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span
                className={`text-3xl font-extrabold ${
                  data.stats.porcentajeGlobal > 100
                    ? "text-rose-400"
                    : data.stats.porcentajeGlobal > 80
                    ? "text-amber-400"
                    : "text-emerald-400"
                }`}
              >
                {data.stats.porcentajeGlobal}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  data.stats.porcentajeGlobal > 100
                    ? "bg-rose-500"
                    : data.stats.porcentajeGlobal > 80
                    ? "bg-amber-500"
                    : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(100, data.stats.porcentajeGlobal)}%` }}
              />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Pedidos Sin Asignar
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span
                className={`text-3xl font-extrabold ${
                  data.stats.pedidosPendientesCount > 0
                    ? "text-cyan-400"
                    : "text-slate-400"
                }`}
              >
                {data.stats.pedidosPendientesCount}
              </span>
              <span className="text-sm font-medium text-slate-400">pedidos</span>
            </div>
            <span className="text-xs text-slate-500 mt-1 block">
              Listos para el balanceo inteligente
            </span>
          </div>
        </div>
      )}

      {/* Gráfico de Barras: Carga vs Capacidad Diaria por Auxiliar */}
      <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-400" />
              Balance de Carga por Auxiliar Operativo
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Capacidad máxima laboral por jornada: 480 minutos (8 horas).
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-emerald-500" />
              <span className="text-slate-400">&lt; 80% (Óptimo)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-amber-500" />
              <span className="text-slate-400">80 - 100% (Alto)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-rose-500" />
              <span className="text-slate-400">&gt; 100% (Sobrecarga)</span>
            </div>
          </div>
        </div>

        {/* Lista de Barras de Auxiliares */}
        <div className="space-y-5">
          {data?.auxiliares?.map((aux: any) => {
            const pct = aux.porcentajeOcupacion;
            const barColor =
              pct > 100
                ? "bg-rose-500"
                : pct >= 80
                ? "bg-amber-500"
                : "bg-emerald-500";

            return (
              <div
                key={aux.id}
                className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2.5 hover:border-slate-700/80 transition-all"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">
                        {aux.nombre}
                      </span>
                      <span className="text-xs text-slate-500">
                        ({aux.email})
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      {aux.pedidosPendientesCount}{" "}
                      {aux.pedidosPendientesCount === 1
                        ? "pedido en cola activa"
                        : "pedidos en cola activa"}
                    </span>
                  </div>

                  <div className="text-right flex items-center gap-3">
                    <div>
                      <span className="text-base font-extrabold font-mono text-slate-100">
                        {aux.cargaMinutosActual}{" "}
                        <span className="text-xs text-slate-400 font-sans font-normal">
                          / {aux.capacidad_diaria} min
                        </span>
                      </span>
                      <span
                        className={`text-xs font-bold font-mono ml-2.5 px-2 py-0.5 rounded ${
                          pct > 100
                            ? "bg-rose-500/20 text-rose-300"
                            : pct >= 80
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Barra Visual Interactiva */}
                <div className="relative w-full h-3 rounded-full bg-slate-800/80 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                  {/* Marcador del 100% de capacidad */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-400/40 z-10"
                    style={{ left: "100%" }}
                    title="Límite 480 min"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabla de Gestión de Pedidos y Reasignación */}
      <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl shadow-xl space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-400" />
              Gestión Integral de Pedidos y Reasignación de Contingencia
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Reasigna pedidos en caso de ausencias, urgencias o cuellos de
              botella operativos.
            </p>
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {/* Buscador */}
            <div className="relative flex-1 md:flex-initial min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar código..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {/* Filtro por Estado */}
            <select
              value={filterEstado}
              onChange={(e) => setFilterEstado(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none"
            >
              <option value="ALL">Todos los Estados</option>
              <option value="SIN_ASIGNAR">Sin Asignar</option>
              <option value="EN_PROCESO">En Proceso</option>
              <option value="FINALIZADO">Finalizado</option>
            </select>

            {/* Filtro por Auxiliar */}
            <select
              value={filterAuxiliar}
              onChange={(e) => setFilterAuxiliar(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none"
            >
              <option value="ALL">Todos los Auxiliares</option>
              <option value="UNASSIGNED">Sin Asignar</option>
              {auxiliaresList.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tabla */}
        <div className="overflow-x-auto rounded-xl border border-slate-800/80">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 uppercase text-[10px] tracking-wider text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Código / Prefijo</th>
                <th className="py-3 px-4">Dificultad</th>
                <th className="py-3 px-4">SLA Estimado</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4">Auxiliar Asignado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {filteredPedidos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-500">
                    No se encontraron pedidos con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredPedidos.map((pedido) => (
                  <tr
                    key={pedido.id}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-100">
                      <div>
                        <span>{pedido.codigoCompleto}</span>
                        <span className="block font-sans text-[11px] font-normal text-slate-400">
                          {pedido.prefijoRel?.categoria_sector} • {pedido.prefijoRel?.tipo_mercancia}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getDificultadBadge(
                          pedido.nivelDificultad
                        )}`}
                      >
                        {pedido.scoreDificultad.toFixed(2)} - {pedido.nivelDificultad}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-cyan-300 font-mono">
                        <Clock className="w-3.5 h-3.5 text-cyan-400" />
                        {pedido.esfuerzoMinutosEstimado} min
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${getEstadoBadge(
                          pedido.estado
                        )}`}
                      >
                        {pedido.estado.replace("_", " ")}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      {reassigningId === pedido.id ? (
                        <div className="flex items-center gap-2">
                          <select
                            value={targetAuxiliarId}
                            onChange={(e) => setTargetAuxiliarId(e.target.value)}
                            className="h-8 px-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                          >
                            <option value="">Seleccionar...</option>
                            {auxiliaresList.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.nombre}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleManualReassign(pedido.id)}
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                          >
                            Guardar
                          </button>
                          <button
                            onClick={() => setReassigningId(null)}
                            className="text-[11px] text-slate-400 hover:text-white"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {pedido.auxiliar ? (
                            <span className="text-slate-200 font-medium">
                              {pedido.auxiliar.nombre}
                            </span>
                          ) : (
                            <span className="text-amber-400/90 text-[11px] italic">
                              Sin Asignar
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {pedido.estado === "SIN_ASIGNAR" ? (
                        <button
                          onClick={() => handleAssignSingle(pedido.id)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/30 text-[11px] font-semibold transition-colors"
                        >
                          Asignar (Greedy)
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setReassigningId(pedido.id);
                            setTargetAuxiliarId(pedido.auxiliarId || "");
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] transition-colors"
                        >
                          Reasignar
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
