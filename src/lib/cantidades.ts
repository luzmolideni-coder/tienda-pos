import { redondear } from "@/lib/format";
import type { ItemCarrito, Producto } from "@/types/pos";

/** A gramos: la base guarda la cantidad con 3 decimales. También limpia errores de punto flotante. */
export function redondearCantidad(cantidad: number): number {
  return Math.round(cantidad * 1000) / 1000;
}

/** 3 → "3" · 0.25 → "250 g" · 1.25 → "1.25 kg". Una fracción siempre es peso. */
export function formatCantidad(cantidad: number): string {
  const c = redondearCantidad(cantidad);
  if (Number.isInteger(c)) return String(c);
  return c < 1 ? `${Math.round(c * 1000)} g` : `${c} kg`;
}

/** "3 × Coca-Cola 600ml" · "250 g de Jamon" */
export function describirPartida(cantidad: number, nombre: string): string {
  return Number.isInteger(cantidad) ? `${cantidad} × ${nombre}` : `${formatCantidad(cantidad)} de ${nombre}`;
}

/** Lo que se cobra por el renglón: el monto pedido por el cliente o cantidad × precio. */
export function importeDe({ producto, cantidad, importe }: ItemCarrito): number {
  return importe ?? redondear(producto.precio_venta * cantidad);
}

/** Productos con "granel" en el nombre: al agregarlos se pregunta peso o monto. */
export function esGranel(producto: Producto): boolean {
  return /\bgranel\b/i.test(producto.nombre);
}
