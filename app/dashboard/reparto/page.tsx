"use client";

import { useState, useEffect } from "react";
import {
  Boxes,
  Users,
  Clock,
  Play,
  AlertTriangle,
  RotateCw,
  RotateCcw,
  RefreshCcw,
  Search,
  CheckCircle,
  CalendarClock,
} from "lucide-react";

export default function RepartoDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [auxiliaresList, setAuxiliaresList] = useState<any[]>([]);
  const [distributing, setDistributing] = useState(false);
  const [resettingMode, setResettingMode] = useState<"keep-phase" | "full" | null>(null);
  const [reassigningId, setReassigningId] = useState<string | null>(null);
  const [targetAuxiliarId, setTargetAuxiliarId] = useState<string>("");
  const [actionMessage, setActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [filterAuxiliar, setFilterAuxiliar] = useState<string>("ALL");
  const [filterEstado, setFilterEstado] = useState<string>("ALL");
  const [filterFase, setFilterFase] = useState<string>("ALL");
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

  // Reparto automático masivo (Modelo Flow-Shop Bidireccional)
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

      const sinCupo = result.sinAsignarPorCapacidadCount || 0;
      if (result.asignadosCount === 0 && sinCupo > 0) {
        setActionMessage({
          type: "error",
          text: `No se pudieron asignar ${sinCupo} pedido(s): todos los auxiliares alcanzaron su techo máximo de capacidad diaria (Cap_i). Los pedidos permanecen SIN ASIGNAR.`,
        });
      } else if (sinCupo > 0) {
        setActionMessage({
          type: "success",
          text: `Reparto completado: ${result.asignadosCount} pedido(s) asignados. ${sinCupo} pedido(s) quedaron SIN ASIGNAR por tope de capacidad diaria (Cap_i).`,
        });
      } else {
        setActionMessage({
          type: "success",
          text: `¡Reparto completado! Se asignaron ${result.asignadosCount} pedido(s) mediante Balanceo Bidireccional Flow-Shop y Afinidad Operativa.`,
        });
      }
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

  // Restaurar pedidos a SIN_ASIGNAR (conservando fase actual o reiniciando desde Fase 1)
  const handleResetOrders = async (keepPhase: boolean) => {
    const confirmMsg = keepPhase
      ? "¿Deseas liberar la asignación de todos los pedidos activos manteniendo la fase en la que se encuentran actualmente?"
      : "¿Deseas reiniciar TODOS los pedidos desde cero (Fase 1: Grabación y estado Sin Asignar)?";

    if (!window.confirm(confirmMsg)) return;

    setResettingMode(keepPhase ? "keep-phase" : "full");
    setActionMessage(null);
    try {
      const res = await fetch("/api/reparto/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keepPhase }),
      });
      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Error al restaurar los pedidos");
      }

      setActionMessage({
        type: "success",
        text: result.message,
      });
      await fetchData();
    } catch (err: any) {
      setActionMessage({
        type: "error",
        text: err.message || "Error al restaurar los pedidos",
      });
    } finally {
      setResettingMode(null);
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

      if (result.assigned === false) {
        setActionMessage({
          type: "error",
          text:
            result.reason ||
            "El pedido permanece SIN ASIGNAR por límite de capacidad diaria.",
        });
        await fetchData();
        return;
      }

      setActionMessage({
        type: "success",
        text: `Pedido asignado a ${result.auxiliarAsignado.nombre} (Afinidad: ${(
          (result.scorePreferencia ?? 0) * 100
        ).toFixed(0)}% • Fase: ${result.tiempoFaseAsignada} min).`,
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

    const matchFase =
      filterFase === "ALL" ? true : p.faseActual === filterFase;

    const matchSearch =
      searchQuery.trim() === ""
        ? true
        : p.codigoCompleto.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.prefijoRel?.prefijo.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.auxiliar?.nombre &&
            p.auxiliar.nombre.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchAux && matchEstado && matchFase && matchSearch;
  });

  const getFaseBadge = (fase?: string) => {
    switch (fase) {
      case "FASE_1_GRABACION":
        return {
          label: "Fase 1: Grabación",
          class: "bg-indigo-50 text-indigo-700 border-indigo-200",
        };
      case "FASE_2_CLASIFICACION":
        return {
          label: "Fase 2: Clasif. + VUCE",
          class: "bg-purple-50 text-purple-700 border-purple-200",
        };
      case "FASE_3_LIQUIDACION":
        return {
          label: "Fase 3: Liquidación",
          class: "bg-cyan-50 text-cyan-700 border-cyan-200",
        };
      case "FINALIZADO":
        return {
          label: "Completado",
          class: "bg-emerald-50 text-emerald-700 border-emerald-200",
        };
      default:
        return {
          label: "Fase 1: Grabación",
          class: "bg-indigo-50 text-indigo-700 border-indigo-200",
        };
    }
  };

  const getTiempoFaseActual = (pedido: any) => {
    const fase = pedido.faseActual || "FASE_1_GRABACION";
    switch (fase) {
      case "FASE_1_GRABACION":
        return pedido.tiempoFase1Min && pedido.tiempoFase1Min > 0
          ? pedido.tiempoFase1Min
          : Math.round(pedido.esfuerzoMinutosEstimado * 0.27);
      case "FASE_2_CLASIFICACION":
        return pedido.tiempoFase2Min && pedido.tiempoFase2Min > 0
          ? pedido.tiempoFase2Min
          : Math.round(pedido.esfuerzoMinutosEstimado * 0.54);
      case "FASE_3_LIQUIDACION":
        return pedido.tiempoFase3Min && pedido.tiempoFase3Min > 0
          ? pedido.tiempoFase3Min
          : Math.round(pedido.esfuerzoMinutosEstimado * 0.19);
      default:
        return 0;
    }
  };

  const getETABadgeInfo = (fechaETA?: string | null) => {
    if (!fechaETA) {
      return {
        label: "Grupo 3: Ordinario",
        sub: "Sin ETA definida",
        class: "bg-slate-100 text-slate-600 border-slate-200",
      };
    }
    const eta = new Date(fechaETA);
    const diffHours = (eta.getTime() - Date.now()) / (1000 * 60 * 60);
    const formatted = eta.toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    if (diffHours <= 48) {
      return {
        label: "G1: Urgente (≤48h)",
        sub: formatted,
        class: "bg-rose-50 text-rose-800 border-rose-200",
      };
    }
    if (diffHours <= 120) {
      return {
        label: "G2: Prioritario",
        sub: formatted,
        class: "bg-amber-50 text-amber-800 border-amber-200",
      };
    }
    return {
      label: "G3: Ordinario",
      sub: formatted,
      class: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  };

  const getDificultadBadge = (nivel: string) => {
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

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case "FINALIZADO":
        return "bg-emerald-100 text-emerald-800 border-emerald-300";
      case "EN_PROCESO":
        return "bg-blue-100 text-blue-800 border-blue-300";
      case "SIN_ASIGNAR":
      default:
        return "bg-slate-100 text-slate-700 border-slate-300";
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Encabezado con Botón de Reparto Masivo */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
              <Boxes className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Reparto Estratégico y Balanceo Bidireccional
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Asignación Flow-Shop multicriterio por urgencia (EDD-LPT),
                afinidad operativa (Pref) y equidad de ocupación y dificultad.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <button
            onClick={fetchData}
            disabled={loading || distributing || resettingMode !== null}
            className="p-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
            title="Actualizar datos"
          >
            <RotateCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            onClick={() => handleResetOrders(true)}
            disabled={
              loading ||
              distributing ||
              resettingMode !== null ||
              pedidos.length === 0
            }
            className="px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs sm:text-sm font-semibold shadow-2xs transition-all flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            title="Deja los pedidos activos como Sin Asignar conservando la fase en la que van"
          >
            {resettingMode === "keep-phase" ? (
              <div className="w-4 h-4 border-2 border-amber-900/30 border-t-amber-900 rounded-full animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4 text-amber-700" />
            )}
            Liberar Asignación (Mantener Fase)
          </button>

          <button
            onClick={() => handleResetOrders(false)}
            disabled={
              loading ||
              distributing ||
              resettingMode !== null ||
              pedidos.length === 0
            }
            className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 text-xs sm:text-sm font-semibold shadow-2xs transition-all flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            title="Restaura todos los pedidos a Fase 1: Grabación y estado Sin Asignar"
          >
            {resettingMode === "full" ? (
              <div className="w-4 h-4 border-2 border-rose-900/30 border-t-rose-900 rounded-full animate-spin" />
            ) : (
              <RefreshCcw className="w-4 h-4 text-rose-700" />
            )}
            Reiniciar Todo (Fase 1)
          </button>

          <button
            onClick={handleAutoAssignAll}
            disabled={
              distributing ||
              resettingMode !== null ||
              loading ||
              !data?.pedidosSinAsignar ||
              data.pedidosSinAsignar.length === 0
            }
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            {actionMessage.type === "success" ? (
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            {actionMessage.text}
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-xs text-slate-500 hover:text-slate-900 font-bold cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Tarjetas KPI Superiores */}
      {data?.stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
              Carga Total Activa
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-slate-900">
                {data.stats.totalCargaMinutos}
              </span>
              <span className="text-sm font-bold text-slate-500">min</span>
            </div>
            <span className="text-xs text-slate-500 mt-1 block font-medium">
              ~{(data.stats.totalCargaMinutos / 60).toFixed(1)} horas en fases activas
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
              Capacidad Total Diaria
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-indigo-700">
                {data.stats.totalCapacidadMinutos}
              </span>
              <span className="text-sm font-bold text-slate-500">min</span>
            </div>
            <span className="text-xs text-slate-500 mt-1 block font-medium">
              Aux 1: 336m (70%) • Aux 2–5: 480m (100%)
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
              Ocupación Global del Equipo
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span
                className={`text-3xl font-extrabold ${
                  data.stats.porcentajeGlobal > 100
                    ? "text-rose-600"
                    : data.stats.porcentajeGlobal > 80
                    ? "text-amber-600"
                    : "text-emerald-600"
                }`}
              >
                {data.stats.porcentajeGlobal}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 mt-2 overflow-hidden border border-slate-200">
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

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
              Pedidos Sin Asignar
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span
                className={`text-3xl font-extrabold ${
                  data.stats.pedidosPendientesCount > 0
                    ? "text-indigo-600"
                    : "text-slate-400"
                }`}
              >
                {data.stats.pedidosPendientesCount}
              </span>
              <span className="text-sm font-bold text-slate-500">pedidos</span>
            </div>
            <span className="text-xs text-slate-500 mt-1 block font-medium">
              Priorización EDD + LPT + Score Marginal
            </span>
          </div>
        </div>
      )}

      {/* Gráfico de Barras: Carga vs Capacidad Diaria por Auxiliar */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              Balance de Ocupación y Dificultad por Auxiliar
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              Capacidad de referencia proporcional por jornada: 336 min (Auxiliar 1) y 480 min (Auxiliares 2 a 5).
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-emerald-500" />
              <span className="text-slate-600">&lt; 80% (Óptimo)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-amber-500" />
              <span className="text-slate-600">80 - 100% (Alto)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-rose-500" />
              <span className="text-slate-600">&gt; 100% (Sobrecarga)</span>
            </div>
          </div>
        </div>

        {/* Lista de Barras de Auxiliares */}
        <div className="space-y-4">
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
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 hover:border-slate-300 transition-all"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="font-bold text-sm text-slate-900">
                        {aux.nombre}
                      </span>
                      <span className="text-xs text-slate-500">
                        ({aux.email})
                      </span>
                      {aux.pedidosPendientesCount > 0 && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Dificultad prom. S̄:{" "}
                          {(aux.dificultadPromedio ?? 0).toFixed(2)}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500 font-medium">
                      {aux.pedidosPendientesCount}{" "}
                      {aux.pedidosPendientesCount === 1
                        ? "pedido en cola activa"
                        : "pedidos en cola activa"}
                    </span>
                  </div>

                  <div className="text-right flex items-center gap-3">
                    <div>
                      <span className="text-base font-extrabold font-mono text-slate-900">
                        {aux.cargaMinutosActual}{" "}
                        <span className="text-xs text-slate-500 font-sans font-normal">
                          / {aux.capacidad_diaria} min
                        </span>
                      </span>
                      <span
                        className={`text-xs font-bold font-mono ml-2.5 px-2 py-0.5 rounded border ${
                          pct > 100
                            ? "bg-rose-100 text-rose-800 border-rose-200"
                            : pct >= 80
                            ? "bg-amber-100 text-amber-800 border-amber-200"
                            : "bg-emerald-100 text-emerald-800 border-emerald-200"
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Barra Visual Interactiva */}
                <div className="relative w-full h-3 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                  {/* Marcador del 100% de capacidad */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-400 z-10"
                    style={{ left: "100%" }}
                    title={`Límite ${aux.capacidad_diaria} min`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabla de Gestión de Pedidos y Reasignación */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600" />
              Gestión Integral de Pedidos y Reasignación de Contingencia
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              Monitoreo de ETA, fases activas, tiempos personalizados y reasignación operativa.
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
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
              />
            </div>

            {/* Filtro por Fase */}
            <select
              value={filterFase}
              onChange={(e) => setFilterFase(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:bg-white cursor-pointer"
            >
              <option value="ALL">Todas las Fases</option>
              <option value="FASE_1_GRABACION">Fase 1: Grabación</option>
              <option value="FASE_2_CLASIFICACION">Fase 2: Clasificación</option>
              <option value="FASE_3_LIQUIDACION">Fase 3: Liquidación</option>
              <option value="FINALIZADO">Finalizado</option>
            </select>

            {/* Filtro por Estado */}
            <select
              value={filterEstado}
              onChange={(e) => setFilterEstado(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:bg-white cursor-pointer"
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
              className="h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:bg-white cursor-pointer"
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
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 uppercase text-[10px] tracking-wider text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Código / Prefijo</th>
                <th className="py-3 px-4">Urgencia (ETA)</th>
                <th className="py-3 px-4">Fase Activa</th>
                <th className="py-3 px-4">Dificultad</th>
                <th className="py-3 px-4">SLA Fase / Total</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4">Auxiliar de Fase</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredPedidos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-400">
                    No se encontraron pedidos con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredPedidos.map((pedido) => {
                  const etaInfo = getETABadgeInfo(pedido.fechaETA);
                  return (
                    <tr
                      key={pedido.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        <div>
                          <span>{pedido.codigoCompleto}</span>
                          <span className="block font-sans text-[11px] font-normal text-slate-500">
                            {pedido.prefijoRel?.categoria_sector} •{" "}
                            {pedido.prefijoRel?.tipoMercancia?.nombre} •{" "}
                            {pedido.cantidadItems ||
                              pedido.prefijoRel?.items_promedio}{" "}
                            líneas •{" "}
                            {pedido.lugar_nacionalizacion ||
                              pedido.prefijoRel?.lugar_nacionalizacion}{" "}
                            (
                            {pedido.via_transporte ||
                              pedido.prefijoRel?.via_transporte}
                            )
                          </span>
                        </div>
                      </td>

                      {/* Urgencia ETA */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold inline-flex items-center gap-1 ${etaInfo.class}`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          {etaInfo.label}
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          {etaInfo.sub}
                        </span>
                      </td>

                      {/* Fase Activa */}
                      <td className="py-3.5 px-4">
                        {(() => {
                          const badge = getFaseBadge(pedido.faseActual);
                          return (
                            <span
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-block shadow-2xs ${badge.class}`}
                            >
                              {badge.label}
                            </span>
                          );
                        })()}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getDificultadBadge(
                            pedido.nivelDificultad
                          )}`}
                        >
                          {pedido.scoreDificultad.toFixed(2)} -{" "}
                          {pedido.nivelDificultad}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-slate-900 font-mono font-bold">
                          <Clock className="w-3.5 h-3.5 text-indigo-600" />
                          {getTiempoFaseActual(pedido)} min
                        </div>
                        <span className="text-[10px] text-slate-400 font-sans block">
                          Total pedido: {pedido.esfuerzoMinutosEstimado} min
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${getEstadoBadge(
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
                              onChange={(e) =>
                                setTargetAuxiliarId(e.target.value)
                              }
                              className="h-8 px-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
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
                              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold shadow-xs cursor-pointer"
                            >
                              Guardar
                            </button>
                            <button
                              onClick={() => setReassigningId(null)}
                              className="text-[11px] text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div>
                            {pedido.auxiliar ? (
                              <span className="text-slate-900 font-bold block">
                                {pedido.auxiliar.nombre}
                              </span>
                            ) : (
                              <span className="text-amber-600 font-bold text-[11px] italic block">
                                Sin Asignar
                              </span>
                            )}
                            {/* Historial de fases anteriores */}
                            {(pedido.auxiliarFase1 || pedido.auxiliarFase2) && (
                              <div className="text-[10px] text-slate-400 flex flex-wrap gap-x-2 mt-0.5">
                                {pedido.auxiliarFase1 &&
                                  pedido.faseActual !== "FASE_1_GRABACION" && (
                                    <span>
                                      F1: {pedido.auxiliarFase1.nombre}
                                    </span>
                                  )}
                                {pedido.auxiliarFase2 &&
                                  pedido.faseActual !==
                                    "FASE_2_CLASIFICACION" && (
                                    <span>
                                      F2: {pedido.auxiliarFase2.nombre}
                                    </span>
                                  )}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {pedido.estado === "SIN_ASIGNAR" ||
                        !pedido.auxiliarId ? (
                          <button
                            onClick={() => handleAssignSingle(pedido.id)}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-semibold transition-colors shadow-xs cursor-pointer"
                          >
                            Asignar Fase
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setReassigningId(pedido.id);
                              setTargetAuxiliarId(pedido.auxiliarId || "");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium transition-colors shadow-xs cursor-pointer"
                          >
                            Reasignar Fase
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
