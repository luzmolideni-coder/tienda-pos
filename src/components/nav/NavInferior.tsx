"use client";

import { Calculator, LogOut, Menu, ScanBarcode, ShoppingCart, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BotonAyudaIA } from "@/components/BotonAyudaIA";
import { esActiva, EVENTO_ABRIR_CORTE, PARAMETRO_CORTE, seccionesPara } from "@/components/nav/secciones";
import { useSession } from "@/components/session/SessionProvider";

/** Las que ya tienen botón propio en la barra; el resto va en "Más". */
const EN_LA_BARRA = new Set(["/", "/operacion/inventario"]);

const boton =
  "pressable flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium";

function Icono({ activo, children }: { activo: boolean; children: React.ReactNode }) {
  return (
    <span className={`grid h-7 w-12 place-items-center rounded-full ${activo ? "bg-emerald-100 dark:bg-emerald-950" : ""}`}>
      {children}
    </span>
  );
}

/**
 * Barra fija de abajo, solo en celular (< md): acceso rápido a Vender, Inventario y Corte, y
 * "Más" con las demás secciones y Salir. Mide h-16 más el área segura del iPhone; las pantallas
 * dejan pb-16 libre para que nada quede debajo.
 */
export function NavInferior() {
  const ruta = usePathname();
  const router = useRouter();
  const { usuario, cerrarSesion } = useSession();
  const [masAbierto, setMasAbierto] = useState(false);

  const otras = seccionesPara(usuario?.rol).filter((s) => !EN_LA_BARRA.has(s.href));
  const masActivo = otras.some((s) => esActiva(s.href, ruta));
  const color = (activo: boolean) => (activo ? "text-emerald-700 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400");

  useEffect(() => setMasAbierto(false), [ruta]);

  const abrirCorte = () => {
    if (ruta === "/") window.dispatchEvent(new Event(EVENTO_ABRIR_CORTE));
    else router.push(`/?${PARAMETRO_CORTE}=1`);
  };

  const cambiarUsuario = () => {
    cerrarSesion();
    router.replace("/login");
  };

  return (
    <>
      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-slate-800 dark:bg-slate-900"
      >
        <Link href="/" aria-current={ruta === "/" ? "page" : undefined} className={`${boton} ${color(ruta === "/")}`}>
          <Icono activo={ruta === "/"}>
            <ShoppingCart className="size-5" aria-hidden />
          </Icono>
          Vender
        </Link>
        <Link
          href="/operacion/inventario"
          aria-current={esActiva("/operacion/inventario", ruta) ? "page" : undefined}
          className={`${boton} ${color(esActiva("/operacion/inventario", ruta))}`}
        >
          <Icono activo={esActiva("/operacion/inventario", ruta)}>
            <ScanBarcode className="size-5" aria-hidden />
          </Icono>
          Inventario
        </Link>
        <button type="button" onClick={abrirCorte} className={`${boton} ${color(false)}`}>
          <Icono activo={false}>
            <Calculator className="size-5" aria-hidden />
          </Icono>
          Corte
        </button>
        <button
          type="button"
          onClick={() => setMasAbierto(true)}
          aria-expanded={masAbierto}
          className={`${boton} ${color(masActivo)}`}
        >
          <Icono activo={masActivo}>
            <Menu className="size-5" aria-hidden />
          </Icono>
          Más
        </button>
      </nav>

      <BotonAyudaIA variante="flotante" />

      {masAbierto && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 md:hidden" onClick={() => setMasAbierto(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Más secciones"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl dark:bg-slate-900"
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="leading-tight">
                <p className="font-semibold">{usuario?.nombre}</p>
                <p className="text-sm text-slate-500">{usuario?.rol}</p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setMasAbierto(false)}
                className="pressable grid size-11 place-items-center rounded-xl text-slate-500"
              >
                <X className="size-6" aria-hidden />
              </button>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {otras.map(({ href, etiqueta, Icono: I }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={esActiva(href, ruta) ? "page" : undefined}
                    className={`pressable flex h-14 items-center gap-3 px-2 text-lg font-medium ${color(esActiva(href, ruta))}`}
                  >
                    <I className="size-6" aria-hidden />
                    {etiqueta}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={cambiarUsuario}
                  className="pressable flex h-14 w-full items-center gap-3 px-2 text-lg font-medium text-red-600"
                >
                  <LogOut className="size-6" aria-hidden />
                  Cambiar usuario
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
