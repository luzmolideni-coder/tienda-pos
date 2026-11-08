"use client";

import { ChevronUp, X } from "lucide-react";
import { useEffect } from "react";
import { Carrito } from "@/components/pos/Carrito";
import { formatMXN } from "@/lib/format";
import type { ItemCarrito, Producto } from "@/types/pos";

interface BarraProps {
  total: number;
  piezas: number;
  onVer: () => void;
}

/** Barra flotante del celular, justo encima de la navegación inferior: total y acceso al pedido. */
export function BarraCarritoMovil({ total, piezas, onVer }: BarraProps) {
  if (piezas === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-3 pb-2 md:hidden">
      <button
        type="button"
        onClick={onVer}
        className="pressable flex h-16 w-full items-center gap-3 rounded-2xl bg-emerald-600 px-4 text-left text-white shadow-lg"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/20 text-lg font-bold tabular-nums">{piezas}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm opacity-90">Total</span>
          <span className="block text-2xl font-bold leading-tight tabular-nums">{formatMXN(total)}</span>
        </span>
        <span className="flex items-center gap-1 text-lg font-semibold">
          Ver pedido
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
  onVaciar: () => void;
  onCobrar: () => void;
  onCerrar: () => void;
}

/** El carrito completo como hoja que sube desde abajo (celular). */
export function DrawerCarrito({ onCerrar, ...carrito }: DrawerProps) {
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 md:hidden" onClick={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pedido actual"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] min-h-[50dvh] flex-col overflow-hidden rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl dark:bg-slate-900"
      >
        <div className="relative flex items-center justify-center pt-2">
          <span className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden />
          <button
            type="button"
            aria-label="Cerrar pedido"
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
