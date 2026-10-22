import { leerAjustes } from "../../src/ajustes.js";
import { PERFIL_CHROME, URL_INICIO } from "../../src/constantes.js";
import { llamar } from "../../src/coto.js";
import { abrirChrome, conectarNavegador, paginaDeCoto } from "../../src/navegador.js";
import { esperarHasta } from "../../src/util.js";
import { ErrorApi } from "./http.js";

const DEPENDENCIAS = { abrirChrome, conectarNavegador, paginaDeCoto, llamar, leerAjustes };

export const crearClienteCoto = ({ archivoAjustes, dependencias = {} }) => {
  const usar = { ...DEPENDENCIAS, ...dependencias };
  let conexion = null;
  let paginaPropia = null;
  let preparando = null;

  const conectarChrome = async (chrome) => {
    await usar.abrirChrome(chrome, URL_INICIO);
    const navegador = await usar.conectarNavegador(chrome);
    navegador.on("disconnected", () => {
      conexion = null;
      paginaPropia = null;
    });
    return navegador;
  };

  const obtenerNavegador = (chrome) => {
    conexion ??= conectarChrome(chrome).catch((error) => {
      conexion = null;
      throw error;
    });
    return conexion;
  };

  const tieneClave = async (page, ajustes) =>
    Boolean(ajustes.claveBusqueda) || (await usar.llamar(page, "estado")).claveBusqueda;

  const esperarClave = (page, ajustes, intentos) =>
    esperarHasta(() => tieneClave(page, ajustes), { intentos, intervaloMs: 500 });

  const paginaDisponible = (navegador) =>
    paginaPropia && !paginaPropia.isClosed()
      ? paginaPropia
      : usar.paginaDeCoto(navegador, URL_INICIO, { alFrente: false, navegar: false });

  const abrirPaginaPropia = async (navegador) => {
    const [contexto] = navegador.contexts();
    paginaPropia = await contexto.newPage();
    await paginaPropia.goto(URL_INICIO, { waitUntil: "domcontentloaded" });
    return paginaPropia;
  };

  const prepararPagina = async () => {
    const ajustes = await usar.leerAjustes(archivoAjustes);
    const chrome = { app: ajustes.appChrome, perfil: PERFIL_CHROME, puerto: ajustes.puertoChrome };
    const navegador = await obtenerNavegador(chrome);
    const page = await paginaDisponible(navegador);
    if (await esperarClave(page, ajustes, 6)) return { page, ajustes };
    const propia = await abrirPaginaPropia(navegador);
    if (await esperarClave(propia, ajustes, 30)) return { page: propia, ajustes };
    throw new ErrorApi(502, "No pude leer la clave de búsqueda de Coto. Probá de nuevo en unos segundos.");
  };

  const prepararCompartida = () => {
    preparando ??= prepararPagina().finally(() => {
      preparando = null;
    });
    return preparando;
  };

  const conPagina = async (accion) => {
    try {
      return await accion(await prepararCompartida());
    } catch (error) {
      throw error instanceof ErrorApi ? error : new ErrorApi(502, `No pude hablar con Coto: ${error.message}`);
    }
  };

  return {
    buscar: (texto) =>
      conPagina(({ page, ajustes }) =>
        usar.llamar(page, "buscar", { texto, sucursal: ajustes.sucursal, clave: ajustes.claveBusqueda, limite: 10 }),
      ),
    detalle: (plu) => conPagina(({ page }) => usar.llamar(page, "detalle", { plu })),
    ofertas: ({ grupo, pagina }) =>
      conPagina(({ page, ajustes }) =>
        usar.llamar(page, "ofertas", {
          sucursal: ajustes.sucursal,
          clave: ajustes.claveBusqueda,
          grupo,
          pagina,
          limite: 200,
        }),
      ),
    pedidos: () => conPagina(({ page }) => usar.llamar(page, "pedidos", { cantidad: 50, desde: 0 })),
    detallePedido: (orderId) => conPagina(({ page }) => usar.llamar(page, "detallePedido", { orderId })),
  };
};
