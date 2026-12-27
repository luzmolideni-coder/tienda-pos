"use client";

import { Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session/SessionProvider";
import { solicitarPrecio } from "@/lib/datos";
import { formatMXN, precioDeTexto } from "@/lib/format";
import { esAdmin } from "@/lib/roles";
import type { Producto } from "@/types/pos";

const MOTIVOS = ["Subió proveedor", "Etiqueta diferente"];

const campo =
  "touch-target w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-lg outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-800";

interface ModalPrecioProps {
  producto: Producto;
  onCerrar: () => void;
  /** En Vender: el precio reportado se cobra desde ya en el ticket abierto. */
  enTicket?: boolean;
  /** aprobado: el precio del catálogo ya cambió (ADMIN); si no, quedó pendiente de Dirección. */
  onListo: (resultado: { mensaje: string; precio: number; aprobado: boolean }) => void;
}

/** OPERACION reporta un precio para que Dirección lo apruebe; ADMIN lo cambia en el momento. */
export function ModalPrecio({ producto, enTicket = false, onCerrar, onListo }: ModalPrecioProps) {
  const { usuario } = useSession();
  const admin = !!usuario && esAdmin(usuario.rol);
  const [texto, setTexto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const precio = precioDeTexto(texto);
  const igual = precio === producto.precio_venta;
  const aviso = texto.trim() === "" ? null : precio === null ? "Escribe solo el precio, por ejemplo 18.50" : igual ? "Ese ya es el precio actual" : null;

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && !guardando && onCerrar();
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [guardando, onCerrar]);

  const guardar = async () => {
    if (!usuario || precio === null || igual || guardando) return;
    setGuardando(true);
    setError(null);
    try {
      const estado = await solicitarPrecio(usuario, producto.id, precio, motivo);
      const aprobado = estado === "aprobada";
      onListo({
        aprobado,
        precio,
        mensaje: aprobado
          ? `${producto.nombre}: precio actualizado a ${formatMXN(precio)}`
          : enTicket
            ? `Esta venta se cobra a ${formatMXN(precio)}. Cambio enviado a Dirección`
            : "Cambio enviado a Dirección para actualizar el precio fijo",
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
        aria-labelledby="titulo-precio"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 shadow-2xl md:p-6 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="titulo-precio" className="text-xl font-semibold">
              {admin ? "Editar precio" : "Reportar cambio de precio"}
            </h2>
            <p className="text-slate-600 dark:text-slate-300">{producto.nombre}</p>
            <p className="text-slate-500">
              Precio actual: <span className="font-semibold tabular-nums">{formatMXN(producto.precio_venta)}</span>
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
          <span className="font-medium text-slate-600 dark:text-slate-300">{admin ? "Nuevo precio" : "Nuevo precio sugerido"}</span>
          <span className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-400" aria-hidden>
              $
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              autoFocus
              autoComplete="off"
              placeholder="0.00"
              disabled={guardando}
              className={`${campo} pl-8 font-semibold tabular-nums`}
            />
          </span>
          {aviso && <span className="text-sm text-amber-700 dark:text-amber-400">{aviso}</span>}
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

        {enTicket && !admin && (
          <p className="text-sm text-slate-500">Se cobra solo en este ticket. El precio de la tienda no cambia hasta que Dirección lo apruebe.</p>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={precio === null || igual || guardando}
          className="pressable flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-4 text-lg font-semibold text-white disabled:opacity-40"
        >
          {guardando && <Loader2 className="size-6 animate-spin" aria-hidden />}
          {guardando ? "Guardando…" : admin ? "Guardar precio" : enTicket ? "Usar en este ticket" : "Enviar a Dirección"}
        </button>
      </form>
    </div>
  );
}
