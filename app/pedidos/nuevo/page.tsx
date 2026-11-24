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
  CalendarClock,
} from "lucide-react";

function toLocalDatetimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function NuevoPedidoPage() {
  const router = useRouter();
  const [prefijos, setPrefijos] = useState<any[]>([]);
  const [loadingPrefijos, setLoadingPrefijos] = useState(true);
  const [selectedPrefijoId, setSelectedPrefijoId] = useState<string>("");
  const [consecutivo, setConsecutivo] = useState<string>("");
  const [fechaETA, setFechaETA] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return toLocalDatetimeInputValue(d);
  });
  const [customAduana, setCustomAduana] = useState<string>("");
  const [customVia, setCustomVia] = useState<string>("");
  const [customItems, setCustomItems] = useState<number | "">("");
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

  // Sincronizar aduana, vía e ítems con los valores predeterminados del prefijo seleccionado
  useEffect(() => {
    if (currentPrefijo) {
      setCustomAduana(currentPrefijo.lugar_nacionalizacion);
      setCustomVia(currentPrefijo.via_transporte);
      setCustomItems(currentPrefijo.items_promedio);
    }
  }, [selectedPrefijoId, currentPrefijo]);

  // Cálculos en tiempo real basados en la cantidad real de ítems, aduana y vía seleccionadas dinámicamente
  let difficulty: DifficultyResult | null = null;
  let sla: SlaResult | null = null;

  if (currentPrefijo) {
    const activeAduana = customAduana || currentPrefijo.lugar_nacionalizacion;
    const activeVia = customVia || currentPrefijo.via_transporte;
    const activeItems = Number(customItems) > 0 ? Number(customItems) : currentPrefijo.items_promedio;

    const prefijoForCalc = {
      ...currentPrefijo,
      items_promedio: activeItems,
      lugar_nacionalizacion: activeAduana,
      via_transporte: activeVia,
      tipo_mercancia: currentPrefijo.tipoMercancia,
    };
    difficulty = calculateDifficultyScore(prefijoForCalc as any);
    sla = calculateEstimatedTimeMinutes(prefijoForCalc as any);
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
      const activeItems = Number(customItems) > 0 ? Number(customItems) : currentPrefijo?.items_promedio;

      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prefijoId: selectedPrefijoId,
          consecutivo: consecutivo.trim(),
          autoAssign: false, // Los pedidos siempre ingresan como Sin Asignar
          lugar_nacionalizacion: customAduana || currentPrefijo?.lugar_nacionalizacion,
          via_transporte: customVia || currentPrefijo?.via_transporte,
          cantidadItems: activeItems,
          fechaETA: fechaETA ? new Date(fechaETA).toISOString() : null,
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
        return "bg-rose-100 text-rose-800 border-rose-300";
      case "Alta":
        return "bg-orange-100 text-orange-800 border-orange-300";
      case "Media":
        return "bg-amber-100 text-amber-800 border-amber-300";
      case "Baja":
        return "bg-emerald-100 text-emerald-800 border-emerald-300";
      case "Muy Baja":
      default:
        return "bg-teal-100 text-teal-800 border-teal-300";
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Encabezado */}
      <div className="border-b border-slate-200 pb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Ingreso y Caracterización de Pedido
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Ingresa el prefijo y consecutivo para evaluar la dificultad y
              repartir la carga de trabajo en tiempo real.
            </p>
          </div>
        </div>
      </div>

      {/* Alerta de Éxito */}
      {successData && (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            <div>
              <p className="font-semibold text-emerald-950">
                ¡Pedido registrado exitosamente!
              </p>
              <p className="text-sm text-emerald-800">
                Código Completo:{" "}
                <span className="font-mono font-bold text-emerald-950">
                  {successData.pedido?.codigoCompleto}
                </span>{" "}
                • Estado:{" "}
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                  Sin Asignar
                </span>
              </p>
              <p className="text-xs text-emerald-700 mt-0.5">
                El pedido quedó en la bandeja de pendientes, listo para ser asignado en Reparto de Carga.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push("/dashboard/reparto")}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              Ir a Reparto de Carga <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setSuccessData(null)}
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium transition-colors border border-slate-300 cursor-pointer"
            >
              Registrar Otro
            </button>
          </div>
        </div>
      )}

      {/* Alerta de Error */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <p className="text-sm font-medium">{errorMsg}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Columna Izquierda: Formulario de Registro */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Layers className="w-5 h-5 text-indigo-600" />
              Datos del Pedido
            </h2>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Selector de Prefijo */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Prefijo de Importación
                </label>
                {loadingPrefijos ? (
                  <div className="h-11 rounded-xl bg-slate-100 animate-pulse" />
                ) : (
                  <select
                    value={selectedPrefijoId}
                    onChange={(e) => setSelectedPrefijoId(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-colors"
                  >
                    {prefijos.map((p) => (
                      <option key={p.id} value={p.id} className="text-slate-900">
                        {p.prefijo} — {p.categoria_sector} / {p.tipoMercancia?.nombre} ({p.items_promedio} ítems)
                      </option>
                    ))}
                  </select>
                )}
                {currentPrefijo && (
                  <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-slate-400" />
                    Proveedor:{" "}
                    <span className="text-slate-800 font-medium">
                      {currentPrefijo.subcategoria_proveedor || "Estándar"}
                    </span>{" "}
                    • Procedencia:{" "}
                    <span className="text-slate-800 font-medium">
                      {currentPrefijo.pais_procedencia}
                    </span>
                  </p>
                )}
              </div>

              {/* Consecutivo */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Consecutivo del Pedido
                </label>
                <div className="flex items-center gap-2">
                  <span className="px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 font-mono text-sm font-bold text-indigo-700 tracking-wider">
                    {currentPrefijo ? currentPrefijo.prefijo : "PRE"} -
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    placeholder="Ej. 00124"
                    value={consecutivo}
                    onChange={(e) => setConsecutivo(e.target.value.toUpperCase())}
                    className="flex-1 h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-colors"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Identificador numérico o alfanumérico del embarque.
                </p>
              </div>

              {/* Fecha Estimada de Llegada (ETA) - Priorización EDD */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="fechaETAInput"
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-indigo-600" />
                    Fecha Estimada de Llegada (ETA)
                  </label>
                  {fechaETA && (() => {
                    const diffH =
                      (new Date(fechaETA).getTime() - Date.now()) /
                      (1000 * 60 * 60);
                    if (diffH <= 48) {
                      return (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                          Grupo 1: Urgente (≤ 48h)
                        </span>
                      );
                    }
                    if (diffH <= 120) {
                      return (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                          Grupo 2: Prioritario (48–120h)
                        </span>
                      );
                    }
                    return (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                        Grupo 3: Ordinario (&gt; 120h)
                      </span>
                    );
                  })()}
                </div>

                <input
                  id="fechaETAInput"
                  type="datetime-local"
                  value={fechaETA}
                  onChange={(e) => setFechaETA(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-colors"
                />

                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[10px] text-slate-500 font-medium mr-1">
                    Ajuste rápido:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
                      setFechaETA(toLocalDatetimeInputValue(d));
                    }}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer transition-colors"
                  >
                    +24h (Urgente)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date(Date.now() + 72 * 60 * 60 * 1000);
                      setFechaETA(toLocalDatetimeInputValue(d));
                    }}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer transition-colors"
                  >
                    +72h (Prioritario)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
                      setFechaETA(toLocalDatetimeInputValue(d));
                    }}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer transition-colors"
                  >
                    +7 días (Ordinario)
                  </button>
                </div>
              </div>

              {/* Información de Asignación */}
              <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-3">
                <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700 space-y-1">
                  <span className="font-bold text-amber-950 block">
                    Estado inicial: Pedido Sin Asignar
                  </span>
                  <p className="text-slate-600 leading-relaxed">
                    El pedido se guardará sin asignar a ningún auxiliar. Podrás distribuirlo cuando decidas desde el módulo{" "}
                    <span className="font-semibold text-slate-900">Reparto de Carga</span> haciendo clic en{" "}
                    <span className="font-semibold text-indigo-700">«Repartir Todos los Pendientes»</span>.
                  </p>
                </div>
              </div>

              {/* Botón de Envío */}
              <button
                type="submit"
                disabled={submitting || loadingPrefijos}
                className="w-full h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs text-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <Ship className="w-4 h-4 text-indigo-600" />
                  Perfil Logístico del Despacho
                </h3>
                {(customAduana !== currentPrefijo.lugar_nacionalizacion ||
                  customVia !== currentPrefijo.via_transporte ||
                  (customItems !== "" && Number(customItems) !== currentPrefijo.items_promedio)) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomAduana(currentPrefijo.lugar_nacionalizacion);
                        setCustomVia(currentPrefijo.via_transporte);
                        setCustomItems(currentPrefijo.items_promedio);
                      }}
                      className="text-[10px] text-indigo-600 hover:text-indigo-800 font-semibold underline cursor-pointer"
                    >
                      Restablecer
                    </button>
                  )}
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Puedes ajustar la cantidad real de ítems, la aduana o la vía de transporte si difiere de lo habitual. La dificultad y el SLA se recalculan al instante con base en la cantidad real.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-600">
                {/* Sector (Informativo) */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                  <span className="text-[10px] text-slate-500 block uppercase font-medium">Sector / Categoría</span>
                  <span className="text-slate-900 font-bold text-xs">{currentPrefijo.categoria_sector}</span>
                  <span className="text-[10px] text-slate-400 font-mono">{currentPrefijo.tipoMercancia?.nombre}</span>
                </div>

                {/* Ítems Reales del Despacho (Editable) */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 focus-within:border-indigo-400 focus-within:bg-white transition-colors">
                  <div className="flex items-center justify-between">
                    <label htmlFor="customItemsInput" className="text-[10px] text-slate-600 uppercase font-semibold flex items-center gap-1 cursor-pointer">
                      <Layers className="w-3 h-3 text-indigo-600" />
                      Ítems Reales
                    </label>
                    <div className="flex items-center gap-1">
                      {customItems !== "" && Number(customItems) !== currentPrefijo.items_promedio && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-200">
                          Ajustado
                        </span>
                      )}
                      <span className="text-[9px] font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-200">
                        {Number(customItems) > 800
                          ? "5p (≥801)"
                          : Number(customItems) > 300
                            ? "4p (301-800)"
                            : Number(customItems) > 80
                              ? "3p (81-300)"
                              : Number(customItems) >= 20
                                ? "2p (20-80)"
                                : "1p (<20)"}
                      </span>
                    </div>
                  </div>
                  <input
                    id="customItemsInput"
                    type="number"
                    min={1}
                    max={10000}
                    value={customItems}
                    onChange={(e) => {
                      const val = e.target.value === "" ? "" : Math.max(1, Number(e.target.value));
                      setCustomItems(val);
                    }}
                    placeholder={`Promedio: ${currentPrefijo.items_promedio}`}
                    className="w-full h-8 px-2 rounded-lg bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <span className="text-[9px] text-slate-400 block truncate">
                    Promedio base: {currentPrefijo.items_promedio} líneas
                  </span>
                </div>

                {/* Aduana / Lugar Nacionalización (Editable) */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 focus-within:border-indigo-400 focus-within:bg-white transition-colors">
                  <div className="flex items-center justify-between">
                    <label htmlFor="customAduanaSelect" className="text-[10px] text-slate-600 uppercase font-semibold flex items-center gap-1 cursor-pointer">
                      <MapPin className="w-3 h-3 text-indigo-600" />
                      Aduana
                    </label>
                    {customAduana !== currentPrefijo.lugar_nacionalizacion && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-200">
                        Ajustado
                      </span>
                    )}
                  </div>
                  <select
                    id="customAduanaSelect"
                    value={customAduana}
                    onChange={(e) => setCustomAduana(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="CARTAGENA">CARTAGENA (5 pts)</option>
                    <option value="BUENAVENTURA">BUENAVENTURA (4 pts)</option>
                    <option value="BOGOTA">BOGOTA (2 pts)</option>
                    <option value="CALI">CALI (1 pto)</option>
                  </select>
                </div>

                {/* Vía de Transporte (Editable) */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 focus-within:border-indigo-400 focus-within:bg-white transition-colors">
                  <div className="flex items-center justify-between">
                    <label htmlFor="customViaSelect" className="text-[10px] text-slate-600 uppercase font-semibold flex items-center gap-1 cursor-pointer">
                      <Ship className="w-3 h-3 text-blue-600" />
                      Vía de Transporte
                    </label>
                    {customVia !== currentPrefijo.via_transporte && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-200">
                        Ajustado
                      </span>
                    )}
                  </div>
                  <select
                    id="customViaSelect"
                    value={customVia}
                    onChange={(e) => setCustomVia(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="AEREA">AEREA</option>
                    <option value="MARITIMA">MARITIMA</option>
                    <option value="CABOTAJE">CABOTAJE</option>
                    <option value="AEREA_MARITIMA">AEREA_MARITIMA</option>
                  </select>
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
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs relative overflow-hidden">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Evaluación de Dificultad Algorítmica
                    </span>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span className="text-4xl font-extrabold text-slate-900 tracking-tight">
                        {difficulty.score.toFixed(2)}
                      </span>
                      <span className="text-sm font-semibold text-slate-500">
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
                  <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-right sm:text-right w-full sm:w-auto">
                    <span className="text-[11px] font-bold text-slate-600 flex items-center justify-end gap-1">
                      <Clock className="w-3.5 h-3.5 text-indigo-600" />
                      Esfuerzo Estimado (SLA)
                    </span>
                    <p className="text-2xl font-black text-indigo-900 mt-0.5">
                      {sla.tiempoTotalHoras}
                    </p>
                    <span className="text-[10px] text-slate-500 font-medium">
                      ({sla.tiempoTotalMinutos} minutos laborales)
                    </span>
                  </div>
                </div>

                {/* Barra de Progreso del Score */}
                <div className="mt-5 space-y-1.5">
                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden p-0.5 border border-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${difficulty.score >= 4.5
                          ? "bg-rose-500 shadow-xs"
                          : difficulty.score >= 3.5
                            ? "bg-orange-500 shadow-xs"
                            : difficulty.score >= 2.5
                              ? "bg-amber-500 shadow-xs"
                              : "bg-emerald-500 shadow-xs"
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
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-500" />
                  Desglose de los 5 Factores Evaluados
                </h3>

                <div className="space-y-3">
                  {Object.entries(difficulty.factors).map(([key, item]) => {
                    const factorMaxWeighted = (5 * item.pesoPorcentaje) / 100;
                    const factorPct = (item.puntosPonderados / factorMaxWeighted) * 100;

                    return (
                      <div
                        key={key}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {item.nombre}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-mono font-semibold">
                              Peso: {item.pesoPorcentaje}%
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-xs font-mono font-bold text-slate-900">
                              +{item.puntosPonderados.toFixed(2)} pts
                            </span>
                            <span className="text-[10px] text-slate-500 ml-1 font-medium">
                              ({item.puntosAsignados} / 5 pts)
                            </span>
                          </div>
                        </div>

                        <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                            style={{ width: `${factorPct}%` }}
                          />
                        </div>

                        <p className="text-[11px] text-slate-600 flex items-center justify-between">
                          <span>{item.detalle}</span>
                          <span className="font-mono text-[10px] text-slate-500 font-medium">
                            Val: {String(item.valorOriginal)}
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Breakdown de Tiempos SLA */}
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-indigo-600" />
                  Desglose Operativo de Tiempos SLA
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 text-center">
                    <span className="text-[10px] text-slate-600 font-semibold uppercase">
                      Etapa 1: Grabación
                    </span>
                    <p className="text-base font-extrabold text-indigo-900 mt-1">
                      {sla.tiempoGrabacionMin} min
                    </p>
                    <span className="text-[9px] text-slate-500 font-medium">
                      {currentPrefijo?.tiempo_grabacion_min_per_item}m / ítem
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-center">
                    <span className="text-[10px] text-slate-600 font-semibold uppercase">
                      Etapa 2: Clasif. + VUCE
                    </span>
                    <p className="text-base font-extrabold text-blue-900 mt-1">
                      {sla.tiempoClasificacionMin} min
                    </p>
                    <span className="text-[9px] text-slate-500 font-medium">
                      {currentPrefijo?.tiempo_clasificacion_min_per_item}m/ít{" "}
                      {sla.tiempoTramitesMin > 0 ? `(+${sla.tiempoTramitesMin}m VUCE)` : ""}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-100 text-center">
                    <span className="text-[10px] text-slate-600 font-semibold uppercase">
                      Etapa 3: Liquidación
                    </span>
                    <p className="text-base font-extrabold text-teal-900 mt-1">
                      {sla.tiempoLiquidacionMin} min
                    </p>
                    <span className="text-[9px] text-slate-500 font-medium">
                      {currentPrefijo?.tiempo_liquidacion_min_per_item}m / ítem
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-100 text-center">
                    <span className="text-[10px] text-slate-600 font-semibold uppercase">
                      Recargo VUCE
                    </span>
                    <p className="text-base font-extrabold text-amber-900 mt-1">
                      {sla.tiempoTramitesMin} min
                    </p>
                    <span className="text-[9px] text-slate-500 font-medium">
                      {sla.tiempoTramitesMin > 0 ? "Incluido en Etapa 2" : "Libre importación"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center p-8 rounded-2xl bg-white border border-dashed border-slate-300 text-center">
              <Layers className="w-12 h-12 text-slate-400 mb-3" />
              <p className="text-slate-600 font-semibold">
                Selecciona un prefijo para calcular la dificultad y el SLA
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
