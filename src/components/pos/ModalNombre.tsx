"use client";

import { Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session/SessionProvider";
import { solicitarNombre } from "@/lib/datos";
import { esAdmin } from "@/lib/roles";
import type { Producto } from "@/types/pos";

const MOTIVOS = ["Error de dedo", "Faltaba presentación", "Es a granel"];

const campo =
  "touch-target w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-lg outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-800";

interface ModalNombreProps {
  producto: Producto;
  onCerrar: () => void;
  /** aprobado: el nombre del catálogo ya cambió (ADMIN); si no, quedó pendiente de Dirección. */
  onListo: (resultado: { mensaje: string; nombre: string; aprobado: boolean }) => void;
}

/** OPERACION sugiere un nombre para que Dirección lo apruebe; ADMIN lo cambia en el momento. */
export function ModalNombre({ producto, onCerrar, onListo }: ModalNombreProps) {
  const { usuario } = useSession();
  const admin = !!usuario && esAdmin(usuario.rol);
  const [texto, setTexto] = useState(producto.nombre);
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nombre = texto.trim().replace(/\s+/g, " ");
  const valido = nombre.length >= 2 && nombre !== producto.nombre;

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && !guardando && onCerrar();
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [guardando, onCerrar]);

  const guardar = async () => {
    if (!usuario || !valido || guardando) return;
    setGuardando(true);
    setError(null);
    try {
      const r = await solicitarNombre(usuario, producto.id, nombre, motivo);
      const aprobado = r.estado === "aprobada";
      onListo({
        aprobado,
        nombre: r.nombre,
        mensaje: aprobado ? `Nombre actualizado: ${r.nombre}` : "Nombre sugerido enviado a Dirección",
      });
    } catch (e) {
      console.error(e);
      const detalle = e && typeof e === "object" && "message" in e ? String(e.message) : "";
      setError(`No se pudo guardar. ${detalle}`.trim());
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[55] grid place-items-center bg-slate-950/60 p-3 md:p-6" onClick={() => !guardando && onCerrar()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-nombre"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 shadow-2xl md:p-6 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="titulo-nombre" className="text-xl font-semibold">
              {admin ? "Editar nombre" : "Sugerir cambio de nombre"}
            </h2>
            <p className="break-words text-slate-500">
              Nombre actual: <span className="font-semibold text-slate-700 dark:text-slate-200">{producto.nombre}</span>
            </p>
          </div>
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
          <span className="font-medium text-slate-600 dark:text-slate-300">{admin ? "Nuevo nombre" : "Nuevo nombre sugerido"}</span>
          <input
            type="text"
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setError(null);
            }}
            autoFocus
            autoComplete="off"
            maxLength={80}
            disabled={guardando}
            className={`${campo} font-semibold`}
          />
        </label>

        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Motivo <span className="font-normal text-slate-400">(opcional)</span>
            </span>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={120}
              autoComplete="off"
              disabled={guardando}
              className={campo}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {MOTIVOS.map((m) => (
              <button
                key={m}
                type="button"
                disabled={guardando}
                onClick={() => setMotivo(m)}
                className="pressable min-h-11 rounded-xl bg-slate-100 px-3 text-sm font-medium dark:bg-slate-800"
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {!admin && <p className="text-sm text-slate-500">El nombre no cambia hasta que Dirección lo apruebe.</p>}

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
          {guardando ? "Guardando…" : admin ? "Guardar nombre" : "Enviar a Dirección"}
        </button>
      </form>
    </div>
  );
}
