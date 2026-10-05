// Convierte las líneas de la lista de Recordatorios en ítems { nombre, clave, cantidad }.
// Cantidades soportadas: "Yogur x4", "Banana x 1,5" (kg en pesables) y "2 Leche".
// "Coca Cola x 2,25 L" o "Yerba 500 g" no se toman como cantidad.

const UNIDADES = "(?:l|lt|lts|ml|cc|g|gr|grs|kg|kgs|kilo|kilos)";
const CANTIDAD_CON_X = new RegExp(`(?:^|\\s)x\\s?(\\d+(?:[.,]\\d+)?)(?!\\s?${UNIDADES}\\b)(?=\\s|$)`, "i");
const CANTIDAD_AL_INICIO = /^(\d+)\s+(?=\D)/;
const VINETAS = /^[-*•·\s]+/;

export const normalizar = (texto) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const extraerCantidad = (texto) => {
  const conX = texto.match(CANTIDAD_CON_X);
  if (conX) return { cantidad: Number(conX[1].replace(",", ".")), resto: texto.replace(conX[0], " ") };
  const alInicio = texto.match(CANTIDAD_AL_INICIO);
  if (alInicio) return { cantidad: Number(alInicio[1]), resto: texto.slice(alInicio[0].length) };
  return { cantidad: null, resto: texto };
};

export const parsearLinea = (linea) => {
  const original = linea.replace(VINETAS, "").trim();
  const { cantidad, resto } = extraerCantidad(original);
  const nombre = resto.replace(/\s+/g, " ").trim();
  return { original, nombre, clave: normalizar(nombre), cantidad };
};

export const parsearLista = (texto) =>
  texto
    .split(/\r?\n/)
    .map(parsearLinea)
    .filter((item) => item.clave);
