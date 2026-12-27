"use client";

import { ChevronUp, Receipt, X } from "lucide-react";
import { useEffect } from "react";
import { Carrito } from "@/components/pos/Carrito";
import { formatMXN } from "@/lib/format";
import type { ItemCarrito, Producto } from "@/types/pos";

interface BarraProps {
  total: number;
  piezas: number;
  onVer: () => void;
}

/**
 * Barra flotante cuando el carrito lateral no cabe (< lg): en celular va arriba de la
 * navegación inferior (bottom-16); en tablet vertical, pegada abajo y a la derecha del riel (left-24).
 */
export function BarraCarritoMovil({ total, piezas, onVer }: BarraProps) {
  if (piezas === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-3 pb-2 md:bottom-0 md:left-24 md:pb-[calc(1rem+env(safe-area-inset-bottom))] lg:hidden">
      <button
        type="button"
        onClick={onVer}
        className="pressable mx-auto flex h-16 w-full max-w-2xl items-center justify-between gap-3 rounded-2xl bg-emerald-600 px-4 text-white shadow-lg"
      >
        <span className="text-xl font-bold tabular-nums">Total: {formatMXN(total)}</span>
        <span className="flex items-center gap-1.5 text-base font-semibold">
          <Receipt className="size-5" aria-hidden />
          Ver ticket ({piezas})
          <ChevronUp className="size-5" aria-hidden />
        </span>
      </button>
    </div>
  );
}

interface DrawerProps {
  items: ItemCarrito[];
  total: number;
  piezas: number;
  onCambiarCantidad: (productoId: Producto["id"], delta: number) => void;
  onEditarCantidad: (item: ItemCarrito) => void;
  onVaciar: () => void;
  onReportarPrecio: (producto: Producto) => void;
  onCobrar: () => void;
  onCerrar: () => void;
}

/** El carrito completo como hoja que sube desde abajo (< lg). */
export function DrawerCarrito({ onCerrar, ...carrito }: DrawerProps) {
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 lg:hidden" onClick={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ticket actual"
        onClick={(e) => e.stopPropagation()}
        className="mx-auto flex max-h-[85dvh] min-h-[50dvh] w-full max-w-2xl flex-col overflow-y-auto overscroll-contain rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl dark:bg-slate-900"
      >
        <div className="relative flex items-center justify-center pt-2">
          <span className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden />
          <button
            type="button"
            aria-label="Cerrar ticket"
            onClick={onCerrar}
            className="pressable absolute right-2 top-1 grid size-11 place-items-center rounded-xl text-slate-500"
          >
            <X className="size-6" aria-hidden />
          </button>
        </div>
        <Carrito {...carrito} className="flex min-h-0 flex-1 flex-col" />
      </div>
    </div>
  );
}
