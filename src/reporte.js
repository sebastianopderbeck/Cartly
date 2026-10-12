const ETIQUETAS = {
  mapeado: "OK",
  nuevo: "NUEVO",
  noEncontrado: "NO ENCONTRADO",
  ignorado: "IGNORADO",
  error: "ERROR",
};

const formatearPesos = (valor) => `$${valor.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

const formatearLinea = ({ estado, original, producto, cantidad, mensaje }) =>
  [
    ETIQUETAS[estado].padEnd(14),
    original,
    producto ? ` -> ${producto.nombre} x${cantidad}` : "",
    mensaje ? ` (${mensaje})` : "",
  ].join("");

const contar = (resultados, estado) => resultados.filter((resultado) => resultado.estado === estado).length;

const plural = (cantidad, singular, varios) => `${cantidad} ${cantidad === 1 ? singular : varios}`;

const resumirTildados = (tildados) => {
  if (tildados === undefined) return "";
  if (tildados === null) return "no pude tildar los recordatorios";
  return `${plural(tildados, "tildado", "tildados")} en Recordatorios`;
};

export const armarReporte = (resultados, carrito = [], { simulado = false, tildados } = {}) => {
  const agregados = contar(resultados, "mapeado") + contar(resultados, "nuevo");
  const resumen = [
    simulado
      ? `${plural(agregados, "producto encontrado", "productos encontrados")} (simulación, no toqué el carrito)`
      : `${plural(agregados, "producto", "productos")} en el carrito`,
    contar(resultados, "nuevo") && `${plural(contar(resultados, "nuevo"), "nuevo", "nuevos")} para revisar`,
    contar(resultados, "noEncontrado") && plural(contar(resultados, "noEncontrado"), "no encontrado", "no encontrados"),
    contar(resultados, "error") && `${contar(resultados, "error")} con error`,
    resumirTildados(tildados),
  ]
    .filter(Boolean)
    .join(", ");
  const total = carrito.reduce((suma, item) => suma + (item.total ?? 0), 0);
  const texto = [
    ...resultados.map(formatearLinea),
    "",
    resumen,
    total ? `Total del carrito: ${formatearPesos(total)}` : "",
  ]
    .join("\n")
    .trimEnd();
  return { resumen, texto, total, simulado, resultados, carrito };
};
