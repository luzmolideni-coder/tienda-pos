"use client";

import { Check, Loader2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { SolicitudPendiente } from "@/lib/panel";

const fecha = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

interface SolicitudesPendientesProps<T extends SolicitudPendiente> {
  solicitudes: T[];
  variasTiendas: boolean;
  /** Texto cuando no hay nada por revisar. */
  vacio: string;
  textoAprobar: string;
  titulo?: (solicitud: T) => string;
  /** El cambio que se pide: actual → sugerido. */
  cambio: (solicitud: T) => ReactNode;
  /** Advertencia bajo el motivo. */
  nota?: (solicitud: T) => ReactNode;
  /** Debe lanzar un error si no se pudo guardar. */
  onResolver: (solicitud: T, aprobar: boolean) => Promise<void>;
}

/** Tarjetas de lo que reportó el personal, con aprobar o descartar. */
export function SolicitudesPendientes<T extends SolicitudPendiente>({
  solicitudes,
  variasTiendas,
  vacio,
  textoAprobar,
  titulo,
  cambio,
  nota,
  onResolver,
}: SolicitudesPendientesProps<T>) {
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; mensaje: string } | null>(null);

  const resolver = async (s: T, aprobar: boolean) => {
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

  if (solicitudes.length === 0) return <p className="py-4 text-slate-500">{vacio}</p>;

  return (
    <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {solicitudes.map((s) => (
        <li key={s.id} className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
          <div>
            {titulo && <p className="text-lg font-semibold leading-snug">{titulo(s)}</p>}
            <p className="text-sm text-slate-500">
              {s.usuarioNombre}
              {variasTiendas && ` · ${s.tiendaNombre}`} · {fecha.format(new Date(s.creadoEn))}
            </p>
          </div>
          {cambio(s)}
          {s.motivo && <p className="text-slate-600 dark:text-slate-300">“{s.motivo}”</p>}
          {nota?.(s)}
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
              className="touch-target pressable flex flex-auto items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-emerald-600 px-4 font-semibold text-white disabled:opacity-40"
            >
              {enCurso === s.id ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Check className="size-5" aria-hidden />}
              {textoAprobar}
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
