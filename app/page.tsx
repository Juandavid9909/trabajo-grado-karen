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
    totalCapacidadDiaria: 0,
    prefijosCount: 0,
  };

  let recentPedidos: any[] = [];

  try {
    const [pedidos, auxiliaresDb, prefijos] = await Promise.all([
      prisma.pedido.findMany({
        include: {
          prefijoRel: {
            include: { tipoMercancia: true },
          },
          auxiliar: true,
        },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
      prisma.usuario.findMany({
        where: { rol: "AUXILIAR", activo: true },
        select: { capacidad_diaria: true },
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
    stats.totalMinutosActivos = Math.round(
      allPedidos
        .filter((p) => p.estado !== EstadoPedido.FINALIZADO)
        .reduce((acc, p) => acc + (p.esfuerzoMinutosEstimado || 0), 0) * 10
    ) / 10;
    stats.auxiliaresActivos = auxiliaresDb.length;
    stats.totalCapacidadDiaria = auxiliaresDb.reduce(
      (sum, a) => sum + (a.capacidad_diaria || 480),
      0
    );
    stats.prefijosCount = prefijos;
  } catch (error) {
    console.error("Error cargando estadísticas de inicio:", error);
  }

  const getNivelBadge = (nivel: string) => {
    switch (nivel) {
      case "Muy Alta":
        return "bg-rose-50 text-rose-700 border-rose-200";
      case "Alta":
        return "bg-orange-50 text-orange-700 border-orange-200";
      case "Media":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "Baja":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      default:
        return "bg-teal-50 text-teal-700 border-teal-200";
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      {/* Banner Principal / Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-blue-600 border border-indigo-500/30 p-8 sm:p-10 shadow-xl text-white">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-indigo-100 text-xs font-semibold backdrop-blur-sm">
            <Cpu className="w-3.5 h-3.5" />
            Sistema Estratégico de Asignación Logística
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Caracterización, Dificultad y Reparto Inteligente
          </h1>
          <p className="text-sm sm:text-base text-indigo-100 leading-relaxed">
            Optimiza la gestión aduanera por subprocesos (Flow-Shop) mediante
            dificultad multicriterio, tiempos estándar individuales por auxiliar,
            matriz de afinidad operativa y balanceo bidireccional de ocupación y complejidad.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/pedidos/nuevo"
              className="px-5 py-3 rounded-xl bg-white text-indigo-900 hover:bg-indigo-50 font-bold text-sm shadow-md transition-all flex items-center gap-2"
            >
              <PlusCircle className="w-4 h-4 text-indigo-600" />
              Nuevo Pedido y Caracterización
            </Link>
            <Link
              href="/dashboard/reparto"
              className="px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-medium text-sm transition-all flex items-center gap-2"
            >
              <Boxes className="w-4 h-4 text-indigo-200" />
              Ver Tablero de Reparto
            </Link>
          </div>
        </div>
      </div>

      {/* Tarjetas Métricas KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Pedidos
            </span>
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-slate-900">
              {stats.totalPedidos}
            </span>
            <span className="text-xs text-slate-500 font-medium">registrados</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 font-medium">
            {stats.pedidosSinAsignar} pendientes de asignación
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Carga Activa Total
            </span>
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-blue-700">
              {stats.totalMinutosActivos}
            </span>
            <span className="text-xs text-slate-500 font-medium">minutos</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 font-medium">
            ~{(stats.totalMinutosActivos / 60).toFixed(1)} horas de trabajo pendiente
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Equipo Operativo
            </span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-emerald-700">
              {stats.auxiliaresActivos}
            </span>
            <span className="text-xs text-slate-500 font-medium">auxiliares</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 font-medium">
            Capacidad: {stats.totalCapacidadDiaria} min diarios
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Pedidos Finalizados
            </span>
            <div className="p-2 rounded-lg bg-purple-50 text-purple-600 border border-purple-100">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-purple-700">
              {stats.pedidosFinalizados}
            </span>
            <span className="text-xs text-slate-500 font-medium">pedidos</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 font-medium">
            3 etapas consecutivas completadas
          </p>
        </div>
      </div>

      {/* Los Tres Pilares de la Solución */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs hover:border-indigo-200 transition-all space-y-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold">
            1
          </div>
          <h3 className="font-bold text-base text-slate-900">
            Score de Dificultad Multicriterio (5 Factores)
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Ponderación del 35% en volumen de ítems, 15% en VUCE, 15% en TLC,
            10% en aduana y 25% en merceología, clasificando cada carpeta de Muy
            Baja a Muy Alta.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs hover:border-blue-200 transition-all space-y-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center font-bold">
            2
          </div>
          <h3 className="font-bold text-base text-slate-900">
            SLA Individualizado por Subproceso
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Proyección específica por auxiliar en Grabación, Clasificación (+30
            min fijos si aplica VUCE) y Liquidación a partir de la matriz histórica.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs hover:border-emerald-200 transition-all space-y-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center font-bold">
            3
          </div>
          <h3 className="font-bold text-base text-slate-900">
            Balanceo Bidireccional y Afinidad
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Priorización EDD-LPT por urgencia ETA y selección por Score Marginal
            combinando preferencia del auxiliar, ocupación (336/480 min) y dificultad promedio.
          </p>
        </div>
      </div>

      {/* Pedidos Recientes */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Pedidos Recientes en Sistema
            </h2>
            <p className="text-xs text-slate-500">
              Últimos pedidos registrados y su estado actual en la cadena operativa.
            </p>
          </div>
          <Link
            href="/dashboard/reparto"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
          >
            Ver todos los pedidos <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 uppercase text-[10px] tracking-wider text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Sector / Mercancía</th>
                <th className="py-3 px-4">Dificultad</th>
                <th className="py-3 px-4">SLA Estimado</th>
                <th className="py-3 px-4">Auxiliar</th>
                <th className="py-3 px-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {recentPedidos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-6 text-slate-400">
                    Aún no hay pedidos registrados.
                  </td>
                </tr>
              ) : (
                recentPedidos.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {p.codigoCompleto}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {p.prefijoRel?.categoria_sector} • {p.prefijoRel?.tipoMercancia?.nombre}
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
                    <td className="py-3 px-4 font-mono font-semibold text-slate-800">
                      {p.esfuerzoMinutosEstimado} min
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {p.auxiliar?.nombre || (
                        <span className="text-amber-600 text-[11px] font-semibold italic">
                          Sin asignar
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          p.estado === "FINALIZADO"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : p.estado === "EN_PROCESO"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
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
