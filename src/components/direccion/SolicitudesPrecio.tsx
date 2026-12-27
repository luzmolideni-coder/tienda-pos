import { ArrowRight } from "lucide-react";
import { SolicitudesPendientes } from "@/components/direccion/SolicitudesPendientes";
import { formatMXN } from "@/lib/format";
import type { SolicitudPrecio } from "@/lib/panel";

interface SolicitudesPrecioProps {
  solicitudes: SolicitudPrecio[];
  variasTiendas: boolean;
  /** Debe lanzar un error si no se pudo guardar. */
  onResolver: (solicitud: SolicitudPrecio, aprobar: boolean) => Promise<void>;
}

export function SolicitudesPrecio(props: SolicitudesPrecioProps) {
  return (
    <SolicitudesPendientes
      {...props}
      vacio="No hay cambios de precio pendientes."
      textoAprobar="Aprobar y fijar precio"
      titulo={(s) => s.productoNombre}
      cambio={(s) => (
        <p className="flex flex-wrap items-center gap-x-3 text-2xl font-bold tabular-nums">
          <span className="font-medium text-slate-500">
            <span className="sr-only">Precio actual </span>
            {formatMXN(s.precioActual)}
          </span>
          <ArrowRight className="size-5 text-slate-400" aria-hidden />
          <span>
            <span className="sr-only">Precio sugerido </span>
            {formatMXN(s.precioSugerido)}
          </span>
        </p>
      )}
      nota={(s) =>
        s.costoActual > 0 &&
        s.precioSugerido <= s.costoActual && (
          <p className="text-sm font-medium text-amber-700 dark:text-amber-400">Ojo: el costo es {formatMXN(s.costoActual)}, no deja utilidad.</p>
        )
      }
    />
  );
}
