import { ArrowRight } from "lucide-react";
import { SolicitudesPendientes } from "@/components/direccion/SolicitudesPendientes";
import type { SolicitudNombre } from "@/lib/panel";

interface SolicitudesNombreProps {
  solicitudes: SolicitudNombre[];
  variasTiendas: boolean;
  /** Debe lanzar un error si no se pudo guardar (p. ej. el nombre ya es de otro producto). */
  onResolver: (solicitud: SolicitudNombre, aprobar: boolean) => Promise<void>;
}

export function SolicitudesNombre(props: SolicitudesNombreProps) {
  return (
    <SolicitudesPendientes
      {...props}
      vacio="No hay cambios de nombre pendientes."
      textoAprobar="Aprobar nombre"
      cambio={(s) => (
        <p className="break-words text-lg leading-snug">
          <span className="sr-only">Nombre actual </span>
          <span className="text-slate-500">{s.nombreActual}</span>
          <ArrowRight className="mx-2 inline size-5 text-slate-400" aria-hidden />
          <span className="sr-only">Nombre sugerido </span>
          <span className="font-bold">{s.nombreSugerido}</span>
        </p>
      )}
    />
  );
}
