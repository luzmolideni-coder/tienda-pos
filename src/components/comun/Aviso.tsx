"use client";

import { CheckCircle2 } from "lucide-react";
import { useEffect } from "react";

/** Mensaje flotante de confirmación que desaparece solo. */
export function Aviso({ mensaje, onOcultar }: { mensaje: string | null; onOcultar: () => void }) {
  useEffect(() => {
    if (!mensaje) return;
    const t = setTimeout(onOcultar, 4000);
    return () => clearTimeout(t);
  }, [mensaje, onOcultar]);

  if (!mensaje) return null;
  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 z-[60] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-2xl bg-slate-900 px-5 py-3 text-base font-medium text-white shadow-xl md:bottom-8 md:px-6 md:py-4 md:text-lg"
    >
      <CheckCircle2 className="size-6 text-emerald-400" aria-hidden />
      {mensaje}
    </div>
  );
}
