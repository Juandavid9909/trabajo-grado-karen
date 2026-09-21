"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  calculateDifficultyScore,
} from "@/lib/algorithms/difficulty";
import { calculateEstimatedTimeMinutes } from "@/lib/algorithms/sla";
import { DifficultyResult, SlaResult } from "@/lib/types";
import {
  Layers,
  Clock,
  Zap,
  CheckCircle2,
  AlertTriangle,
  FileCheck2,
  Ship,
  MapPin,
  Flame,
  ArrowRight,
  Info,
} from "lucide-react";

export default function NuevoPedidoPage() {
  const router = useRouter();
  const [prefijos, setPrefijos] = useState<any[]>([]);
  const [loadingPrefijos, setLoadingPrefijos] = useState(true);
  const [selectedPrefijoId, setSelectedPrefijoId] = useState<string>("");
  const [consecutivo, setConsecutivo] = useState<string>("");
  const [autoAssign, setAutoAssign] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<any | null>(null);

  // Cargar catálogo de prefijos
  useEffect(() => {
    async function fetchPrefijos() {
      try {
        const res = await fetch("/api/prefijos");
        const data = await res.json();
        if (Array.isArray(data)) {
          setPrefijos(data);
          if (data.length > 0) {
            setSelectedPrefijoId(data[0].id);
          }
        }
      } catch (err) {
        console.error("Error al cargar prefijos:", err);
      } finally {
        setLoadingPrefijos(false);
      }
    }
    fetchPrefijos();
  }, []);

  const currentPrefijo = prefijos.find((p) => p.id === selectedPrefijoId);

  // Cálculos en tiempo real
  let difficulty: DifficultyResult | null = null;
  let sla: SlaResult | null = null;

  if (currentPrefijo) {
    difficulty = calculateDifficultyScore(currentPrefijo);
    sla = calculateEstimatedTimeMinutes(currentPrefijo);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPrefijoId || !consecutivo) {
      setErrorMsg("Por favor selecciona un prefijo e ingresa el consecutivo.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessData(null);

    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prefijoId: selectedPrefijoId,
          consecutivo: consecutivo.trim(),
          autoAssign,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Ocurrió un error al registrar el pedido");
      }

      setSuccessData(data);
      setConsecutivo("");
    } catch (err: any) {
      setErrorMsg(err.message || "Error de conexión al registrar pedido");
    } finally {
      setSubmitting(false);
    }
  };

  const getNivelBadgeClass = (nivel?: string) => {
    switch (nivel) {
      case "Muy Alta":
        return "bg-rose-500/20 text-rose-300 border-rose-500/40";
      case "Alta":
        return "bg-orange-500/20 text-orange-300 border-orange-500/40";
      case "Media":
        return "bg-amber-500/20 text-amber-300 border-amber-500/40";
      case "Baja":
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
      case "Muy Baja":
      default:
        return "bg-teal-500/20 text-teal-300 border-teal-500/40";
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Encabezado */}
      <div className="border-b border-slate-800/80 pb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Ingreso y Caracterización de Pedido
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Ingresa el prefijo y consecutivo para evaluar la dificultad y
              repartir la carga de trabajo en tiempo real.
            </p>
          </div>
        </div>
      </div>

      {/* Alerta de Éxito */}
      {successData && (
        <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg shadow-emerald-950/30">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            <div>
              <p className="font-semibold text-emerald-100">
                ¡Pedido registrado exitosamente!
              </p>
              <p className="text-sm text-emerald-300/90">
                Código Completo:{" "}
                <span className="font-mono font-bold">
                  {successData.pedido?.codigoCompleto}
                </span>
                {successData.assignedTo && (
                  <>
                    {" "}
                    • Asignado a:{" "}
                    <span className="font-bold underline decoration-emerald-400/50">
                      {successData.assignedTo.nombre}
                    </span>{" "}
                    (Nueva carga: {successData.assignedTo.cargaMinutosActual} min)
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push("/dashboard/reparto")}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/40 text-emerald-200 text-xs font-medium transition-colors border border-emerald-500/30 flex items-center gap-1.5"
            >
              Ver en Reparto <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => router.push("/mi-cola")}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 text-xs font-medium transition-colors border border-slate-700"
            >
              Ir a Cola Operativa
            </button>
          </div>
        </div>
      )}

      {/* Alerta de Error */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <p className="text-sm font-medium">{errorMsg}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Columna Izquierda: Formulario de Registro */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl shadow-xl space-y-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <Layers className="w-5 h-5 text-indigo-400" />
              Datos del Pedido
            </h2>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Selector de Prefijo */}
              <div>
                <label className="block text-xs font-medium text-slate-300 uppercase tracking-wider mb-2">
                  Prefijo de Importación
                </label>
                {loadingPrefijos ? (
                  <div className="h-11 rounded-xl bg-slate-800/60 animate-pulse" />
                ) : (
                  <select
                    value={selectedPrefijoId}
                    onChange={(e) => setSelectedPrefijoId(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-colors"
                  >
                    {prefijos.map((p) => (
                      <option key={p.id} value={p.id} className="bg-slate-900">
                        {p.prefijo} — {p.categoria_sector} / {p.tipo_mercancia} ({p.items_promedio} ítems)
                      </option>
                    ))}
                  </select>
                )}
                {currentPrefijo && (
                  <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-slate-500" />
                    Proveedor:{" "}
                    <span className="text-slate-300 font-medium">
                      {currentPrefijo.subcategoria_proveedor || "Estándar"}
                    </span>{" "}
                    • Procedencia:{" "}
                    <span className="text-slate-300 font-medium">
                      {currentPrefijo.pais_procedencia}
                    </span>
                  </p>
                )}
              </div>

              {/* Consecutivo */}
              <div>
                <label className="block text-xs font-medium text-slate-300 uppercase tracking-wider mb-2">
                  Consecutivo del Pedido
                </label>
                <div className="flex items-center gap-2">
                  <span className="px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700/80 font-mono text-sm font-bold text-indigo-300 tracking-wider">
                    {currentPrefijo ? currentPrefijo.prefijo : "PRE"} -
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    placeholder="Ej. 00124"
                    value={consecutivo}
                    onChange={(e) => setConsecutivo(e.target.value.toUpperCase())}
                    className="flex-1 h-11 px-3.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 font-mono font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-colors"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Identificador numérico o alfanumérico del embarque.
                </p>
              </div>

              {/* Checkbox de Reparto Automático */}
              <div className="p-4 rounded-xl bg-indigo-950/20 border border-indigo-900/30 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="autoAssign"
                  checked={autoAssign}
                  onChange={(e) => setAutoAssign(e.target.checked)}
                  className="w-4 h-4 mt-1 rounded border-slate-700 text-indigo-600 focus:ring-indigo-500 bg-slate-900"
                />
                <label htmlFor="autoAssign" className="text-xs text-slate-300 cursor-pointer">
                  <span className="font-semibold text-indigo-300 block mb-0.5">
                    Reparto Inteligente Inmediato (Greedy)
                  </span>
                  Asignar automáticamente al auxiliar operativo con menor carga
                  acumulada en su cola de trabajo.
                </label>
              </div>

              {/* Botón de Envío */}
              <button
                type="submit"
                disabled={submitting || loadingPrefijos}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    Registrar y Caracterizar Pedido
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Tarjeta de Atributos Logísticos */}
          {currentPrefijo && (
            <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/60 text-xs space-y-3">
              <h3 className="font-semibold text-slate-300 flex items-center gap-2">
                <Ship className="w-4 h-4 text-cyan-400" />
                Perfil Logístico del Prefijo
              </h3>
              <div className="grid grid-cols-2 gap-3 text-slate-400">
                <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] text-slate-500 block uppercase">Sector</span>
                  <span className="text-slate-200 font-medium">{currentPrefijo.categoria_sector}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] text-slate-500 block uppercase">Vía</span>
                  <span className="text-slate-200 font-medium">{currentPrefijo.via_transporte}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] text-slate-500 block uppercase">Aduana</span>
                  <span className="text-slate-200 font-medium">{currentPrefijo.lugar_nacionalizacion}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] text-slate-500 block uppercase">Ítems Promedio</span>
                  <span className="text-slate-200 font-medium">{currentPrefijo.items_promedio} líneas</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Columna Derecha: Dashboard en Tiempo Real de Complejidad y SLA */}
        <div className="lg:col-span-7 space-y-6">
          {difficulty && sla ? (
            <div className="space-y-6">
              {/* Tarjeta Resumen Principal */}
              <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900/90 via-slate-900/60 to-slate-950 border border-slate-800/90 shadow-2xl relative overflow-hidden">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Evaluación de Dificultad Algorítmica
                    </span>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span className="text-4xl font-extrabold text-white tracking-tight">
                        {difficulty.score.toFixed(2)}
                      </span>
                      <span className="text-sm font-semibold text-slate-400">
                        / 5.00
                      </span>
                      <span
                        className={`text-xs font-bold px-3 py-1 rounded-full border uppercase tracking-wider ${getNivelBadgeClass(
                          difficulty.nivel
                        )}`}
                      >
                        Nivel {difficulty.nivel}
                      </span>
                    </div>
                  </div>

                  {/* SLA Estimado */}
                  <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80 text-right sm:text-right w-full sm:w-auto">
                    <span className="text-[11px] font-semibold text-slate-400 flex items-center justify-end gap-1">
                      <Clock className="w-3.5 h-3.5 text-cyan-400" />
                      Esfuerzo Estimado (SLA)
                    </span>
                    <p className="text-2xl font-black text-cyan-300 mt-0.5">
                      {sla.tiempoTotalHoras}
                    </p>
                    <span className="text-[10px] text-slate-500">
                      ({sla.tiempoTotalMinutos} minutos laborales)
                    </span>
                  </div>
                </div>

                {/* Barra de Progreso del Score */}
                <div className="mt-5 space-y-1.5">
                  <div className="w-full h-2.5 rounded-full bg-slate-800/90 overflow-hidden p-0.5">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        difficulty.score >= 4.5
                          ? "bg-rose-500 shadow-sm shadow-rose-500/50"
                          : difficulty.score >= 3.5
                          ? "bg-orange-500 shadow-sm shadow-orange-500/50"
                          : difficulty.score >= 2.5
                          ? "bg-amber-500 shadow-sm shadow-amber-500/50"
                          : "bg-emerald-500 shadow-sm shadow-emerald-500/50"
                      }`}
                      style={{
                        width: `${Math.min(100, (difficulty.score / 5.0) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-medium">
                    <span>Muy Baja (&lt; 1.5)</span>
                    <span>Baja (1.5 - 2.5)</span>
                    <span>Media (2.5 - 3.5)</span>
                    <span>Alta (3.5 - 4.5)</span>
                    <span>Muy Alta (&gt;= 4.5)</span>
                  </div>
                </div>
              </div>

              {/* Desglose de los 5 Factores Evaluados */}
              <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl shadow-xl space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-400" />
                  Desglose de los 5 Factores Evaluados
                </h3>

                <div className="space-y-3">
                  {Object.entries(difficulty.factors).map(([key, item]) => {
                    const factorMaxWeighted = (5 * item.pesoPorcentaje) / 100;
                    const factorPct = (item.puntosPonderados / factorMaxWeighted) * 100;

                    return (
                      <div
                        key={key}
                        className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2 hover:border-slate-700/80 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-200">
                              {item.nombre}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-mono">
                              Peso: {item.pesoPorcentaje}%
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-xs font-mono font-bold text-slate-100">
                              +{item.puntosPonderados.toFixed(2)} pts
                            </span>
                            <span className="text-[10px] text-slate-500 ml-1">
                              ({item.puntosAsignados} / 5 pts)
                            </span>
                          </div>
                        </div>

                        <div className="w-full h-1.5 rounded-full bg-slate-800/60 overflow-hidden">
                          <div
                            className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                            style={{ width: `${factorPct}%` }}
                          />
                        </div>

                        <p className="text-[11px] text-slate-400 flex items-center justify-between">
                          <span>{item.detalle}</span>
                          <span className="font-mono text-[10px] text-slate-500">
                            Val: {String(item.valorOriginal)}
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Breakdown de Tiempos SLA */}
              <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl shadow-xl space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-cyan-400" />
                  Desglose Operativo de Tiempos SLA
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-center">
                    <span className="text-[10px] text-slate-400 font-medium uppercase">
                      Grabación Factura
                    </span>
                    <p className="text-base font-bold text-indigo-300 mt-1">
                      {sla.tiempoGrabacionMin} min
                    </p>
                    <span className="text-[9px] text-slate-500">1.5m / ítem</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-center">
                    <span className="text-[10px] text-slate-400 font-medium uppercase">
                      Clasificación
                    </span>
                    <p className="text-base font-bold text-blue-300 mt-1">
                      {sla.tiempoClasificacionMin} min
                    </p>
                    <span className="text-[9px] text-slate-500">3.0m / ítem</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-center">
                    <span className="text-[10px] text-slate-400 font-medium uppercase">
                      Liquidación
                    </span>
                    <p className="text-base font-bold text-cyan-300 mt-1">
                      {sla.tiempoLiquidacionMin} min
                    </p>
                    <span className="text-[9px] text-slate-500">1.0m / ítem</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-center">
                    <span className="text-[10px] text-slate-400 font-medium uppercase">
                      Trámites VUCE/TLC
                    </span>
                    <p className="text-base font-bold text-amber-300 mt-1">
                      {sla.tiempoTramitesMin} min
                    </p>
                    <span className="text-[9px] text-slate-500">Tiempo fijo</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center p-8 rounded-2xl bg-slate-900/30 border border-dashed border-slate-800 text-center">
              <Layers className="w-12 h-12 text-slate-700 mb-3" />
              <p className="text-slate-400 font-medium">
                Selecciona un prefijo para calcular la dificultad y el SLA
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
