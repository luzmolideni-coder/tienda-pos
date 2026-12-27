"use client";

import { AlertTriangle, CameraOff, CheckCircle2, Loader2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export interface ResultadoLectura {
  ok: boolean;
  /** Se muestra dentro del escáner: verde si ok, ámbar si no. */
  mensaje: string;
  /** Botón opcional debajo del mensaje, p. ej. para dar de alta un código que no existe. */
  accion?: { etiqueta: string; alTocar: () => void };
}

interface EscanerCamaraProps {
  /**
   * Recibe el código sin espacios. En modo continuo, lo que devuelve se muestra como aviso y la
   * cámara sigue abierta; si no, se llama una sola vez y quien lo usa cierra el escáner.
   */
  onDetectado: (codigo: string) => void | ResultadoLectura | Promise<void | ResultadoLectura>;
  onCerrar: () => void;
  /** Para leer varios productos seguidos sin volver a abrir la cámara (Vender). */
  continuo?: boolean;
}

/** Pausa después de cada lectura en modo continuo. */
const PAUSA_MS = 1500;
/** El mismo código no cuenta otra vez hasta que deja de verse este tiempo: evita duplicar una pieza. */
const MISMO_CODIGO_MS = 2000;

/**
 * Cierre de la cámara anterior. La siguiente espera a que termine: dos instancias a la vez dejan
 * la cámara ocupada (pasa al cerrar y reabrir rápido, y con el doble montaje de React en desarrollo).
 */
let cierreAnterior: Promise<void> = Promise.resolve();

const espera = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

/** Apaga la señal de la cámara directamente en el <video>. true si había una encendida. */
function apagarVideo(contenedor: HTMLElement | null): boolean {
  let apagada = false;
  contenedor?.querySelectorAll("video").forEach((video) => {
    if (!(video.srcObject instanceof MediaStream)) return;
    video.srcObject.getTracks().forEach((pista) => {
      pista.stop();
      apagada = true;
    });
  });
  return apagada;
}

function mensajeDeCamara(e: unknown): string {
  const texto = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  if (/Permission|NotAllowed/i.test(texto)) return "No hay permiso para usar la cámara. Actívalo en los ajustes del navegador.";
  if (/NotFound|Requested device/i.test(texto)) return "No se encontró una cámara en este dispositivo.";
  if (/NotReadable|in use/i.test(texto)) return "Otra aplicación está usando la cámara. Ciérrala e intenta de nuevo.";
  return "No se pudo abrir la cámara.";
}

/**
 * Lee códigos de barras de producto (EAN, UPC, Code 128) con la cámara trasera, con un campo para
 * escribirlos si no enfoca. La cámara solo funciona en https o localhost.
 */
export function EscanerCamara({ onDetectado, onCerrar, continuo = false }: EscanerCamaraProps) {
  const idContenedor = `escaner-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [estado, setEstado] = useState<"iniciando" | "leyendo" | "error">("iniciando");
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoLectura | null>(null);
  const [manual, setManual] = useState("");

  const ocupado = useRef(false);
  const ultimo = useRef({ codigo: "", visto: 0 });

  const procesar = async (codigo: string) => {
    if (ocupado.current) return;
    ocupado.current = true;
    const r = await onDetectado(codigo);
    if (!continuo) return;
    setResultado(r ?? null);
    setTimeout(() => {
      ocupado.current = false;
    }, PAUSA_MS);
  };

  const alLeer = (texto: string) => {
    const codigo = texto.trim();
    if (!codigo) return;
    const ahora = Date.now();
    const repetido = codigo === ultimo.current.codigo && ahora - ultimo.current.visto < MISMO_CODIGO_MS;
    if (repetido || !ocupado.current) ultimo.current = { codigo, visto: ahora };
    if (!repetido) procesar(codigo);
  };

  // La librería guarda el callback al iniciar; con la ref siempre se llama al más reciente.
  const alLeerRef = useRef(alLeer);
  useEffect(() => {
    alLeerRef.current = alLeer;
  });

  useEffect(() => {
    if (!window.isSecureContext) {
      setEstado("error");
      setError("La cámara solo funciona con https. Abre la app desde su dirección de Vercel o escribe el código.");
      return;
    }

    // Se guarda el elemento: al cerrar, React lo quita de la página antes de que la cámara termine.
    const contenedor = document.getElementById(idContenedor);
    let cancelado = false;
    let abierto = false;
    let lector: import("html5-qrcode").Html5Qrcode | null = null;

    const arranque = cierreAnterior.then(async () => {
      try {
        if (cancelado) return;
        const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import("html5-qrcode");
        if (cancelado) return;
        lector = new Html5Qrcode(idContenedor, {
          verbose: false,
          formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128],
          useBarCodeDetectorIfSupported: true,
        });
        await lector.start(
          { facingMode: "environment" },
          {
            fps: 10,
            // Rectángulo horizontal: en pantalla unos 300×130 en celular y 600×260 en tablet. Las
            // medidas llegan al doble porque el contenedor mide 200% (ver abajo).
            qrbox: (ancho, alto) => {
              const w = Math.floor(ancho * 0.9);
              // 50 es el mínimo de la librería; con menos lanza un error (p. ej. si se cerró al abrir).
              return { width: Math.max(50, w), height: Math.max(50, Math.floor(Math.min(w * 0.43, alto * 0.8))) };
            },
            // Reemplaza al primer argumento: misma cámara trasera, con resolución para barras finas.
            videoConstraints: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
          },
          (texto) => alLeerRef.current(texto),
          () => {},
        );
        if (!cancelado) setEstado("leyendo");
      } catch (e) {
        if (cancelado) return;
        console.error(e);
        setEstado("error");
        setError(mensajeDeCamara(e));
      } finally {
        abierto = true;
      }
    });

    return () => {
      cancelado = true;
      // stop() lanza un error si la cámara no terminó de abrir: se espera a que lo haga.
      const detenido = arranque.then(async () => {
        try {
          if (lector?.isScanning) await lector.stop();
          lector?.clear();
        } catch (e) {
          console.error("No se pudo detener el escáner", e);
        }
        apagarVideo(contenedor);
      });
      // Si se cierra a media apertura, la librería puede no terminar nunca: se apaga la señal en cuanto llega.
      const apagadoDirecto = (async () => {
        while (!abierto && !apagarVideo(contenedor)) await espera(150);
        if (abierto) await detenido;
      })();
      cierreAnterior = Promise.race([detenido, apagadoDirecto, espera(3000)]);
    };
  }, [idContenedor]);

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [onCerrar]);

  return (
    <div
      className="fixed inset-0 z-[55] flex flex-col gap-3 bg-slate-950 p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Escanear código de barras"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3 text-white">
        <p className="text-lg font-semibold md:text-xl">Pon el código de barras dentro del recuadro</p>
        <button
          type="button"
          aria-label="Cerrar escáner"
          onClick={onCerrar}
          className="touch-target pressable grid shrink-0 place-items-center rounded-2xl bg-white/10"
        >
          <X className="size-6" aria-hidden />
        </button>
      </div>

      <div className="relative mx-auto flex min-h-0 w-full max-w-2xl flex-1 items-center justify-center overflow-hidden rounded-3xl bg-black">
        {/* La librería analiza la imagen al tamaño CSS del video: a tamaño de celular las barras quedan de
            ~2 px y no se leen (sobre todo en iPhone, sin detector nativo). Por eso mide 200% y se muestra
            al 50%. No poner CSS sobre el <video>: estirarlo desplaza el recorte respecto al recuadro. */}
        <div className="absolute left-1/2 top-1/2 w-[200%] -translate-x-1/2 -translate-y-1/2 scale-50">
          {/* Aparte: la librería le pone position: relative a este elemento. */}
          <div id={idContenedor} />
        </div>
        {estado === "iniciando" && (
          <div className="absolute inset-0 grid place-items-center">
            <Loader2 className="size-10 animate-spin text-white" aria-label="Abriendo cámara" />
          </div>
        )}
        {estado === "error" && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <CameraOff className="size-12" aria-hidden />
            <p className="max-w-sm text-lg">{error}</p>
          </div>
        )}
        {resultado && (
          <div
            className={`absolute inset-x-3 bottom-3 flex flex-col gap-3 rounded-2xl px-4 py-3 text-lg font-semibold shadow-xl ${
              resultado.ok ? "bg-emerald-600 text-white" : "bg-amber-500 text-amber-950"
            }`}
          >
            <p role="status" className="flex items-center gap-3">
              {resultado.ok ? <CheckCircle2 className="size-6 shrink-0" aria-hidden /> : <AlertTriangle className="size-6 shrink-0" aria-hidden />}
              {resultado.mensaje}
            </p>
            {resultado.accion && (
              <button
                type="button"
                onClick={resultado.accion.alTocar}
                className="touch-target pressable rounded-xl bg-slate-950 px-4 text-base text-white"
              >
                {resultado.accion.etiqueta}
              </button>
            )}
          </div>
        )}
      </div>

      <form
        className="mx-auto flex w-full max-w-2xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const codigo = manual.trim();
          if (!codigo || ocupado.current) return;
          setManual("");
          procesar(codigo);
        }}
      >
        <input
          type="text"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          aria-label="Escribir el código a mano"
          placeholder="O escribe el código"
          autoComplete="off"
          className="touch-target min-w-0 flex-1 rounded-2xl bg-white px-4 tabular-nums text-slate-900 outline-none focus:ring-4 focus:ring-emerald-500/50"
        />
        <button
          type="submit"
          disabled={!manual.trim()}
          className="touch-target pressable shrink-0 rounded-2xl bg-emerald-600 px-5 text-lg font-semibold text-white disabled:opacity-40"
        >
          Buscar
        </button>
      </form>
    </div>
  );
}
