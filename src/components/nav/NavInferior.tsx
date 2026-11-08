"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { esActiva, seccionesPara } from "@/components/nav/secciones";
import { useSession } from "@/components/session/SessionProvider";

/**
 * Barra de navegación fija abajo, solo en celular (< md). Mide h-16 más el área segura del
 * iPhone; las pantallas dejan pb-16 libre para que nada quede debajo.
 */
export function NavInferior() {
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
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-900/95"
    >
      {seccionesPara(usuario?.rol).map(({ href, etiqueta, Icono }) => {
        const activa = esActiva(href, ruta);
        return (
          <Link
            key={href}
            href={href}
            aria-current={activa ? "page" : undefined}
            className={`pressable flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activa ? "text-emerald-700 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <span className={`grid h-7 w-12 place-items-center rounded-full ${activa ? "bg-emerald-100 dark:bg-emerald-950" : ""}`}>
              <Icono className="size-5" aria-hidden />
            </span>
            <span className="max-w-full truncate px-0.5">{etiqueta}</span>
          </Link>
        );
      })}
      {usuario && (
        <button
          type="button"
          onClick={cambiarUsuario}
          aria-label={`Cambiar usuario (${usuario.nombre})`}
          className="pressable flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400"
        >
          <span className="grid h-7 w-12 place-items-center">
            <LogOut className="size-5" aria-hidden />
          </span>
          <span className="max-w-full truncate px-0.5">Salir</span>
        </button>
      )}
    </nav>
  );
}
