"use client";

import { Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { formatMXN } from "@/lib/format";

export interface DatosAlta {
  codigo: string;
  nombre: string;
  precio: number;
}

interface ModalAltaRapidaProps {
  /** Lo que ya se sabe: el código escaneado o lo escrito en el buscador. */
  inicial: { codigo?: string; nombre?: string };
  onCerrar: () => void;
  /** Debe lanzar un error si no se pudo guardar. */
  onGuardar: (datos: DatosAlta) => Promise<void>;
}

/** "18.50" o "18,50" → 18.5. null si no es un precio (p. ej. un código leído en este campo). */
function precioDeTexto(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (!/^(\d{1,5}(\.\d{0,2})?|\.\d{1,2})$/.test(limpio)) return null;
  const precio = Number(limpio);
  return precio > 0 ? precio : null;
}

const campo =
  "touch-target w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-lg outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-800";

export function ModalAltaRapida({ inicial, onCerrar, onGuardar }: ModalAltaRapidaProps) {
  const [codigo, setCodigo] = useState(inicial.codigo ?? "");
  const [nombre, setNombre] = useState(inicial.nombre ?? "");
  const [precioTexto, setPrecioTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const precio = precioDeTexto(precioTexto);
  const valido = nombre.trim().length >= 2 && precio !== null;

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !guardando) onCerrar();
    };
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [guardando, onCerrar]);

  const guardar = async () => {
    if (precio === null || !valido || guardando) return;
    setGuardando(true);
    setError(null);
    try {
      await onGuardar({ codigo: codigo.trim(), nombre: nombre.trim(), precio });
    } catch (e) {
      console.error(e);
      const detalle = e && typeof e === "object" && "message" in e ? String(e.message) : "";
      setError(/fetch|network|load failed/i.test(detalle) || !detalle ? "No se pudo guardar. Revisa la conexión e intenta de nuevo." : detalle);
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-3 md:p-6" onClick={() => !guardando && onCerrar()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-alta"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 shadow-2xl md:p-6 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="titulo-alta" className="text-xl font-semibold">
            Dar de alta producto
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            disabled={guardando}
            onClick={onCerrar}
            className="touch-target pressable grid shrink-0 place-items-center rounded-2xl bg-slate-100 dark:bg-slate-800"
          >
            <X className="size-6" aria-hidden />
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-slate-600 dark:text-slate-300">
            Código de barras <span className="font-normal text-slate-400">(vacío si no tiene)</span>
          </span>
          <input
            type="text"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            maxLength={30}
            autoComplete="off"
            disabled={guardando}
            className={`${campo} tabular-nums`}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-slate-600 dark:text-slate-300">Nombre</span>
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={80}
            autoFocus={!inicial.nombre}
            autoComplete="off"
            autoCapitalize="words"
            placeholder="Ej. Galletas Emperador 91g"
            disabled={guardando}
            className={campo}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-slate-600 dark:text-slate-300">Precio de venta</span>
          <span className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-400" aria-hidden>
              $
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={precioTexto}
              onChange={(e) => setPrecioTexto(e.target.value)}
              autoFocus={!!inicial.nombre}
              autoComplete="off"
              placeholder="0.00"
              aria-invalid={precioTexto.trim() !== "" && precio === null}
              disabled={guardando}
              className={`${campo} pl-8 font-semibold tabular-nums`}
            />
          </span>
          {precioTexto.trim() !== "" && precio === null && (
            <span className="text-sm text-amber-700 dark:text-amber-400">Escribe solo el precio, por ejemplo 18.50</span>
          )}
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!valido || guardando}
          className="pressable flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-4 text-lg font-semibold text-white disabled:opacity-40"
        >
          {guardando && <Loader2 className="size-6 animate-spin" aria-hidden />}
          {guardando ? "Guardando…" : precio !== null ? `Guardar y agregar · ${formatMXN(precio)}` : "Guardar y agregar"}
        </button>
      </form>
    </div>
  );
}
