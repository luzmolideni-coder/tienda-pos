"use client";

import { Minus, Plus, ShoppingBasket, Trash2 } from "lucide-react";
import { formatCantidad, importeDe } from "@/lib/cantidades";
import { formatMXN } from "@/lib/format";
import type { ItemCarrito, Producto } from "@/types/pos";

interface CarritoProps {
  items: ItemCarrito[];
  total: number;
  piezas: number;
  onCambiarCantidad: (productoId: Producto["id"], delta: number) => void;
  /** Tocar el número: escribir piezas, peso o monto. */
  onEditarCantidad: (item: ItemCarrito) => void;
  onVaciar: () => void;
  /** Recibe el producto con su precio de catálogo, aunque en el ticket se cobre otro. */
  onReportarPrecio: (producto: Producto) => void;
  onCobrar: () => void;
  /** Clases del contenedor: por omisión, el panel lateral (solo desde lg; abajo de eso va en DrawerCarrito). */
  className?: string;
}

const PANEL_LATERAL =
  "hidden w-[26rem] shrink-0 flex-col border-l border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900";

const botonCantidad =
  "pressable grid size-12 place-items-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200";

export function Carrito({ items, total, piezas, onCambiarCantidad, onEditarCantidad, onVaciar, onReportarPrecio, onCobrar, className = PANEL_LATERAL }: CarritoProps) {
  return (
    <aside className={className}>
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 md:px-6 dark:border-slate-800">
        <h2 className="text-lg font-semibold">
          Venta actual{piezas > 0 && <span className="ml-2 text-slate-500">({piezas})</span>}
        </h2>
        <button
          type="button"
          onClick={onVaciar}
          disabled={items.length === 0}
          className="touch-target pressable flex items-center gap-2 rounded-xl px-3 text-red-600 disabled:invisible"
        >
          <Trash2 className="size-5" aria-hidden />
          Vaciar
        </button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-slate-400">
          <ShoppingBasket className="size-12" aria-hidden />
          <p>Toca un producto para agregarlo</p>
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto overscroll-contain dark:divide-slate-800">
          {items.map((item) => {
            const { producto, cantidad, precioCatalogo } = item;
            return (
            <li key={producto.id} className="flex flex-wrap items-center gap-2 px-4 py-3 md:gap-3 md:px-6">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-medium leading-snug">{producto.nombre}</p>
                <button
                  type="button"
                  aria-label={`Cambiar precio de ${producto.nombre}`}
                  onClick={() => onReportarPrecio({ ...producto, precio_venta: precioCatalogo ?? producto.precio_venta })}
                  className="pressable -ml-2 flex min-h-11 items-center whitespace-nowrap rounded-lg px-2 text-sm tabular-nums text-slate-500 underline decoration-dotted underline-offset-4"
                >
                  {formatMXN(producto.precio_venta)} {Number.isInteger(cantidad) ? "c/u" : "/kg"}
                </button>
              </div>
              <div className="flex items-center gap-1 md:gap-2">
                <button
                  type="button"
                  aria-label={`Quitar uno de ${producto.nombre}`}
                  onClick={() => onCambiarCantidad(producto.id, -1)}
                  className={botonCantidad}
                >
                  {cantidad <= 1 ? <Trash2 className="size-5" aria-hidden /> : <Minus className="size-5" aria-hidden />}
                </button>
                <button
                  type="button"
                  aria-label={`Cambiar cantidad de ${producto.nombre}: ${formatCantidad(cantidad)}`}
                  onClick={() => onEditarCantidad(item)}
                  className={`pressable min-h-12 min-w-9 whitespace-nowrap rounded-lg text-center font-semibold tabular-nums underline decoration-dotted underline-offset-4 ${
                    Number.isInteger(cantidad) ? "text-lg" : "text-sm"
                  }`}
                >
                  {formatCantidad(cantidad)}
                </button>
                <button
                  type="button"
                  aria-label={`Agregar uno de ${producto.nombre}`}
                  onClick={() => onCambiarCantidad(producto.id, 1)}
                  className={botonCantidad}
                >
                  <Plus className="size-5" aria-hidden />
                </button>
              </div>
              <p className="w-20 text-right font-semibold tabular-nums md:w-24">
                {formatMXN(importeDe(item))}
              </p>
              {precioCatalogo !== undefined && (
                <p className="basis-full">
                  <span className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    Precio ajustado · pendiente en Dirección
                  </span>
                </p>
              )}
            </li>
            );
          })}
        </ul>
      )}

      <div className="space-y-4 border-t border-slate-200 p-4 md:p-6 dark:border-slate-800">
        <div className="flex items-baseline justify-between">
          <span className="text-lg text-slate-500">Total</span>
          <span className="text-4xl font-bold tabular-nums">{formatMXN(total)}</span>
        </div>
        <button
          type="button"
          onClick={onCobrar}
          disabled={items.length === 0}
          className="pressable h-16 w-full rounded-2xl bg-emerald-600 text-2xl font-semibold text-white disabled:opacity-40"
        >
          Cobrar
        </button>
      </div>
    </aside>
  );
}
