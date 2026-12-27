"use client";

import { ArrowRight, Check, Loader2, X } from "lucide-react";
import { useState } from "react";
import { formatMXN } from "@/lib/format";
import type { SolicitudPrecio } from "@/lib/panel";

const fecha = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

interface SolicitudesPrecioProps {
  solicitudes: SolicitudPrecio[];
  variasTiendas: boolean;
  /** Debe lanzar un error si no se pudo guardar. */
  onResolver: (solicitud: SolicitudPrecio, aprobar: boolean) => Promise<void>;
}

export function SolicitudesPrecio({ solicitudes, variasTiendas, onResolver }: SolicitudesPrecioProps) {
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; mensaje: string } | null>(null);

  const resolver = async (s: SolicitudPrecio, aprobar: boolean) => {
    if (enCurso) return;
    setEnCurso(s.id);
    setError(null);
    try {
      await onResolver(s, aprobar);
    } catch (e) {
      console.error(e);
      const detalle = e && typeof e === "object" && "message" in e ? String(e.message) : "";
      setError({ id: s.id, mensaje: `No se pudo guardar. ${detalle}`.trim() });
    } finally {
      setEnCurso(null);
    }
  };

  if (solicitudes.length === 0) return <p className="py-4 text-slate-500">No hay cambios de precio pendientes.</p>;

  return (
    <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {solicitudes.map((s) => (
        <li key={s.id} className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
          <div>
            <p className="text-lg font-semibold leading-snug">{s.productoNombre}</p>
            <p className="text-sm text-slate-500">
              {s.usuarioNombre}
              {variasTiendas && ` · ${s.tiendaNombre}`} · {fecha.format(new Date(s.creadoEn))}
            </p>
          </div>
          <p className="flex flex-wrap items-center gap-x-3 text-2xl font-bold tabular-nums">
            <span className="font-medium text-slate-500">
              <span className="sr-only">Precio actual </span>
              {formatMXN(s.precioActual)}
            </span>
            <ArrowRight className="size-5 text-slate-400" aria-hidden />
            <span>
              <span className="sr-only">Precio sugerido </span>
              {formatMXN(s.precioSugerido)}
            </span>
          </p>
          {s.motivo && <p className="text-slate-600 dark:text-slate-300">“{s.motivo}”</p>}
          {s.costoActual > 0 && s.precioSugerido <= s.costoActual && (
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">Ojo: el costo es {formatMXN(s.costoActual)}, no deja utilidad.</p>
          )}
          {error?.id === s.id && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
              {error.mensaje}
            </p>
          )}
          <div className="mt-auto flex flex-wrap gap-2">
            <button
              type="button"
              disabled={enCurso !== null}
              onClick={() => resolver(s, true)}
              className="touch-target pressable flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-emerald-600 px-4 font-semibold text-white disabled:opacity-40"
            >
              {enCurso === s.id ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Check className="size-5" aria-hidden />}
              Aprobar y fijar precio
            </button>
            <button
              type="button"
              disabled={enCurso !== null}
              onClick={() => resolver(s, false)}
              className="touch-target pressable flex items-center justify-center gap-2 rounded-2xl bg-slate-200 px-4 font-medium disabled:opacity-40 dark:bg-slate-700"
            >
              <X className="size-5" aria-hidden />
              Descartar
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
