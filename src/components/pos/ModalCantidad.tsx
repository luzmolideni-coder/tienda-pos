"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { esGranel, formatCantidad, redondearCantidad } from "@/lib/cantidades";
import { formatMXN, precioDeTexto, redondear } from "@/lib/format";
import type { Producto } from "@/types/pos";

type Modo = "peso" | "monto";
type Unidad = "pz" | "kg" | "g";

const UNIDADES: { valor: Unidad; etiqueta: string }[] = [
  { valor: "g", etiqueta: "Gramos" },
  { valor: "kg", etiqueta: "Kilos" },
  { valor: "pz", etiqueta: "Piezas" },
];
const PESOS = [100, 250, 500, 1000];
const MONTOS = [10, 20, 50, 100];
const CANTIDAD_MAXIMA = 999;

/** null si no es una cantidad válida. Gramos y piezas van enteros; kilos, hasta 3 decimales. */
function cantidadDeTexto(texto: string, unidad: Unidad): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (!(unidad === "kg" ? /^(\d{1,3}(\.\d{0,3})?|\.\d{1,3})$/ : /^\d{1,6}$/).test(limpio)) return null;
  const n = unidad === "g" ? Number(limpio) / 1000 : Number(limpio);
  return n > 0 && n <= CANTIDAD_MAXIMA ? n : null;
}

interface ModalCantidadProps {
  producto: Producto;
  /** Lo que ya está en el ticket, si está. */
  actual?: { cantidad: number; importe?: number };
  onCerrar: () => void;
  /** importe: solo al vender por monto; es exactamente lo que se cobra por el renglón. */
  onConfirmar: (cantidad: number, importe?: number) => void;
}

export function ModalCantidad({ producto, actual, onCerrar, onConfirmar }: ModalCantidadProps) {
  const enPiezas = actual ? Number.isInteger(actual.cantidad) && !esGranel(producto) : !esGranel(producto);
  const [modo, setModo] = useState<Modo>(actual?.importe !== undefined ? "monto" : "peso");
  const [unidad, setUnidad] = useState<Unidad>(enPiezas ? "pz" : actual && actual.cantidad >= 1 ? "kg" : "g");
  const [texto, setTexto] = useState(() => {
    if (!actual) return "";
    if (actual.importe !== undefined) return String(actual.importe);
    return String(!enPiezas && actual.cantidad < 1 ? Math.round(actual.cantidad * 1000) : actual.cantidad);
  });

  const precio = producto.precio_venta;
  const monto = modo === "monto" ? precioDeTexto(texto) : null;
  const calculada = modo === "peso" ? cantidadDeTexto(texto, unidad) : monto === null ? null : redondearCantidad(monto / precio);
  const cantidad = calculada !== null && calculada > 0 && calculada <= CANTIDAD_MAXIMA ? calculada : null;
  const importe = cantidad === null ? null : (monto ?? redondear(cantidad * precio));
  const valido = cantidad !== null && importe !== null && importe > 0;

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [onCerrar]);

  const cambiarModo = (nuevo: Modo) => {
    if (nuevo === modo) return;
    setModo(nuevo);
    setTexto("");
  };

  /** Conserva la cantidad escrita: 0.25 kg ↔ 250 g. */
  const cambiarUnidad = (nueva: Unidad) => {
    if (nueva === unidad) return;
    const previa = cantidadDeTexto(texto, unidad);
    setUnidad(nueva);
    if (previa === null) return setTexto("");
    const valor = nueva === "g" ? Math.round(previa * 1000) : previa;
    setTexto(nueva === "pz" && !Number.isInteger(valor) ? "" : String(valor));
  };

  const elegirPeso = (gramos: number) => {
    const u = gramos >= 1000 ? "kg" : "g";
    setUnidad(u);
    setTexto(String(u === "kg" ? gramos / 1000 : gramos));
  };

  const pestana = (activa: boolean) =>
    `pressable min-h-12 flex-1 rounded-xl px-2 font-semibold ${activa ? "bg-white shadow-sm dark:bg-slate-700" : "text-slate-500"}`;
  const rapido =
    "pressable min-h-12 rounded-2xl bg-emerald-100 px-2 text-lg font-semibold text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100";

  return (
    <div className="fixed inset-0 z-[55] grid place-items-center bg-slate-950/60 p-3 md:p-6" onClick={onCerrar}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-cantidad"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) onConfirmar(cantidad, monto ?? undefined);
        }}
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 shadow-2xl md:p-6 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="titulo-cantidad" className="text-xl font-semibold leading-snug">
              {producto.nombre}
            </h2>
            <p className="tabular-nums text-slate-500">
              {formatMXN(precio)} {modo === "peso" && unidad === "pz" ? "por pieza" : "por kilo"}
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onCerrar}
            className="touch-target pressable grid shrink-0 place-items-center rounded-2xl bg-slate-100 dark:bg-slate-800"
          >
            <X className="size-6" aria-hidden />
          </button>
        </div>

        <div className="flex gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Cómo se vende">
          <button type="button" aria-pressed={modo === "peso"} onClick={() => cambiarModo("peso")} className={pestana(modo === "peso")}>
            Por peso o piezas
          </button>
          <button type="button" aria-pressed={modo === "monto"} onClick={() => cambiarModo("monto")} className={pestana(modo === "monto")}>
            Por monto ($)
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {modo === "peso"
            ? PESOS.map((g) => (
                <button key={g} type="button" onClick={() => elegirPeso(g)} className={rapido}>
                  {g >= 1000 ? `${g / 1000} kg` : `${g} g`}
                </button>
              ))
            : MONTOS.map((m) => (
                <button key={m} type="button" onClick={() => setTexto(String(m))} className={rapido}>
                  ${m}
                </button>
              ))}
        </div>

        <label className="relative">
          <span className="sr-only">{modo === "monto" ? "Monto en pesos" : `Cantidad en ${UNIDADES.find((u) => u.valor === unidad)!.etiqueta.toLowerCase()}`}</span>
          {modo === "monto" && (
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-3xl text-slate-400" aria-hidden>
              $
            </span>
          )}
          <input
            key={modo}
            type="text"
            inputMode={modo === "monto" || unidad === "kg" ? "decimal" : "numeric"}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onFocus={(e) => e.target.select()}
            autoFocus
            autoComplete="off"
            placeholder="0"
            className={`h-16 w-full rounded-2xl border border-slate-200 bg-slate-50 pr-16 text-3xl font-bold tabular-nums outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-800 ${
              modo === "monto" ? "pl-10" : "pl-4"
            }`}
          />
          {modo === "peso" && (
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xl text-slate-400" aria-hidden>
              {unidad}
            </span>
          )}
        </label>

        {modo === "peso" && (
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Unidad">
            {UNIDADES.map(({ valor, etiqueta }) => (
              <button
                key={valor}
                type="button"
                aria-pressed={unidad === valor}
                onClick={() => cambiarUnidad(valor)}
                className={`pressable min-h-11 rounded-xl font-medium ring-2 ${
                  unidad === valor
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-600 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-slate-50 text-slate-600 ring-transparent dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>
        )}

        <p className="min-h-7 text-center text-lg" aria-live="polite">
          {valido ? (
            <>
              <span className="font-semibold tabular-nums">
                {modo === "peso" && unidad === "pz" ? `${cantidad} pza${cantidad === 1 ? "" : "s"}` : Number.isInteger(cantidad) ? `${cantidad} kg` : formatCantidad(cantidad)}
              </span>
              <span className="text-slate-400"> = </span>
              <span className="font-bold tabular-nums">{formatMXN(importe)}</span>
            </>
          ) : (
            texto.trim() !== "" && <span className="text-base text-amber-700 dark:text-amber-400">Revisa la cantidad</span>
          )}
        </p>

        <button
          type="submit"
          disabled={!valido}
          className="pressable min-h-14 rounded-2xl bg-emerald-600 px-4 text-lg font-semibold text-white disabled:opacity-40"
        >
          {actual ? "Actualizar ticket" : "Agregar al ticket"}
        </button>
      </form>
    </div>
  );
}
