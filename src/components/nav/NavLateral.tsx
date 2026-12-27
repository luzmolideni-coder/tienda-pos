"use client";

import { LogOut, Store } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BotonAyudaIA } from "@/components/BotonAyudaIA";
import { esActiva, seccionesPara } from "@/components/nav/secciones";
import { useSession } from "@/components/session/SessionProvider";

/**
 * Riel de navegación a la izquierda (tablet y escritorio, ≥ md). En celular lo reemplaza
 * NavInferior, la barra fija de abajo.
 */
export function NavLateral() {
  const ruta = usePathname();
  const router = useRouter();
  const { usuario, cerrarSesion } = useSession();

  const cambiarUsuario = () => {
    cerrarSesion();
    router.replace("/login");
  };

  return (
    <nav
      aria-label="Secciones"
      className="hidden w-24 shrink-0 flex-col items-center gap-2 overflow-y-auto border-r border-slate-200 bg-white py-3 md:flex dark:border-slate-800 dark:bg-slate-900"
    >
      <span className="mb-2 grid size-12 place-items-center rounded-2xl bg-emerald-600 text-white">
        <Store className="size-7" aria-hidden />
      </span>
      {seccionesPara(usuario?.rol).map(({ href, etiqueta, Icono, soloAdmin }) => {
        const activa = esActiva(href, ruta);
        return (
          <Fragment key={href}>
            {soloAdmin && <hr className="my-1 w-14 border-slate-200 dark:border-slate-700" />}
            <Link
              href={href}
              aria-current={activa ? "page" : undefined}
              className={`pressable flex h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl text-sm font-medium ${
                activa
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              <Icono className="size-7" aria-hidden />
              {etiqueta}
            </Link>
          </Fragment>
        );
      })}

      {usuario && (
        <div className="mt-auto flex w-full flex-col items-center gap-2 px-2">
          <BotonAyudaIA variante="riel" />
          <div className="w-full text-center leading-tight">
            <p className="line-clamp-2 text-sm font-semibold">{usuario.nombre}</p>
            <p className="text-xs text-slate-500">{usuario.rol}</p>
          </div>
          <button
            type="button"
            onClick={cambiarUsuario}
            className="pressable flex h-16 w-20 flex-col items-center justify-center gap-1 rounded-2xl bg-slate-100 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          >
            <LogOut className="size-5" aria-hidden />
            Cambiar usuario
          </button>
        </div>
      )}
    </nav>
  );
}
