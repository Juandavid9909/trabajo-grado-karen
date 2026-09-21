"use client";

import { useState } from "react";
import PrefijosView from "./PrefijosView";
import TiposMercanciaView from "./TiposMercanciaView";
import { Settings2, Boxes, PackageOpen } from "lucide-react";

export default function ParametrizacionLayoutPage() {
  const [activeTab, setActiveTab] = useState<"prefijos" | "tipos">("prefijos");

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <Settings2 className="w-8 h-8 text-indigo-600" />
            Parametrización Global
          </h1>
          <p className="text-slate-500 mt-2 font-medium">
            Administra las reglas de negocio, características de prefijos y complejidad de mercancías.
          </p>
        </div>
      </div>

      <div className="flex p-1 space-x-2 bg-slate-100 rounded-xl w-fit">
        <button
          onClick={() => setActiveTab("prefijos")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
            activeTab === "prefijos"
              ? "bg-white text-indigo-700 shadow-sm"
              : "text-slate-600 hover:bg-slate-200/50 hover:text-slate-900"
          }`}
        >
          <Boxes className="w-4 h-4" />
          Prefijos y Rutas
        </button>
        <button
          onClick={() => setActiveTab("tipos")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
            activeTab === "tipos"
              ? "bg-white text-indigo-700 shadow-sm"
              : "text-slate-600 hover:bg-slate-200/50 hover:text-slate-900"
          }`}
        >
          <PackageOpen className="w-4 h-4" />
          Tipos de Mercancía
        </button>
      </div>

      <div className="mt-4">
        {activeTab === "prefijos" && <PrefijosView />}
        {activeTab === "tipos" && <TiposMercanciaView />}
      </div>
    </div>
  );
}
