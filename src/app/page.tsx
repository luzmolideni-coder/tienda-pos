"use client";

import { AlertTriangle, CheckCircle2, Loader2, PackagePlus, PackageSearch, RefreshCw, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Carrito } from "@/components/pos/Carrito";
import { CorteCaja } from "@/components/pos/CorteCaja";
import { Encabezado } from "@/components/pos/Encabezado";
import { GridProductos } from "@/components/pos/GridProductos";
import { ModalAltaRapida, type DatosAlta } from "@/components/pos/ModalAltaRapida";
import { ModalAperturaTurno } from "@/components/pos/ModalAperturaTurno";
import { ModalCantidad } from "@/components/pos/ModalCantidad";
import { ModalCobro } from "@/components/pos/ModalCobro";
import { ModalMovimiento } from "@/components/pos/ModalMovimiento";
import { ModalPrecio } from "@/components/pos/ModalPrecio";
import { NavInferior } from "@/components/nav/NavInferior";
import { EVENTO_ABRIR_CORTE, PARAMETRO_CORTE } from "@/components/nav/secciones";
import { NavLateral } from "@/components/nav/NavLateral";
import { BarraCarritoMovil, DrawerCarrito } from "@/components/pos/CarritoMovil";
import { EscanerCamara, type ResultadoLectura } from "@/components/operacion/EscanerCamara";
import { useRequiereSesion } from "@/components/session/SessionProvider";
import { useCarrito } from "@/hooks/useCarrito";
import { ETIQUETA_MOVIMIENTO } from "@/lib/corte";
import { abrirTurno, altaRapidaProducto, buscarTurnoAbierto, cargarProductosActivos, registrarMovimiento, registrarVenta } from "@/lib/datos";
import { esGranel } from "@/lib/cantidades";
import { buscarPorCodigo } from "@/lib/codigos";
import { formatMXN } from "@/lib/format";
import { veCifrasDelCorte } from "@/lib/roles";
import type { MetodoPago, Producto, TipoMovimiento } from "@/types/pos";

/** Minúsculas y sin acentos, para que "cafe" encuentre "Café". */
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

const FONDO_FIJO_SUGERIDO = 350;
const ETIQUETA_ALTA = "Dar de alta producto rápido";

async function lanzarConfeti() {
  const confetti = (await import("canvas-confetti")).default;
  confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });
}

export default function CobroPage() {
  const router = useRouter();
  const { usuario, listo, turno, establecerTurno, cerrarSesion } = useRequiereSesion();
  const carrito = useCarrito();

  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [cobrando, setCobrando] = useState(false);
  const [viendoPedido, setViendoPedido] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  // Datos ya conocidos del producto por dar de alta; null con el modal cerrado.
  const [alta, setAlta] = useState<{ codigo?: string; nombre?: string } | null>(null);
  // Producto al que se le está escribiendo cuánto lleva (a granel, o al tocar la cantidad).
  const [eligiendoCantidad, setEligiendoCantidad] = useState<Producto | null>(null);
  const [cambiandoPrecio, setCambiandoPrecio] = useState<Producto | null>(null);
  const [registrandoMovimiento, setRegistrandoMovimiento] = useState(false);
  const [enCorte, setEnCorte] = useState(false);
  // El botón "Corte" de la barra inferior puede pedirlo antes de que se conozca el turno.
  const [cortePendiente, setCortePendiente] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [alertaPrecio, setAlertaPrecio] = useState<string | null>(null);
  const [estadoTurno, setEstadoTurno] = useState<"buscando" | "listo" | "sin-turno" | "error">("buscando");
  const [errorTurno, setErrorTurno] = useState<string | null>(null);

  // "Corte" desde la barra inferior: evento si ya estamos aquí, parámetro ?corte=1 si venimos de otra pantalla.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has(PARAMETRO_CORTE)) {
      setCortePendiente(true);
      url.searchParams.delete(PARAMETRO_CORTE);
      window.history.replaceState(null, "", url.pathname + url.search);
    }
    const alPedirCorte = () => setCortePendiente(true);
    window.addEventListener(EVENTO_ABRIR_CORTE, alPedirCorte);
    return () => window.removeEventListener(EVENTO_ABRIR_CORTE, alPedirCorte);
  }, []);

  // Se abre en cuanto hay turno; si no lo hay, primero aparece la apertura de turno.
  useEffect(() => {
    if (!cortePendiente || estadoTurno === "buscando") return;
    if (estadoTurno === "listo" && turno) setEnCorte(true);
    setCortePendiente(false);
  }, [cortePendiente, estadoTurno, turno]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);
    try {
      setProductos(await cargarProductosActivos());
    } catch (e) {
      console.error(e);
      setErrorCarga("No se pudieron cargar los productos.");
    } finally {
      setCargando(false);
    }
  }, []);

  // El catálogo se pide de nuevo cada vez que se entra a Venta (el componente se vuelve a montar).
  useEffect(() => {
    if (usuario) cargar();
  }, [usuario, cargar]);

  // Si la tablet se queda en Venta, una compra recibida en otro dispositivo cambia costos y precios:
  // al volver la app a primer plano se refresca en silencio (sin spinner y sin tocar el carrito).
  useEffect(() => {
    if (!usuario) return;
    const alVolver = () => {
      if (document.visibilityState !== "visible") return;
      cargarProductosActivos()
        .then(setProductos)
        .catch((e) => console.error("No se pudo refrescar el catálogo", e));
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [usuario]);

  // Al entrar: toma el turno ABIERTO del usuario o su tienda; si no hay, pide abrir uno.
  const resolverTurno = useCallback(async () => {
    if (!usuario) return;
    setEstadoTurno("buscando");
    try {
      const abierto = await buscarTurnoAbierto(usuario);
      establecerTurno(abierto);
      setEstadoTurno(abierto ? "listo" : "sin-turno");
    } catch (e) {
      console.error(e);
      setErrorTurno(e && typeof e === "object" && "message" in e ? String(e.message) : null);
      setEstadoTurno("error");
    }
  }, [usuario, establecerTurno]);

  useEffect(() => {
    resolverTurno();
  }, [resolverTurno]);

  const confirmarApertura = async (fondoInicial: number) => {
    if (!usuario) return;
    establecerTurno(await abrirTurno(usuario, fondoInicial));
    setEstadoTurno("listo");
    setAviso(`Turno abierto con fondo de ${formatMXN(fondoInicial)}`);
  };

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 4000);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    if (!alertaPrecio) return;
    const t = setTimeout(() => setAlertaPrecio(null), 5000);
    return () => clearTimeout(t);
  }, [alertaPrecio]);

  // Un producto sin precio (p. ej. recién importado con precio 0) no se puede cobrar.
  const agregarAlCarrito = (producto: Producto): boolean => {
    if (!(producto.precio_venta > 0)) {
      setAlertaPrecio(`"${producto.nombre}" no tiene precio. Pide a Dirección que lo asigne antes de venderlo.`);
      return false;
    }
    setAlertaPrecio(null);
    if (esGranel(producto)) setEligiendoCantidad(producto);
    else carrito.agregar(producto);
    return true;
  };

  const termino = normalizar(busqueda);
  const visibles = useMemo(() => {
    if (!termino) return productos.filter((p) => p.es_favorito);
    return productos.filter(
      (p) => normalizar(p.nombre).includes(termino) || (p.codigo_barras ?? "").toLowerCase().includes(termino),
    );
  }, [productos, termino]);

  // Enter en el buscador: coincidencia exacta de código (lector de barras) o único resultado.
  const agregarDesdeBusqueda = () => {
    if (!termino) return;
    const porCodigo = buscarPorCodigo(productos, busqueda);
    const elegido = porCodigo ?? (visibles.length === 1 ? visibles[0] : undefined);
    if (elegido) {
      // Se limpia aunque no tenga precio, para que el lector quede listo para el siguiente código.
      agregarAlCarrito(elegido);
      setBusqueda("");
    }
  };

  /** Código leído con la cámara: agrega el producto y devuelve el aviso que muestra el escáner. */
  const agregarEscaneado = async (codigo: string): Promise<ResultadoLectura> => {
    let producto = buscarPorCodigo(productos, codigo);
    if (!producto) {
      // Pudo asignarse hace un momento desde Inventario en otro dispositivo: se busca en el catálogo actual.
      try {
        const actuales = await cargarProductosActivos();
        setProductos(actuales);
        producto = buscarPorCodigo(actuales, codigo);
      } catch (e) {
        console.error(e);
        return { ok: false, mensaje: "No se pudo consultar el catálogo. Revisa la conexión." };
      }
    }
    if (!producto) {
      return {
        ok: false,
        mensaje: `Código ${codigo} no encontrado`,
        accion: {
          etiqueta: ETIQUETA_ALTA,
          alTocar: () => {
            setEscaneando(false);
            setAlta({ codigo });
          },
        },
      };
    }
    if (!(producto.precio_venta > 0)) return { ok: false, mensaje: `${producto.nombre} no tiene precio. Pide a Dirección que lo asigne.` };
    if (esGranel(producto)) {
      setEscaneando(false);
      setEligiendoCantidad(producto);
      return { ok: true, mensaje: producto.nombre };
    }
    carrito.agregar(producto);
    return { ok: true, mensaje: `${producto.nombre} agregado · ${formatMXN(producto.precio_venta)}` };
  };

  /** Desde Vender: lo escrito en el buscador pasa al modal, como código si son puros números. */
  const abrirAlta = () => {
    const texto = busqueda.trim();
    const sinResultados = texto !== "" && visibles.length === 0;
    setAlta(!sinResultados ? {} : /^\d{6,}$/.test(texto) ? { codigo: texto } : { nombre: texto });
  };

  const guardarAlta = async (datos: DatosAlta) => {
    if (!usuario) return;
    const nuevo = await altaRapidaProducto(usuario, datos);
    setProductos((actuales) => [...actuales, nuevo].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")));
    const granel = agregarAlCarrito(nuevo) && esGranel(nuevo);
    setAlta(null);
    setBusqueda("");
    setAviso(`${nuevo.nombre} dado de alta${granel ? "" : " y agregado"} · ${formatMXN(nuevo.precio_venta)}`);
  };

  const cambiarUsuario = () => {
    cerrarSesion();
    router.replace("/login");
  };

  const confirmarVenta = async (metodo: MetodoPago, pagaCon: number) => {
    if (!usuario) return;
    if (carrito.items.some((i) => !(i.producto.precio_venta > 0))) {
      throw new Error("Hay productos sin precio en la venta. Quítalos o pide que les asignen precio.");
    }
    if (!turno) throw new Error("No hay un turno abierto. Cambia de usuario y vuelve a entrar para abrir uno.");
    await registrarVenta({ usuario, turnoId: turno.id, items: carrito.items, total: carrito.total, metodo, pagaCon });
    const cambio = pagaCon - carrito.total;
    setCobrando(false);
    carrito.vaciar();
    setAviso(metodo === "efectivo" && cambio > 0 ? `Venta registrada · Cambio ${formatMXN(cambio)}` : "Venta registrada");
    lanzarConfeti();
  };

  const confirmarMovimiento = async (tipo: TipoMovimiento, monto: number, concepto: string) => {
    if (!usuario || !turno) throw new Error("No hay un turno abierto.");
    await registrarMovimiento({ turnoId: turno.id, usuario, tipo, monto, concepto });
    setRegistrandoMovimiento(false);
    setAviso(`Movimiento registrado: ${ETIQUETA_MOVIMIENTO[tipo]} · ${formatMXN(monto)}`);
  };

  // Tras el corte el turno queda CERRADO: se sale para que el siguiente cajero abra el suyo.
  const terminarCorte = () => {
    setEnCorte(false);
    carrito.vaciar();
    cambiarUsuario();
  };

  const enTicket = eligiendoCantidad ? carrito.items.find((i) => i.producto.id === eligiendoCantidad.id) : undefined;

  if (!listo || !usuario) {
    return (
      <div className="grid h-dvh place-items-center">
        <Loader2 className="size-10 animate-spin text-emerald-600" aria-label="Cargando" />
      </div>
    );
  }

  return (
    <div className="safe-area flex h-dvh">
      <NavLateral />
      {/* En celular: pb-16 deja libre la barra de navegación inferior. */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
        <Encabezado
          turno={turno}
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          onEnterBusqueda={agregarDesdeBusqueda}
          onEscanear={() => setEscaneando(true)}
          onMovimiento={() => setRegistrandoMovimiento(true)}
          onCorte={() => setEnCorte(true)}
        />

        <div className="flex min-h-0 flex-1">
          {/* pb-24 hasta lg: espacio para la barra flotante del ticket. */}
          <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-24 md:p-6 md:pb-28 lg:pb-6">
            {cargando ? (
              <div className="grid h-full place-items-center">
                <Loader2 className="size-10 animate-spin text-emerald-600" aria-label="Cargando productos" />
              </div>
            ) : errorCarga ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-slate-500">
                <p className="text-lg">{errorCarga}</p>
                <button
                  type="button"
                  onClick={cargar}
                  className="touch-target pressable flex items-center gap-2 rounded-2xl bg-slate-900 px-6 text-lg font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  <RefreshCw className="size-5" aria-hidden />
                  Reintentar
                </button>
              </div>
            ) : (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-600 dark:text-slate-300">
                    {termino ? (
                      `${visibles.length} resultado${visibles.length === 1 ? "" : "s"}`
                    ) : (
                      <>
                        <Star className="size-5 fill-amber-400 text-amber-400" aria-hidden />
                        Favoritos
                      </>
                    )}
                  </h2>
                  <button
                    type="button"
                    onClick={abrirAlta}
                    className="pressable flex min-h-11 items-center gap-2 rounded-xl bg-emerald-50 px-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                  >
                    <PackagePlus className="size-5 shrink-0" aria-hidden />
                    {ETIQUETA_ALTA}
                  </button>
                </div>
                {visibles.length > 0 ? (
                  <GridProductos productos={visibles} onAgregar={agregarAlCarrito} />
                ) : (
                  <div className="flex flex-col items-center gap-3 py-24 text-slate-400">
                    <PackageSearch className="size-14" aria-hidden />
                    <p className="text-lg">
                      {termino
                        ? "Ningún producto coincide con la búsqueda"
                        : productos.length === 0
                          ? "No hay productos activos"
                          : "No hay favoritos. Usa el buscador para encontrar productos."}
                    </p>
                  </div>
                )}
              </>
            )}
          </main>

          <Carrito
            items={carrito.items}
            total={carrito.total}
            piezas={carrito.piezas}
            onCambiarCantidad={carrito.cambiarCantidad}
            onEditarCantidad={(i) => setEligiendoCantidad(i.producto)}
            onReportarPrecio={setCambiandoPrecio}
            onVaciar={carrito.vaciar}
            onCobrar={() => setCobrando(true)}
          />
        </div>
      </div>

      <BarraCarritoMovil total={carrito.total} piezas={carrito.piezas} onVer={() => setViendoPedido(true)} />
      <NavInferior />

      {escaneando && <EscanerCamara continuo onDetectado={agregarEscaneado} onCerrar={() => setEscaneando(false)} />}

      {alta && <ModalAltaRapida inicial={alta} onCerrar={() => setAlta(null)} onGuardar={guardarAlta} />}

      {viendoPedido && (
        <DrawerCarrito
          items={carrito.items}
          total={carrito.total}
          piezas={carrito.piezas}
          onCambiarCantidad={carrito.cambiarCantidad}
          onEditarCantidad={(i) => setEligiendoCantidad(i.producto)}
          onReportarPrecio={setCambiandoPrecio}
          onVaciar={() => {
            carrito.vaciar();
            setViendoPedido(false);
          }}
          onCobrar={() => {
            setViendoPedido(false);
            setCobrando(true);
          }}
          onCerrar={() => setViendoPedido(false)}
        />
      )}

      {eligiendoCantidad && (
        <ModalCantidad
          // Con el precio del ticket, que puede ser temporal.
          producto={enTicket?.producto ?? eligiendoCantidad}
          actual={enTicket}
          onCerrar={() => setEligiendoCantidad(null)}
          onConfirmar={(cantidad, importe) => {
            carrito.fijarCantidad(eligiendoCantidad, cantidad, importe);
            setEligiendoCantidad(null);
          }}
        />
      )}

      {cambiandoPrecio && (
        <ModalPrecio
          enTicket
          producto={cambiandoPrecio}
          onCerrar={() => setCambiandoPrecio(null)}
          onListo={({ mensaje, precio, aprobado }) => {
            const { id } = cambiandoPrecio;
            if (aprobado) setProductos((lista) => lista.map((p) => (p.id === id ? { ...p, precio_venta: precio } : p)));
            carrito.actualizarPrecio(id, precio, !aprobado);
            setCambiandoPrecio(null);
            setAviso(mensaje);
          }}
        />
      )}

      {estadoTurno === "sin-turno" && (
        <ModalAperturaTurno
          nombreUsuario={usuario.nombre}
          fondoSugerido={FONDO_FIJO_SUGERIDO}
          onAbrir={confirmarApertura}
          onCambiarUsuario={cambiarUsuario}
        />
      )}

      {estadoTurno === "error" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-6">
          <div role="alertdialog" className="flex max-w-md flex-col items-center gap-5 rounded-3xl bg-white p-8 text-center shadow-2xl dark:bg-slate-900">
            <p className="text-lg font-medium">No se pudo consultar el turno.</p>
            {errorTurno && <p className="text-sm text-slate-500">{errorTurno}</p>}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={resolverTurno}
                className="touch-target pressable flex items-center gap-2 rounded-2xl bg-slate-900 px-6 text-lg font-medium text-white dark:bg-slate-100 dark:text-slate-900"
              >
                <RefreshCw className="size-5" aria-hidden />
                Reintentar
              </button>
              <button
                type="button"
                onClick={cambiarUsuario}
                className="touch-target pressable rounded-2xl bg-slate-100 px-6 text-lg font-medium dark:bg-slate-800"
              >
                Cambiar usuario
              </button>
            </div>
          </div>
        </div>
      )}

      {cobrando && (
        <ModalCobro total={carrito.total} onCerrar={() => setCobrando(false)} onConfirmar={confirmarVenta} />
      )}

      {registrandoMovimiento && (
        <ModalMovimiento onCerrar={() => setRegistrandoMovimiento(false)} onRegistrar={confirmarMovimiento} />
      )}

      {enCorte && turno && (
        <CorteCaja
          turno={turno}
          cajero={usuario.nombre}
          ciego={!veCifrasDelCorte(usuario.rol)}
          onCancelar={() => setEnCorte(false)}
          onTerminar={terminarCorte}
        />
      )}

      {alertaPrecio && (
        <div
          role="alert"
          className="fixed bottom-44 left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-2xl bg-amber-500 px-5 py-3 text-base font-medium text-amber-950 shadow-xl md:bottom-28 md:px-6 md:py-4 md:text-lg lg:bottom-8"
        >
          <AlertTriangle className="size-6 shrink-0" aria-hidden />
          {alertaPrecio}
        </div>
      )}

      {aviso && !alertaPrecio && (
        <div
          role="status"
          className="fixed bottom-44 left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-2xl bg-slate-900 px-5 py-3 text-base font-medium text-white shadow-xl md:bottom-28 md:px-6 md:py-4 md:text-lg lg:bottom-8"
        >
          <CheckCircle2 className="size-6 text-emerald-400" aria-hidden />
          {aviso}
        </div>
      )}
    </div>
  );
}
