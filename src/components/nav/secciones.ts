import { ClipboardList, Landmark, PackageCheck, ScanBarcode, ShoppingCart } from "lucide-react";
import { esAdmin } from "@/lib/roles";

export const SECCIONES = [
  { href: "/", etiqueta: "Vender", Icono: ShoppingCart, soloAdmin: false },
  { href: "/operacion/pedidos", etiqueta: "Pedidos", Icono: ClipboardList, soloAdmin: false },
  { href: "/operacion/compras", etiqueta: "Compras", Icono: PackageCheck, soloAdmin: false },
  { href: "/operacion/inventario", etiqueta: "Inventario", Icono: ScanBarcode, soloAdmin: false },
  { href: "/direccion", etiqueta: "Dirección", Icono: Landmark, soloAdmin: true },
];

export function seccionesPara(rol: string | undefined) {
  return SECCIONES.filter((s) => !s.soloAdmin || (rol !== undefined && esAdmin(rol)));
}

export function esActiva(href: string, ruta: string): boolean {
  return href === "/" ? ruta === "/" : ruta.startsWith(href);
}

/** La barra inferior pide abrir el corte de caja; la pantalla de Venta lo escucha. */
export const EVENTO_ABRIR_CORTE = "pos:abrir-corte";
/** Si se pide el corte desde otra pantalla, se llega a Venta con este parámetro. */
export const PARAMETRO_CORTE = "corte";
