import { ErrorApi, leerCuerpo, responderJson } from "./http.js";

const MODIFICAN = new Set(["POST", "PUT", "DELETE"]);

const compilar = ({ metodo, patron, manejar }) => ({
  metodo,
  manejar,
  regex: new RegExp(`^${patron.replace(/:\w+/g, "([^/]+)")}$`),
  nombres: [...patron.matchAll(/:(\w+)/g)].map(([, nombre]) => nombre),
});

const decodificar = (valor) => {
  try {
    return decodeURIComponent(valor);
  } catch {
    throw new ErrorApi(400, "La ruta tiene caracteres inválidos");
  }
};

const leerParametros = ({ regex, nombres }, ruta) => {
  const valores = ruta.match(regex).slice(1).map(decodificar);
  return Object.fromEntries(nombres.map((nombre, posicion) => [nombre, valores[posicion]]));
};

const verificarOrigen = (req) => {
  const esJson = (req.headers["content-type"] ?? "").startsWith("application/json");
  const mismoOrigen = req.headers.origin === `http://${req.headers.host}`;
  if (!esJson || !mismoOrigen) throw new ErrorApi(403, "Pedido rechazado: solo se acepta desde el panel");
};

const responderError = (res, error) => {
  if (res.headersSent) return res.end();
  const status = error instanceof ErrorApi ? error.status : 500;
  return responderJson(res, status, { error: error.message, ...(error.campos && { campos: error.campos }) });
};

export const crearRouter = (rutas) => {
  const compiladas = rutas.map(compilar);
  return async (req, res, siguiente) => {
    const { pathname, searchParams } = new URL(req.url, "http://panel");
    if (!pathname.startsWith("/api/")) return siguiente();
    try {
      const ruta = compiladas.find(({ metodo, regex }) => metodo === req.method && regex.test(pathname));
      if (!ruta) throw new ErrorApi(404, `No existe ${req.method} ${pathname}`);
      const modifica = MODIFICAN.has(req.method);
      if (modifica) verificarOrigen(req);
      const cuerpo = modifica ? await leerCuerpo(req) : undefined;
      const resultado = await ruta.manejar({
        parametros: leerParametros(ruta, pathname),
        consulta: searchParams,
        cuerpo,
        req,
        res,
      });
      if (!res.headersSent) responderJson(res, res.statusCode, resultado ?? null);
    } catch (error) {
      responderError(res, error);
    }
  };
};
