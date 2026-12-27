const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export function formatMXN(monto: number): string {
  return mxn.format(monto);
}

/** Redondea a centavos para evitar errores de punto flotante (0.1 + 0.2). */
export function redondear(monto: number): number {
  return Math.round(monto * 100) / 100;
}

/** "3:40 p.m." */
export const hora = new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit", hour12: true });

/** "18.50" o "18,50" → 18.5. null si no es un precio (p. ej. un código leído en este campo). */
export function precioDeTexto(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (!/^(\d{1,5}(\.\d{0,2})?|\.\d{1,2})$/.test(limpio)) return null;
  const precio = Number(limpio);
  return precio > 0 ? precio : null;
}
