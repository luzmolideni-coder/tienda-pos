"use client";

import { ChevronRight, History, Loader2, Receipt, RefreshCw, Tag, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { SelectorMetodo } from "@/components/pos/SelectorMetodo";
import { useSession } from "@/components/session/SessionProvider";
import { cambiarMetodoPago, cargarVentasTurno, type CambioMetodo, type VentaTurno } from "@/lib/datos";
import { describirPartida, formatCantidad } from "@/lib/cantidades";
import { formatMXN, hora } from "@/lib/format";
import { etiquetaMetodo, METODOS } from "@/lib/metodos";
import type { MetodoPago, Turno } from "@/types/pos";

function mensajeDe(e: unknown): string {
  return e && typeof e === "object" && "message" in e ? String(e.message) : "";
}

const COLOR_METODO: Record<string, string> = {
  efectivo: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  tarjeta: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  transferencia: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
};

const folio = (v: VentaTurno) => `#${v.id.slice(0, 6).toUpperCase()}`;
const resumen = (v: VentaTurno) => v.productos.map((p) => describirPartida(p.cantidad, p.nombre)).join(", ") || "Sin detalle";
const textoCambio = (c: CambioMetodo) => `Cambiado de ${etiquetaMetodo(c.de)} a ${etiquetaMetodo(c.a)} · ${hora.format(new Date(c.hora))}`;

function PastillaMetodo({ metodo }: { metodo: string }) {
  const Icono = METODOS.find((m) => m.valor === metodo)?.Icono;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ${COLOR_METODO[metodo] ?? "bg-slate-100 text-slate-700"}`}>
      {Icono && <Icono className="size-4" aria-hidden />}
      {etiquetaMetodo(metodo)}
    </span>
  );
}

interface VentasTurnoProps {
  turno: Turno;
  /** Después de cambiar un método, para recalcular las cifras del corte. */
  onCambio: () => void;
}

/**
 * Ventas del turno una por una. No muestra sumas por método: OPERACION hace corte ciego y las
 * sumas dirían cuánto efectivo se espera (ADMIN las ve arriba, en CorteCaja).
 */
export function VentasTurno({ turno, onCambio }: VentasTurnoProps) {
  const { usuario } = useSession();
  const [ventas, setVentas] = useState<VentaTurno[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [abierta, setAbierta] = useState<VentaTurno | null>(null);

  const cargar = useCallback(async () => {
    if (!usuario) return;
    setCargando(true);
    setError(null);
    try {
      setVentas(await cargarVentasTurno(usuario, turno.id));
    } catch (e) {
      console.error(e);
      setError(`No se pudieron cargar las ventas. ${mensajeDe(e)}`.trim());
    } finally {
      setCargando(false);
    }
  }, [usuario, turno.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <section className="rounded-3xl bg-white p-4 shadow-sm md:p-6 dark:bg-slate-900">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">
          Ventas del turno{ventas && <span className="ml-2 text-slate-500">({ventas.length})</span>}
        </h3>
        <button
          type="button"
          onClick={cargar}
          disabled={cargando}
          className="pressable flex min-h-11 items-center gap-1 rounded-xl px-3 text-sm text-slate-500"
        >
          <RefreshCw className={`size-4 ${cargando ? "animate-spin" : ""}`} aria-hidden />
          Actualizar
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {!ventas && cargando && (
        <div className="grid place-items-center py-16">
          <Loader2 className="size-8 animate-spin text-emerald-600" aria-label="Cargando ventas" />
        </div>
      )}

      {ventas?.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-16 text-slate-400">
          <Receipt className="size-12" aria-hidden />
          <p>Todavía no hay ventas en este turno.</p>
        </div>
      )}

      {ventas && ventas.length > 0 && (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {ventas.map((v) => (
            <li key={v.id}>
              <button type="button" onClick={() => setAbierta(v)} className="pressable flex w-full items-center gap-3 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2 text-sm text-slate-500">
                    <span className="tabular-nums">{hora.format(new Date(v.hora))}</span>
                    <span className="font-mono">{folio(v)}</span>
                  </span>
                  <span className="line-clamp-2 leading-snug">{resumen(v)}</span>
                  {v.cambios.length > 0 && (
                    <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                      <History className="size-3.5 shrink-0" aria-hidden />
                      {textoCambio(v.cambios[v.cambios.length - 1])}
                    </span>
                  )}
                  {v.productos.some((p) => p.ajuste) && (
                    <span className="mr-1.5 mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                      <Tag className="size-3.5 shrink-0" aria-hidden />
                      Precio ajustado
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="text-lg font-bold tabular-nums">{formatMXN(v.total)}</span>
                  <PastillaMetodo metodo={v.metodo} />
                </span>
                <ChevronRight className="size-5 shrink-0 text-slate-400" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {abierta && (
        <ModalVenta
          venta={abierta}
          onCerrar={() => setAbierta(null)}
          onGuardar={async (metodo) => {
            if (!usuario) return;
            await cambiarMetodoPago(usuario, abierta.id, metodo);
            setAbierta(null);
            onCambio();
            await cargar();
          }}
        />
      )}
    </section>
  );
}

interface ModalVentaProps {
  venta: VentaTurno;
  onCerrar: () => void;
  /** Debe lanzar un error si no se pudo cambiar. */
  onGuardar: (metodo: MetodoPago) => Promise<void>;
}

function ModalVenta({ venta, onCerrar, onGuardar }: ModalVentaProps) {
  const [cambiando, setCambiando] = useState(false);
  const [metodo, setMetodo] = useState(venta.metodo);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && !guardando && onCerrar();
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [guardando, onCerrar]);

  const guardar = async () => {
    if (guardando || metodo === venta.metodo) return;
    setGuardando(true);
    setError(null);
    try {
      await onGuardar(metodo);
    } catch (e) {
      console.error(e);
      setError(`No se pudo cambiar. ${mensajeDe(e)}`.trim());
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[55] grid place-items-center bg-slate-950/60 p-3 md:p-6" onClick={() => !guardando && onCerrar()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-venta"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 shadow-2xl md:p-6 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="titulo-venta" className="text-slate-500">
              Venta <span className="font-mono">{folio(venta)}</span> · {hora.format(new Date(venta.hora))}
            </h2>
            <p className="text-4xl font-bold tabular-nums">{formatMXN(venta.total)}</p>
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

        <ul className="rounded-2xl bg-slate-50 px-4 py-2 dark:bg-slate-800">
          {venta.productos.map((p, i) => (
            <li key={i} className="flex gap-3 py-1">
              <span className="min-w-8 shrink-0 text-right font-semibold tabular-nums">{formatCantidad(p.cantidad)}</span>
              <span className="min-w-0 flex-1">
                {p.nombre}
                {p.ajuste && (
                  <span className="block text-sm text-amber-800 dark:text-amber-300">
                    Precio ajustado, en catálogo {formatMXN(Number(p.ajuste.precio_catalogo))}
                    {p.ajuste.usuario && ` · ${p.ajuste.usuario}`}
                    {!p.ajuste.reportado && " · sin reporte a Dirección"}
                  </span>
                )}
              </span>
              {p.precio !== undefined && <span className="shrink-0 tabular-nums text-slate-500">{formatMXN(p.precio)}{!Number.isInteger(p.cantidad) && " /kg"}</span>}
            </li>
          ))}
        </ul>

        <p className="flex items-center gap-2">
          Pagada con <PastillaMetodo metodo={venta.metodo} />
        </p>

        {venta.cambios.length > 0 && (
          <ul className="space-y-1 text-sm text-slate-500">
            {venta.cambios.map((c, i) => (
              <li key={i}>
                {textoCambio(c)}
                {c.usuario && ` · ${c.usuario}`}
              </li>
            ))}
          </ul>
        )}

        {cambiando && <SelectorMetodo metodo={metodo} onCambiar={setMetodo} deshabilitado={guardando} />}

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        )}

        {cambiando ? (
          <button
            type="button"
            disabled={guardando || metodo === venta.metodo}
            onClick={guardar}
            className="pressable flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-4 text-lg font-semibold text-white disabled:opacity-40"
          >
            {guardando && <Loader2 className="size-6 animate-spin" aria-hidden />}
            {guardando ? "Guardando…" : metodo === venta.metodo ? "Elige el método correcto" : `Confirmar: ${etiquetaMetodo(venta.metodo)} → ${etiquetaMetodo(metodo)}`}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCambiando(true)}
            className="pressable min-h-14 rounded-2xl bg-slate-900 px-4 text-lg font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
          >
            Cambiar método de pago
          </button>
        )}
      </div>
    </div>
  );
}
