import type {
  AgregadoALista,
  Ajustes,
  Corrida,
  DetalleProducto,
  Errores,
  Producto,
  ProductoGuardable,
  Reporte,
  ResultadoBusqueda,
  ResultadoOfertas,
  TipoCorrida,
} from "./tipos";

export class ErrorApi extends Error {
  status: number;
  campos: Errores;

  constructor(status: number, mensaje: string, campos: Errores = {}) {
    super(mensaje);
    this.status = status;
    this.campos = campos;
  }
}

interface CuerpoDeError {
  error?: string;
  campos?: Errores;
}

const SIN_CONEXION = "El panel no responde. ¿Sigue corriendo npm run panel?";

export const aErrorApi = (causa: unknown) =>
  causa instanceof ErrorApi ? causa : new ErrorApi(0, causa instanceof Error ? causa.message : String(causa));

const opcionesPara = (metodo: string, cuerpo: unknown): RequestInit =>
  metodo === "GET"
    ? {}
    : { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo ?? {}) };

const pedir = async <T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> => {
  const respuesta = await fetch(`/api${ruta}`, opcionesPara(metodo, cuerpo)).catch(() => {
    throw new ErrorApi(0, SIN_CONEXION);
  });
  const datos: unknown = await respuesta.json().catch(() => null);
  if (respuesta.ok) return datos as T;
  const { error = "Algo salió mal", campos = {} } = (datos ?? {}) as CuerpoDeError;
  throw new ErrorApi(respuesta.status, error, campos);
};

const codificar = encodeURIComponent;

export const api = {
  productos: () => pedir<Producto[]>("GET", "/productos"),
  guardarProducto: (clave: string, cuerpo: ProductoGuardable) =>
    pedir<Producto>("PUT", `/productos/${codificar(clave)}`, cuerpo),
  borrarProducto: (clave: string) => pedir<null>("DELETE", `/productos/${codificar(clave)}`),
  ajustes: () => pedir<Ajustes>("GET", "/ajustes"),
  guardarAjustes: (ajustes: Ajustes) => pedir<Ajustes>("PUT", "/ajustes", ajustes),
  buscar: (texto: string) => pedir<ResultadoBusqueda[]>("GET", `/buscar?texto=${codificar(texto)}`),
  producto: (referencia: string) => pedir<DetalleProducto>("GET", `/producto?ref=${codificar(referencia)}`),
  iniciarCorrida: (tipo: TipoCorrida) => pedir<Corrida>("POST", "/corridas", { tipo }),
  cancelarCorrida: () => pedir<Corrida>("POST", "/corridas/actual/cancelar"),
  reporte: () => pedir<Reporte | null>("GET", "/reporte"),
  ofertas: () => pedir<ResultadoOfertas | null>("GET", "/ofertas"),
  revisarOfertas: () => pedir<ResultadoOfertas>("POST", "/ofertas/revisar"),
  agregarALista: (plu: string) => pedir<AgregadoALista>("POST", "/ofertas/lista", { plu }),
};
