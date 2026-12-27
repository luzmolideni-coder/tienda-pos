"use client";

import { CircleHelp, Loader2, SendHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/session/SessionProvider";
import { LARGO_MAXIMO_PREGUNTA, PREGUNTAS_RAPIDAS } from "@/lib/ayuda";

interface Mensaje {
  de: "usuario" | "ayuda" | "error";
  texto: string;
}

interface BotonAyudaIAProps {
  /** "flotante": píldora en la esquina (celular). "riel": botón dentro del menú lateral (tablet y escritorio). */
  variante: "flotante" | "riel";
}

/** Botón "¿Ayuda?" y su panel: preguntas rápidas y dudas libres respondidas por /api/ia/ayuda. */
export function BotonAyudaIA({ variante }: BotonAyudaIAProps) {
  const { usuario } = useSession();
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [esperando, setEsperando] = useState(false);
  const final = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (abierto) final.current?.scrollIntoView({ block: "end" });
  }, [abierto, mensajes, esperando]);

  useEffect(() => {
    if (!abierto) return;
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [abierto]);

  if (!usuario) return null;

  const agregar = (...nuevos: Mensaje[]) => setMensajes((m) => [...m, ...nuevos]);

  const preguntar = async () => {
    const mensaje = texto.trim();
    if (!mensaje || esperando) return;
    setTexto("");
    agregar({ de: "usuario", texto: mensaje });
    setEsperando(true);
    try {
      const res = await fetch("/api/ia/ayuda", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${usuario.token}` },
        body: JSON.stringify({ mensaje }),
      });
      const datos = await res.json();
      agregar(res.ok ? { de: "ayuda", texto: datos.respuesta } : { de: "error", texto: datos.error });
    } catch (e) {
      console.error(e);
      agregar({ de: "error", texto: "No hay conexión. Revisa el internet e intenta de nuevo." });
    } finally {
      setEsperando(false);
    }
  };

  return (
    <>
      {variante === "flotante" ? (
        // Arriba de la barra inferior y de la barra "Ver ticket", a la izquierda: los botones + y Enviar van a la derecha.
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="pressable fixed bottom-[calc(9.25rem+env(safe-area-inset-bottom))] left-3 z-30 flex h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3 text-sm font-semibold text-slate-700 shadow-md md:hidden dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-200"
        >
          <CircleHelp className="size-5 text-emerald-600" aria-hidden />
          ¿Ayuda?
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="pressable flex h-14 w-20 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          <CircleHelp className="size-6" aria-hidden />
          ¿Ayuda?
        </button>
      )}

      {abierto && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 md:items-center md:justify-center md:p-6"
          onClick={() => setAbierto(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ayuda"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full flex-col gap-3 rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl md:max-w-md md:rounded-3xl md:p-5 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">¿En qué te ayudo?</h2>
              <button
                type="button"
                aria-label="Cerrar ayuda"
                onClick={() => setAbierto(false)}
                className="pressable grid size-11 place-items-center rounded-xl text-slate-500"
              >
                <X className="size-6" aria-hidden />
              </button>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              {PREGUNTAS_RAPIDAS.map(({ pregunta, respuesta }) => (
                <button
                  key={pregunta}
                  type="button"
                  disabled={esperando}
                  onClick={() => agregar({ de: "usuario", texto: pregunta }, { de: "ayuda", texto: respuesta })}
                  className="pressable min-h-11 rounded-2xl bg-emerald-50 px-3 py-2 text-left text-sm font-medium text-emerald-800 disabled:opacity-40 dark:bg-emerald-950 dark:text-emerald-200"
                >
                  {pregunta}
                </button>
              ))}
            </div>

            {(mensajes.length > 0 || esperando) && (
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain" aria-live="polite">
                {mensajes.map((m, i) => (
                  <p
                    key={i}
                    className={`w-fit max-w-[90%] whitespace-pre-line rounded-2xl px-4 py-2.5 leading-snug ${
                      m.de === "usuario"
                        ? "ml-auto bg-emerald-600 text-white"
                        : m.de === "error"
                          ? "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                          : "bg-slate-100 dark:bg-slate-800"
                    }`}
                  >
                    {m.texto}
                  </p>
                ))}
                {esperando && (
                  <p className="flex w-fit items-center gap-2 rounded-2xl bg-slate-100 px-4 py-2.5 text-slate-500 dark:bg-slate-800">
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Buscando la respuesta…
                  </p>
                )}
                <div ref={final} />
              </div>
            )}

            <form
              className="flex shrink-0 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                preguntar();
              }}
            >
              <input
                type="text"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                maxLength={LARGO_MAXIMO_PREGUNTA}
                aria-label="Escribe tu duda"
                placeholder="Tu duda o ¿cuánto cuesta…?"
                autoComplete="off"
                enterKeyHint="send"
                className="touch-target min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                aria-label="Enviar pregunta"
                disabled={!texto.trim() || esperando}
                className="touch-target pressable grid shrink-0 place-items-center rounded-2xl bg-emerald-600 text-white disabled:opacity-40"
              >
                <SendHorizontal className="size-6" aria-hidden />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
