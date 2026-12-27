"use client";

import { ArrowDownUp, Calculator, Clock, ScanBarcode, Search, X } from "lucide-react";
import type { Turno } from "@/types/pos";

const hora = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit" });

interface EncabezadoProps {
  turno: Turno | null;
  busqueda: string;
  onBusqueda: (texto: string) => void;
  /** Enter en el buscador: útil con lector de código de barras tipo pistola. */
  onEnterBusqueda: () => void;
  onEscanear: () => void;
  onMovimiento: () => void;
  onCorte: () => void;
}

const botonBarra =
  "touch-target pressable flex items-center gap-2 rounded-2xl bg-slate-100 px-4 font-medium text-slate-700 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200";

export function Encabezado({
  turno,
  busqueda,
  onBusqueda,
  onEnterBusqueda,
  onEscanear,
  onMovimiento,
  onCorte,
}: EncabezadoProps) {
  return (
    // Celular: Caja, Corte y hora arriba; el buscador a lo ancho en una segunda fila.
    <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-3 md:flex-nowrap md:gap-4 md:px-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="order-last flex w-full items-center gap-2 md:order-none md:w-auto md:min-w-56 md:max-w-2xl md:flex-1">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Buscar producto por nombre o código</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => onBusqueda(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onEnterBusqueda();
              if (e.key === "Escape") onBusqueda("");
            }}
            placeholder="Buscar por nombre o código"
            autoComplete="off"
            className="touch-target w-full rounded-2xl border border-slate-200 bg-slate-50 pl-12 pr-14 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-800 [&::-webkit-search-cancel-button]:hidden"
          />
          {busqueda && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => onBusqueda("")}
              className="pressable absolute right-1 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-xl text-slate-500"
            >
              <X className="size-5" aria-hidden />
            </button>
          )}
        </label>
        <button
          type="button"
          onClick={onEscanear}
          aria-label="Escanear código de barras con la cámara"
          className="touch-target pressable grid shrink-0 place-items-center rounded-2xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
        >
          <ScanBarcode className="size-6" aria-hidden />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={onMovimiento} disabled={!turno} className={botonBarra}>
          <ArrowDownUp className="size-5" aria-hidden />
          Caja
        </button>
        <button type="button" onClick={onCorte} disabled={!turno} className={botonBarra}>
          <Calculator className="size-5" aria-hidden />
          Corte
        </button>
      </div>

      <div className="ml-auto flex items-center gap-3">
        {turno && (
          <span
            title="Hora de apertura del turno"
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          >
            <Clock className="size-4" aria-hidden />
            <span className="sr-only">Turno abierto desde</span>
            {hora.format(new Date(turno.fecha_apertura))}
          </span>
        )}
      </div>
    </header>
  );
}
