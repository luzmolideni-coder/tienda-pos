/** Largo máximo de una pregunta (se valida en la pantalla y en el servidor). */
export const LARGO_MAXIMO_PREGUNTA = 300;

/** Preguntas frecuentes con respuesta fija: contestan al instante, sin gastar IA y aunque ésta falle. */
export const PREGUNTAS_RAPIDAS = [
  {
    pregunta: "¿Cómo cobro con escáner?",
    respuesta:
      "1. En Vender, toca el botón negro de código de barras, junto al buscador.\n2. Pon el código dentro del recuadro; sale un aviso verde al agregarlo.\n3. Cierra con la X y toca Cobrar (en celular, primero Ver ticket).\n4. Elige la forma de pago y toca Confirmar venta.",
  },
  {
    pregunta: "No encuentro un producto",
    respuesta:
      "1. Escribe solo una parte del nombre en el buscador de Vender, por ejemplo “coca”.\n2. Si no sale, escanea el código o escríbelo.\n3. Si dice “Sin precio”, no se puede cobrar: pide a Dirección que le asigne uno.\n4. Si de plano no aparece, toca “Dar de alta producto rápido”, pon nombre y precio, y ya lo puedes cobrar.",
  },
  {
    pregunta: "¿Cómo hago el corte?",
    respuesta:
      "1. Toca Corte y cuenta todo el efectivo de la caja.\n2. Escribe el total contado en el teclado.\n3. Toca Cerrar turno y tócalo otra vez para confirmar.\n4. Imprime o descarga el comprobante y toca Terminar y salir.",
  },
];

/** Manual que recibe la IA. Si cambia una pantalla, hay que actualizarlo aquí. */
export const MANUAL_POS = `
ENTRAR: escribir el PIN y tocar el botón verde. Para salir: "Cambiar usuario" (en celular está en "Más").
ABRIR TURNO: si no hay turno abierto, al entrar a Vender aparece "Apertura de turno". Se revisa el fondo de caja (normalmente $350) y se toca "Abrir turno". Sin turno no se puede cobrar.
BUSCAR: en Vender, escribir parte del nombre o el código en el buscador. Sin escribir nada solo se ven los favoritos.
ESCANEAR: botón negro de código de barras junto al buscador. El código va dentro del recuadro, cerca y con buena luz. La cámara sigue abierta para varios productos; para sumar otra pieza igual se retira 2 segundos y se vuelve a mostrar. Si no enfoca, se escribe el código abajo. La primera vez hay que permitir el uso de la cámara.
A GRANEL: al tocar un producto con "granel" en el nombre, o el número entre − y + de cualquier producto del ticket, se elige "Por peso o piezas" (gramos, kilos o piezas) o "Por monto ($)", por ejemplo $20, y la app calcula el peso. El precio del producto debe ser por kilo.
TICKET: con + y − se cambia la cantidad y "Vaciar" quita todo. En celular se abre con la barra verde "Ver ticket".
COBRAR: tocar "Cobrar", elegir Efectivo, Tarjeta o Transferencia. En efectivo se tocan los billetes recibidos (o "Pago exacto") y se ve el cambio. Terminar con "Confirmar venta".
PRODUCTO NUEVO: si no existe, tocar "Dar de alta producto rápido" (en Vender, o en el aviso "Código no encontrado" del escáner), escribir código (si tiene), nombre y precio de venta, y "Guardar y agregar". Queda en el ticket listo para cobrar. Si dice que ya existe, buscarlo por nombre.
SIN PRECIO: un producto "Sin precio" no se puede cobrar; Dirección debe asignarle precio.
CAJA: el botón "Caja" en Vender registra entradas de efectivo, pagos a proveedor y gastos.
CORTE: tocar "Corte", contar el efectivo, escribir el total, tocar "Cerrar turno" dos veces, imprimir o descargar el comprobante y "Terminar y salir".
VENTAS DEL TURNO: en "Corte", pestaña "Ventas del turno", se ve cada venta. Para corregir la forma de pago: tocar la venta, "Cambiar método de pago", elegir la correcta y confirmar. Solo se puede con el turno abierto.
PRECIO EQUIVOCADO: en Vender, tocar el precio del producto en el ticket, escribir el correcto y "Usar en este ticket"; esa venta ya se cobra así y Dirección recibe el aviso. También en Inventario: elegir el producto, "Reportar cambio de precio" y "Enviar a Dirección". El precio de la tienda no cambia hasta que Dirección lo apruebe.
NOMBRE EQUIVOCADO: en Inventario, elegir el producto, "Editar nombre", escribir el correcto y "Enviar a Dirección". El nombre no cambia hasta que Dirección lo apruebe. No se puede usar un nombre que ya tenga otro producto.
INVENTARIO: buscar o escanear el producto, escribir las piezas contadas y "Guardar conteo". Si dice "Código provisional", se puede escanear el código real ahí mismo.
PEDIDOS: elegir proveedor, poner piezas y "Enviar pedido"; Dirección lo aprueba.
COMPRAS: al llegar mercancía, cargar el pedido aprobado o capturar el ticket, revisar piezas y costos y "Confirmar recepción" dos veces.
NO EXISTE en el sistema: cancelar o devolver una venta ya confirmada, dar descuentos. En esos casos hay que avisar a Dirección.
`.trim();
