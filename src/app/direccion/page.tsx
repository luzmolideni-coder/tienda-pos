"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Aviso } from "@/components/comun/Aviso";
import { FiltrosPanel } from "@/components/direccion/FiltrosPanel";
import { HistorialCortes } from "@/components/direccion/HistorialCortes";
import { Seccion } from "@/components/direccion/Seccion";
import { SemaforoInventario } from "@/components/direccion/SemaforoInventario";
import { SolicitudesNombre } from "@/components/direccion/SolicitudesNombre";
import { SolicitudesPrecio } from "@/components/direccion/SolicitudesPrecio";
import { TarjetasKpi } from "@/components/direccion/TarjetasKpi";
import { useSession } from "@/components/session/SessionProvider";
import {
  cargarCortes,
  cargarInventario,
  cargarKpis,
  cargarSolicitudesNombre,
  cargarSolicitudesPrecio,
  cargarTiendas,
  isoLocal,
  rangoDe,
  rangoPersonalizado,
  resolverSolicitudNombre,
  resolverSolicitudPrecio,
  type FiltroTienda,
  type Periodo,
  type Rango,
  type Tienda,
} from "@/lib/panel";
import { formatMXN } from "@/lib/format";

function mensajeDe(e: unknown): string {
  return e && typeof e === "object" && "message" in e ? String(e.message) : "";
}

/**
 * Ejecuta una consulta cuando cambian sus dependencias. Si llega la respuesta de una consulta
 * anterior (el usuario cambió el filtro mientras cargaba), se descarta.
 */
function useConsulta<T>(consulta: (() => Promise<T>) | null) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);

  const ejecutar = useCallback(async () => {
    if (!consulta) return;
    const mio = ++turno.current;
    setCargando(true);
    setError(null);
    try {
      const resultado = await consulta();
      if (mio === turno.current) setDatos(resultado);
    } catch (e) {
      console.error(e);
      if (mio === turno.current) setError(`No se pudo cargar. ${mensajeDe(e)}`.trim());
    } finally {
      if (mio === turno.current) setCargando(false);
    }
  }, [consulta]);

  useEffect(() => {
    ejecutar();
  }, [ejecutar]);

  return { datos, cargando, error, recargar: ejecutar };
}

const fechaCorta = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" });

function Pendientes({ total }: { total?: number }) {
  if (!total) return null;
  return (
    <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      {total} pendiente{total === 1 ? "" : "s"}
    </span>
  );
}

export default function PanelDireccionPage() {
  const { usuario } = useSession();
  const [tiendas, setTiendas] = useState<Tienda[] | null>(null);
  const [errorTiendas, setErrorTiendas] = useState<string | null>(null);
  const [tienda, setTienda] = useState<FiltroTienda>(null);
  const [periodo, setPeriodo] = useState<Periodo>("hoy");
  const hoy = isoLocal(new Date());
  const [desde, setDesde] = useState(hoy.slice(0, 8) + "01");
  const [hasta, setHasta] = useState(hoy);

  const cargarListaTiendas = useCallback(async () => {
    setErrorTiendas(null);
    try {
      setTiendas(await cargarTiendas());
    } catch (e) {
      console.error(e);
      setErrorTiendas(`No se pudieron cargar las tiendas. ${mensajeDe(e)}`.trim());
    }
  }, []);

  useEffect(() => {
    cargarListaTiendas();
  }, [cargarListaTiendas]);

  // Con fechas personalizadas incompletas no se consulta nada (rango null).
  const rango: Rango | null = useMemo(() => {
    if (periodo !== "personalizado") return rangoDe(periodo);
    return desde && hasta ? rangoPersonalizado(desde, hasta) : null;
  }, [periodo, desde, hasta]);

  const consultaKpis = useMemo(() => (usuario && rango ? () => cargarKpis(usuario, tienda, rango) : null), [usuario, tienda, rango]);
  const consultaCortes = useMemo(() => (usuario && rango ? () => cargarCortes(usuario, tienda, rango) : null), [usuario, tienda, rango]);
  const consultaInventario = useMemo(() => (usuario ? () => cargarInventario(usuario, tienda) : null), [usuario, tienda]);

  const consultaPrecios = useMemo(() => (usuario ? () => cargarSolicitudesPrecio(usuario, tienda) : null), [usuario, tienda]);

  const consultaNombres = useMemo(() => (usuario ? () => cargarSolicitudesNombre(usuario, tienda) : null), [usuario, tienda]);

  const kpis = useConsulta(consultaKpis);
  const cortes = useConsulta(consultaCortes);
  const inventario = useConsulta(consultaInventario);
  const precios = useConsulta(consultaPrecios);
  const nombres = useConsulta(consultaNombres);
  const [aviso, setAviso] = useState<string | null>(null);
  const ocultarAviso = useCallback(() => setAviso(null), []);

  const variasTiendas = tienda === null && (tiendas?.length ?? 0) > 1;
  const descripcionRango = rango
    ? `${fechaCorta.format(rango.desde)} – ${fechaCorta.format(new Date(rango.hasta.getTime() - 1))}`
    : "Elige ambas fechas";

  if (errorTiendas) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-slate-500">
        <p>{errorTiendas}</p>
        <button
          type="button"
          onClick={cargarListaTiendas}
          className="touch-target pressable rounded-2xl bg-slate-900 px-6 font-medium text-white dark:bg-slate-100 dark:text-slate-900"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <>
      <FiltrosPanel
        tiendas={tiendas ?? []}
        tienda={tienda}
        onTienda={setTienda}
        periodo={periodo}
        onPeriodo={setPeriodo}
        desde={desde}
        hasta={hasta}
        onDesde={setDesde}
        onHasta={setHasta}
      />

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain bg-slate-100 p-6 dark:bg-slate-950">
        <Seccion
          titulo="Cambios de precio por revisar"
          extra={<Pendientes total={precios.datos?.length} />}
          cargando={precios.cargando && !precios.datos}
          error={precios.error}
          onReintentar={precios.recargar}
        >
          {precios.datos && (
            <SolicitudesPrecio
              solicitudes={precios.datos}
              variasTiendas={variasTiendas}
              onResolver={async (s, aprobar) => {
                if (!usuario) return;
                await resolverSolicitudPrecio(usuario, s.id, aprobar);
                setAviso(aprobar ? `${s.productoNombre}: precio actualizado a ${formatMXN(s.precioSugerido)}` : `Solicitud de ${s.productoNombre} descartada`);
                await precios.recargar();
              }}
            />
          )}
        </Seccion>

        <Seccion
          titulo="Cambios de nombre por revisar"
          extra={<Pendientes total={nombres.datos?.length} />}
          cargando={nombres.cargando && !nombres.datos}
          error={nombres.error}
          onReintentar={nombres.recargar}
        >
          {nombres.datos && (
            <SolicitudesNombre
              solicitudes={nombres.datos}
              variasTiendas={variasTiendas}
              onResolver={async (s, aprobar) => {
                if (!usuario) return;
                await resolverSolicitudNombre(usuario, s.id, aprobar);
                setAviso(aprobar ? `${s.nombreActual} ahora se llama ${s.nombreSugerido}` : `Solicitud de ${s.nombreActual} descartada`);
                // Las otras secciones también muestran el nombre.
                if (aprobar) {
                  precios.recargar();
                  inventario.recargar();
                }
                await nombres.recargar();
              }}
            />
          )}
        </Seccion>

        <Seccion
          titulo="Indicadores"
          extra={<span className="text-slate-500">{descripcionRango}</span>}
          cargando={kpis.cargando || !rango}
          error={kpis.error}
          onReintentar={kpis.recargar}
        >
          {kpis.datos && <TarjetasKpi kpis={kpis.datos} />}
        </Seccion>

        <Seccion
          titulo="Semáforo de inventario"
          extra={<span className="text-slate-500">Existencias actuales</span>}
          cargando={inventario.cargando}
          error={inventario.error}
          onReintentar={inventario.recargar}
        >
          {inventario.datos && <SemaforoInventario filas={inventario.datos} variasTiendas={variasTiendas} />}
        </Seccion>

        <Seccion
          titulo="Historial de cortes"
          extra={<span className="text-slate-500">{descripcionRango}</span>}
          cargando={cortes.cargando || !rango}
          error={cortes.error}
          onReintentar={cortes.recargar}
        >
          {cortes.datos && <HistorialCortes cortes={cortes.datos} variasTiendas={variasTiendas} />}
        </Seccion>
      </div>
      <Aviso mensaje={aviso} onOcultar={ocultarAviso} />
    </>
  );
}
