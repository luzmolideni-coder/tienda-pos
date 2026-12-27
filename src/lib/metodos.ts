import { ArrowRightLeft, Banknote, CreditCard } from "lucide-react";
import type { MetodoPago } from "@/types/pos";

export const METODOS: { valor: MetodoPago; etiqueta: string; Icono: typeof Banknote }[] = [
  { valor: "efectivo", etiqueta: "Efectivo", Icono: Banknote },
  { valor: "tarjeta", etiqueta: "Tarjeta", Icono: CreditCard },
  { valor: "transferencia", etiqueta: "Transferencia", Icono: ArrowRightLeft },
];

export function etiquetaMetodo(metodo: string): string {
  return METODOS.find((m) => m.valor === metodo)?.etiqueta ?? metodo;
}
