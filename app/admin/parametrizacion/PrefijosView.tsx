"use client";

import { useState, useEffect } from "react";
import {
  Settings,
  Plus,
  Pencil,
  Trash2,
  Search,
  Check,
  X,
  Clock,
  Layers,
  ShieldCheck,
  AlertCircle,
  FileCheck2,
  Ship,
  Sparkles,
  RotateCw,
} from "lucide-react";
import { calculateDifficultyScore } from "@/lib/algorithms/difficulty";
import { calculateEstimatedTimeMinutes } from "@/lib/algorithms/sla";

export default function ParametrizacionPage() {
  const [prefijos, setPrefijos] = useState<any[]>([]);
  const [tiposMercancia, setTiposMercancia] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sectorFilter, setSectorFilter] = useState("ALL");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form State
  const initialForm = {
    prefijo: "",
    categoria_sector: "AUTOS",
    subcategoria_proveedor: "",
    tipoMercanciaId: "",
    items_promedio: 50,
    via_transporte: "AEREA",
    lugar_nacionalizacion: "BOGOTA",
    pais_procedencia: "EEUU",
    requiere_criterio_origen: false,
    requiere_registro_importacion: false,
    tiempo_grabacion_min_per_item: 1.5,
    tiempo_clasificacion_min_per_item: 3.0,
    tiempo_liquidacion_min_per_item: 1.0,
    tiempo_fijo_tramites_min: 0.0,
  };

  const [formData, setFormData] = useState(initialForm);

  const fetchTipos = async () => {
    try {
      const res = await fetch("/api/tipos-mercancia");
      const data = await res.json();
      setTiposMercancia(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchPrefijos = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/prefijos");
      const data = await res.json();
      setPrefijos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error al cargar prefijos:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTipos();
    fetchPrefijos();
  }, []);

  const openNewModal = () => {
    setEditingId(null);
    setFormData(initialForm);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (p: any) => {
    setEditingId(p.id);
    setFormData({
      prefijo: p.prefijo,
      categoria_sector: p.categoria_sector,
      subcategoria_proveedor: p.subcategoria_proveedor || "",
      tipoMercanciaId: p.tipoMercanciaId || "",
      items_promedio: p.items_promedio,
      via_transporte: p.via_transporte,
      lugar_nacionalizacion: p.lugar_nacionalizacion,
      pais_procedencia: p.pais_procedencia,
      requiere_criterio_origen: Boolean(p.requiere_criterio_origen),
      requiere_registro_importacion: Boolean(p.requiere_registro_importacion),
      tiempo_grabacion_min_per_item: p.tiempo_grabacion_min_per_item,
      tiempo_clasificacion_min_per_item: p.tiempo_clasificacion_min_per_item,
      tiempo_liquidacion_min_per_item: p.tiempo_liquidacion_min_per_item,
      tiempo_fijo_tramites_min: p.tiempo_fijo_tramites_min,
    });
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleDelete = async (id: string, code: string) => {
    if (!confirm(`¿Estás seguro de eliminar la parametrización del prefijo "${code}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/prefijos/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "No se pudo eliminar el prefijo");
      }
      await fetchPrefijos();
    } catch (err: any) {
      alert(err.message || "Error al eliminar");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const url = editingId ? `/api/prefijos/${editingId}` : "/api/prefijos";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Error al guardar el prefijo");
      }

      setModalOpen(false);
      await fetchPrefijos();
    } catch (err: any) {
      setErrorMsg(err.message || "Ocurrió un error inesperado");
    } finally {
      setSaving(false);
    }
  };

  // Preview algorítmico en tiempo real dentro del modal
  const selectedTipo = tiposMercancia.find(t => t.id === formData.tipoMercanciaId) || { nombre: "N/A", puntos: 1 };
  const previewDiff = calculateDifficultyScore({
    ...formData,
    tipo_mercancia: selectedTipo
  } as any);
  const previewSla = calculateEstimatedTimeMinutes(formData as any);

  const filteredPrefijos = prefijos.filter((p) => {
    const matchSector =
      sectorFilter === "ALL" ? true : p.categoria_sector === sectorFilter;
    const matchSearch =
      searchQuery.trim() === ""
        ? true
        : p.prefijo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.subcategoria_proveedor &&
          p.subcategoria_proveedor.toLowerCase().includes(searchQuery.toLowerCase())) ||
        p.tipoMercancia?.nombre?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchSector && matchSearch;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Parametrización de Prefijos y Tiempos SLA
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Configura los atributos aduaneros, factores de complejidad y tiempos estándar por ítem.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={fetchPrefijos}
            disabled={loading}
            className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors cursor-pointer"
          >
            <RotateCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            onClick={openNewModal}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Prefijo
          </button>
        </div>
      </div>

      {/* Barra de Búsqueda y Filtros */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por prefijo, proveedor o tipo..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
            Sector:
          </span>
          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="h-10 px-3 rounded-xl bg-white border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
          >
            <option value="ALL">Todos los Sectores</option>
            <option value="AUTOS">Autos</option>
            <option value="MOTOS">Motos</option>
            <option value="VARIOS">Varios</option>
          </select>
        </div>
      </div>

      {/* Tabla CRUD de Prefijos */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 uppercase text-[10px] tracking-wider text-slate-500 font-semibold border-b border-slate-200">
            <tr>
              <th className="py-3.5 px-4">Prefijo / Proveedor</th>
              <th className="py-3.5 px-4">Sector / Mercancía</th>
              <th className="py-3.5 px-4">Ítems Promedio</th>
              <th className="py-3.5 px-4">Logística & Aduana</th>
              <th className="py-3.5 px-4">Trámites (VUCE/TLC)</th>
              <th className="py-3.5 px-4">Tiempos SLA (min/ítem)</th>
              <th className="py-3.5 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredPrefijos.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-10 text-slate-400 font-medium">
                  No se encontraron prefijos parametrizados.
                </td>
              </tr>
            ) : (
              filteredPrefijos.map((p) => (
                <tr
                  key={p.id}
                  className="hover:bg-slate-50/80 transition-colors"
                >
                  <td className="py-4 px-4 font-mono font-bold text-slate-900">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold text-sm">
                        {p.prefijo}
                      </span>
                      <span className="font-sans text-slate-600 font-normal text-xs">
                        {p.subcategoria_proveedor || "Sin proveedor"}
                      </span>
                    </div>
                  </td>

                  <td className="py-4 px-4">
                    <span className="font-semibold text-slate-800 block">
                      {p.categoria_sector}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {p.tipoMercancia?.nombre}
                    </span>
                  </td>

                  <td className="py-4 px-4 font-mono font-semibold text-slate-800">
                    {p.items_promedio} líneas
                  </td>

                  <td className="py-4 px-4 text-slate-700">
                    <div>
                      <span className="font-medium text-slate-800">{p.lugar_nacionalizacion}</span>
                      <span className="block text-[11px] text-slate-500">
                        {p.via_transporte} • Origen: {p.pais_procedencia}
                      </span>
                    </div>
                  </td>

                  <td className="py-4 px-4">
                    <div className="flex flex-col gap-1">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded w-fit ${p.requiere_registro_importacion
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-slate-100 text-slate-500 border border-slate-200"
                          }`}
                      >
                        VUCE: {p.requiere_registro_importacion ? "Sí (+30m)" : "No"}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded w-fit ${p.requiere_criterio_origen
                            ? "bg-cyan-50 text-cyan-800 border border-cyan-200"
                            : "bg-slate-100 text-slate-500 border border-slate-200"
                          }`}
                      >
                        TLC: {p.requiere_criterio_origen ? "Sí" : "No"}
                      </span>
                    </div>
                  </td>

                  <td className="py-4 px-4 text-[11px] font-mono text-slate-600">
                    <div>Grab: {p.tiempo_grabacion_min_per_item}m</div>
                    <div>Clasif: {p.tiempo_clasificacion_min_per_item}m</div>
                    <div>Liq: {p.tiempo_liquidacion_min_per_item}m</div>
                  </td>

                  <td className="py-4 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => openEditModal(p)}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                        title="Editar prefijo"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(p.id, p.prefijo)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors cursor-pointer"
                        title="Eliminar prefijo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal para Crear/Editar Prefijo */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl space-y-6 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Settings className="w-5 h-5 text-indigo-600" />
                {editingId ? "Editar Parametrización de Prefijo" : "Nuevo Prefijo de Importación"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Prefijo */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Código Prefijo (3 letras)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="Ej. PDS"
                    value={formData.prefijo}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        prefijo: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm font-mono font-bold text-indigo-700 uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                {/* Sector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sector / Categoría
                  </label>
                  <select
                    value={formData.categoria_sector}
                    onChange={(e) =>
                      setFormData({ ...formData, categoria_sector: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="AUTOS">AUTOS</option>
                    <option value="MOTOS">MOTOS</option>
                    <option value="VARIOS">VARIOS</option>
                  </select>
                </div>

                {/* Proveedor */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subcategoría / Proveedor
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Shell, Poweroad"
                    value={formData.subcategoria_proveedor}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        subcategoria_proveedor: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                {/* Tipo de Mercancía */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tipo de Mercancía
                  </label>
                  <select
                    value={formData.tipoMercanciaId}
                    onChange={(e) =>
                      setFormData({ ...formData, tipoMercanciaId: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="" disabled>Seleccione un tipo...</option>
                    {tiposMercancia.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nombre} (Puntos: {t.puntos})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Ítems Promedio */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Ítems Promedio por Pedido
                    </label>
                    <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      {formData.items_promedio > 800
                        ? "5 pts (≥801)"
                        : formData.items_promedio > 300
                        ? "4 pts (301-800)"
                        : formData.items_promedio > 80
                        ? "3 pts (81-300)"
                        : formData.items_promedio >= 20
                        ? "2 pts (20-80)"
                        : "1 pto (<20)"}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    required
                    value={formData.items_promedio}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        items_promedio: Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs font-mono text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <span className="text-[10px] text-slate-500 block mt-1">
                    Escala F1: &lt;20 (1p) • 20-80 (2p) • 81-300 (3p) • 301-800 (4p) • &gt;800 (5p)
                  </span>
                </div>

                {/* Aduana / Lugar Nacionalización */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Aduana / Nacionalización
                  </label>
                  <select
                    value={formData.lugar_nacionalizacion}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        lugar_nacionalizacion: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="CARTAGENA">CARTAGENA (5 pts)</option>
                    <option value="BUENAVENTURA">BUENAVENTURA (4 pts)</option>
                    <option value="BOGOTA">BOGOTA (2 pts)</option>
                    <option value="CALI">CALI (1 pto)</option>
                  </select>
                </div>

                {/* Vía Transporte */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vía de Transporte
                  </label>
                  <select
                    value={formData.via_transporte}
                    onChange={(e) =>
                      setFormData({ ...formData, via_transporte: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="AEREA">AEREA</option>
                    <option value="MARITIMA">MARITIMA</option>
                    <option value="CABOTAJE">CABOTAJE</option>
                    <option value="AEREA_MARITIMA">AEREA_MARITIMA</option>
                  </select>
                </div>

                {/* País Procedencia */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    País de Procedencia
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.pais_procedencia}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        pais_procedencia: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Banderas Legales VUCE / TLC */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.requiere_registro_importacion}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        requiere_registro_importacion: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded text-indigo-600 border-slate-300 focus:ring-indigo-500"
                  />
                  <span className="text-xs text-slate-700">
                    <strong className="block text-indigo-900 font-semibold">
                      Requiere VUCE / Registro de Importación
                    </strong>
                    Añade 5 pts en Factor 2 y 30 min fijos de trámite.
                  </span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.requiere_criterio_origen}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        requiere_criterio_origen: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded text-indigo-600 border-slate-300 focus:ring-indigo-500"
                  />
                  <span className="text-xs text-slate-700">
                    <strong className="block text-cyan-900 font-semibold">
                      Requiere Criterio de Origen / Certificado TLC
                    </strong>
                    Añade 5 pts en Factor 3 de complejidad.
                  </span>
                </label>
              </div>

              {/* Tiempos Estándar SLA por Ítem */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Tiempos Estándar SLA (Minutos por Ítem / Línea)
                </h3>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Grabación Factura (min/it)
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={formData.tiempo_grabacion_min_per_item}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tiempo_grabacion_min_per_item: Number(e.target.value),
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-300 text-xs font-mono text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Clasificación (min/it)
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={formData.tiempo_clasificacion_min_per_item}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tiempo_clasificacion_min_per_item: Number(e.target.value),
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-300 text-xs font-mono text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Liquidación (min/it)
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={formData.tiempo_liquidacion_min_per_item}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tiempo_liquidacion_min_per_item: Number(e.target.value),
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-300 text-xs font-mono text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* Preview Dinámico de Resultado de Algoritmos */}
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-600 shrink-0" />
                  <div>
                    <span className="text-xs font-semibold text-indigo-950 block">
                      Previsualización Algorítmica en Tiempo Real
                    </span>
                    <span className="text-[11px] text-slate-600">
                      Score: <strong className="text-slate-900">{previewDiff.score.toFixed(2)}/5.00</strong> ({previewDiff.nivel}) • SLA Estimado: <strong className="text-indigo-700">{previewSla.tiempoTotalMinutos} min</strong> ({previewSla.tiempoTotalHoras})
                    </span>
                  </div>
                </div>
              </div>

              {/* Acciones */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-2 cursor-pointer"
                >
                  {saving ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  {editingId ? "Guardar Cambios" : "Crear Parametrización"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
