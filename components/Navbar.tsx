"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  PlusCircle,
  BarChart3,
  ListTodo,
  Settings,
  ShieldCheck,
} from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();

  const navItems = [
    {
      label: "Dashboard",
      href: "/",
      icon: BarChart3,
    },
    {
      label: "Nuevo Pedido",
      href: "/pedidos/nuevo",
      icon: PlusCircle,
      badge: "SLA & Score",
    },
    {
      label: "Reparto de Carga",
      href: "/dashboard/reparto",
      icon: Boxes,
    },
    {
      label: "Mi Cola de Trabajo",
      href: "/mi-cola",
      icon: ListTodo,
    },
    {
      label: "Parametrización",
      href: "/admin/parametrizacion",
      icon: Settings,
    },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/90 backdrop-blur-xl shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Marca */}
          <Link
            href="/"
            className="flex items-center gap-3 group transition-transform duration-200 hover:scale-[1.01]"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-blue-600 to-cyan-500 p-[2px] shadow-sm">
              <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-indigo-600 group-hover:rotate-6 transition-transform" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg text-slate-900">
                  SGI Importaciones
                </span>
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  v2.0
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium hidden sm:block">
                Caracterización, Dificultad y Reparto Inteligente
              </p>
            </div>
          </Link>

          {/* Menú de Navegación */}
          <nav className="flex items-center gap-1 sm:gap-2">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "text-indigo-600" : "text-slate-500"}`} />
                  <span className="hidden md:inline">{item.label}</span>
                  {item.badge && (
                    <span className="hidden xl:inline-block text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                      {item.badge}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-indigo-600 rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
