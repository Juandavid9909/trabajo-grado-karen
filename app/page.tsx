import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  Boxes,
  PlusCircle,
  BarChart3,
  ListTodo,
  Settings,
  ShieldCheck,
  Clock,
  ArrowRight,
  TrendingUp,
  Layers,
  Cpu,
  CheckCircle2,
} from "lucide-react";
import { EstadoPedido } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  // Consultas iniciales para el dashboard general
  let stats = {
    totalPedidos: 0,
    pedidosEnProceso: 0,
    pedidosFinalizados: 0,
    pedidosSinAsignar: 0,
    totalMinutosActivos: 0,
    auxiliaresActivos: 0,
    prefijosCount: 0,
  };

  let recentPedidos: any[] = [];

  try {
    const [pedidos, auxiliares, prefijos] = await Promise.all([
      prisma.pedido.findMany({
        include: {
          prefijoRel: true,
          auxiliar: true,
        },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
      prisma.usuario.count({
        where: { rol: "AUXILIAR", activo: true },
      }),
      prisma.caracterizacionPrefijo.count(),
    ]);

    const allPedidos = await prisma.pedido.findMany({
      select: {
        estado: true,
        esfuerzoMinutosEstimado: true,
      },
    });

    recentPedidos = pedidos;
    stats.totalPedidos = allPedidos.length;
    stats.pedidosEnProceso = allPedidos.filter((p) => p.estado === EstadoPedido.EN_PROCESO).length;
    stats.pedidosFinalizados = allPedidos.filter((p) => p.estado === EstadoPedido.FINALIZADO).length;
    stats.pedidosSinAsignar = allPedidos.filter((p) => p.estado === EstadoPedido.SIN_ASIGNAR).length;
    stats.totalMinutosActivos = allPedidos
      .filter((p) => p.estado !== EstadoPedido.FINALIZADO)
      .reduce((acc, p) => acc + (p.esfuerzoMinutosEstimado || 0), 0);
    stats.auxiliaresActivos = auxiliares;
    stats.prefijosCount = prefijos;
  } catch (error) {
    console.error("Error cargando estadísticas de inicio:", error);
  }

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
    <div className="space-y-10 animate-in fade-in duration-500">
      {/* Banner Principal / Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-950 border border-slate-800 p-8 sm:p-10 shadow-2xl">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold">
            <Cpu className="w-3.5 h-3.5" />
            Sistema Estratégico de Asignación Logística
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Caracterización, Dificultad y Reparto Inteligente
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Optimiza la gestión aduanera de repuestos mediante puntuación
            algorítmica multivariable (5 factores), estimación estricta de SLA y
            balanceo automático de carga (Greedy Load Balancing) para el equipo
            de auxiliares operativos.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/pedidos/nuevo"
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-semibold text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              Nuevo Pedido y Caracterización
            </Link>
            <Link
              href="/dashboard/reparto"
              className="px-5 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 font-medium text-sm transition-all flex items-center gap-2"
            >
              <Boxes className="w-4 h-4 text-indigo-400" />
              Ver Tablero de Reparto
            </Link>
          </div>
        </div>
      </div>

      {/* Tarjetas Métricas KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl hover:border-slate-700/80 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Total Pedidos
            </span>
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-white">
              {stats.totalPedidos}
            </span>
            <span className="text-xs text-slate-400 font-medium">registrados</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            {stats.pedidosSinAsignar} pendientes de asignación
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl hover:border-slate-700/80 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Carga Activa Total
            </span>
            <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-cyan-300">
              {stats.totalMinutosActivos}
            </span>
            <span className="text-xs text-slate-400 font-medium">minutos</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            ~{(stats.totalMinutosActivos / 60).toFixed(1)} horas de trabajo pendiente
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl hover:border-slate-700/80 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Equipo Operativo
            </span>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-emerald-400">
              {stats.auxiliaresActivos}
            </span>
            <span className="text-xs text-slate-400 font-medium">auxiliares</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Capacidad: {stats.auxiliaresActivos * 480} min diarios
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl hover:border-slate-700/80 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Pedidos Finalizados
            </span>
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-purple-300">
              {stats.pedidosFinalizados}
            </span>
            <span className="text-xs text-slate-400 font-medium">pedidos</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            3 etapas consecutivas completadas
          </p>
        </div>
      </div>

      {/* Los Tres Pilares de la Solución */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800 space-y-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">
            1
          </div>
          <h3 className="font-bold text-base text-white">
            Algoritmo de Dificultad (5 Factores)
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Ponderación del 40% en volumen de ítems, 20% en VUCE/Licencias, 10%
            en TLC, 10% en aduana y 20% en tipo de mercancía con clasificación de
            Muy Baja a Muy Alta.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800 space-y-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold">
            2
          </div>
          <h3 className="font-bold text-base text-white">
            Estimación de SLA en Minutos
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Suma precisa de tiempos estándar por ítem para Grabación (1.5m),
            Clasificación (3.0m) y Liquidación (1.0m), más 30 minutos fijos por
            trámites VUCE.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800 space-y-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
            3
          </div>
          <h3 className="font-bold text-base text-white">
            Reparto Greedy Load Balancing
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Asignación indivisible de cada pedido al auxiliar con menor carga
            acumulada en cola activa, garantizando equidad y control del límite
            diario de 480 min.
          </p>
        </div>
      </div>

      {/* Pedidos Recientes */}
      <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-xl shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              Pedidos Recientes en Sistema
            </h2>
            <p className="text-xs text-slate-400">
              Últimos pedidos registrados y su estado actual en la cadena operativa.
            </p>
          </div>
          <Link
            href="/dashboard/reparto"
            className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
          >
            Ver todos los pedidos <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800/80">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 uppercase text-[10px] tracking-wider text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Sector / Mercancía</th>
                <th className="py-3 px-4">Dificultad</th>
                <th className="py-3 px-4">SLA Estimado</th>
                <th className="py-3 px-4">Auxiliar</th>
                <th className="py-3 px-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {recentPedidos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-6 text-slate-500">
                    Aún no hay pedidos registrados.
                  </td>
                </tr>
              ) : (
                recentPedidos.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono font-bold text-white">
                      {p.codigoCompleto}
                    </td>
                    <td className="py-3 px-4">
                      {p.prefijoRel?.categoria_sector} • {p.prefijoRel?.tipo_mercancia}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${getNivelBadge(
                          p.nivelDificultad
                        )}`}
                      >
                        {p.nivelDificultad} ({p.scoreDificultad.toFixed(2)})
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-cyan-300">
                      {p.esfuerzoMinutosEstimado} min
                    </td>
                    <td className="py-3 px-4 text-slate-200">
                      {p.auxiliar?.nombre || (
                        <span className="text-amber-400/80 text-[11px] italic">
                          Sin asignar
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          p.estado === "FINALIZADO"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : p.estado === "EN_PROCESO"
                            ? "bg-blue-500/20 text-blue-300"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {p.estado.replace("_", " ")}
                      </span>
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
