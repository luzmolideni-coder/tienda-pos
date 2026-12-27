"use client";

import { METODOS } from "@/lib/metodos";
import type { MetodoPago } from "@/types/pos";

interface SelectorMetodoProps {
  metodo: MetodoPago;
  onCambiar: (metodo: MetodoPago) => void;
  deshabilitado?: boolean;
}

export function SelectorMetodo({ metodo, onCambiar, deshabilitado }: SelectorMetodoProps) {
  return (
    <div className="grid grid-cols-3 gap-2 md:gap-3" role="radiogroup" aria-label="Forma de pago">
      {METODOS.map(({ valor, etiqueta, Icono }) => (
        <button
          key={valor}
          type="button"
          role="radio"
          aria-checked={metodo === valor}
          disabled={deshabilitado}
          onClick={() => onCambiar(valor)}
          className={`pressable flex h-16 flex-col items-center justify-center gap-1 rounded-2xl text-sm font-medium ring-2 sm:text-base md:h-20 ${
            metodo === valor
              ? "bg-emerald-50 text-emerald-700 ring-emerald-600 dark:bg-emerald-950 dark:text-emerald-300"
              : "bg-slate-50 text-slate-600 ring-transparent dark:bg-slate-800 dark:text-slate-300"
          }`}
        >
          <Icono className="size-7" aria-hidden />
          {etiqueta}
        </button>
      ))}
    </div>
  );
}
