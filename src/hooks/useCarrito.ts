"use client";

import { useCallback, useMemo, useState } from "react";
import { importeDe, redondearCantidad } from "@/lib/cantidades";
import { redondear } from "@/lib/format";
import type { ItemCarrito, Producto } from "@/types/pos";

/** Suma o resta unidades enteras; si el renglón tenía un monto exacto, lo ajusta igual. */
function sumar(i: ItemCarrito, delta: number): ItemCarrito {
  return {
    ...i,
    cantidad: redondearCantidad(i.cantidad + delta),
    importe: i.importe === undefined ? undefined : redondear(i.importe + delta * i.producto.precio_venta),
  };
}

export function useCarrito() {
  const [items, setItems] = useState<ItemCarrito[]>([]);

  const agregar = useCallback((producto: Producto) => {
    setItems((actual) => {
      const existente = actual.find((i) => i.producto.id === producto.id);
      if (existente) {
        return actual.map((i) => (i === existente ? sumar(i, 1) : i));
      }
      return [...actual, { producto, cantidad: 1 }];
    });
  }, []);

  /** Suma o resta unidades; al llegar a 0 la partida se elimina. */
  const cambiarCantidad = useCallback((productoId: Producto["id"], delta: number) => {
    setItems((actual) =>
      actual
        .map((i) => (i.producto.id === productoId ? sumar(i, delta) : i))
        .filter((i) => i.cantidad > 0),
    );
  }, []);

  /** Deja el producto con esa cantidad exacta (lo agrega si no está). importe: venta por monto. */
  const fijarCantidad = useCallback((producto: Producto, cantidad: number, importe?: number) => {
    setItems((actual) =>
      actual.some((i) => i.producto.id === producto.id)
        ? actual.map((i) => (i.producto.id === producto.id ? { ...i, cantidad, importe } : i))
        : [...actual, { producto, cantidad, importe }],
    );
  }, []);

  const quitar = useCallback((productoId: Producto["id"]) => {
    setItems((actual) => actual.filter((i) => i.producto.id !== productoId));
  }, []);

  /**
   * Cambia el precio de un renglón del ticket. Temporal: solo vale para esta venta y conserva el del
   * catálogo; si no, es el nuevo precio del producto (lo editó ADMIN).
   */
  const actualizarPrecio = useCallback((productoId: Producto["id"], precio: number, temporal: boolean) => {
    setItems((actual) =>
      actual.map((i) =>
        i.producto.id === productoId
          ? {
              ...i,
              producto: { ...i.producto, precio_venta: precio },
              // Si pidió un monto, se le sigue cobrando ese monto y cambia el peso.
              cantidad: i.importe === undefined ? i.cantidad : redondearCantidad(i.importe / precio) || i.cantidad,
              precioCatalogo: temporal ? (i.precioCatalogo ?? i.producto.precio_venta) : undefined,
            }
          : i,
      ),
    );
  }, []);

  const vaciar = useCallback(() => setItems([]), []);

  const total = useMemo(
    () => redondear(items.reduce((suma, i) => suma + importeDe(i), 0)),
    [items],
  );
  // Un renglón a granel cuenta como 1.
  const piezas = useMemo(() => items.reduce((suma, i) => suma + (Number.isInteger(i.cantidad) ? i.cantidad : 1), 0), [items]);

  return { items, agregar, cambiarCantidad, fijarCantidad, quitar, actualizarPrecio, vaciar, total, piezas };
}
