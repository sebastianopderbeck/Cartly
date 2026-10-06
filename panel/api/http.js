export class ErrorApi extends Error {
  constructor(status, mensaje, campos) {
    super(mensaje);
    this.status = status;
    this.campos = campos;
  }
}

export const responderJson = (res, status, datos) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(datos));
};

const parsear = (texto) => {
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
};

const esObjeto = (valor) => typeof valor === "object" && valor !== null && !Array.isArray(valor);

export const leerCuerpo = async (req) => {
  const partes = [];
  for await (const parte of req) partes.push(parte);
  const texto = Buffer.concat(partes).toString("utf8");
  if (!texto) return {};
  const datos = parsear(texto);
  if (!esObjeto(datos)) throw new ErrorApi(400, "El cuerpo tiene que ser un objeto JSON");
  return datos;
};
