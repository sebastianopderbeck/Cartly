import assert from "node:assert/strict";
import { test } from "node:test";
import { crearClienteCoto } from "../../panel/api/coto.js";
import { AJUSTES_POR_DEFECTO } from "../../src/ajustes.js";
import { esperar } from "../../src/util.js";

const crearFalsos = ({ fallarAlAbrir = 0 } = {}) => {
  const registro = { aperturas: 0, busquedas: [], llamadas: [], alDesconectar: null };
  let fallas = fallarAlAbrir;
  const navegador = {
    on: (evento, avisar) => {
      if (evento === "disconnected") registro.alDesconectar = avisar;
    },
  };
  const pagina = { goto: async () => undefined };
  const dependencias = {
    leerAjustes: async () => ({ ...AJUSTES_POR_DEFECTO }),
    abrirChrome: async () => {
      registro.aperturas += 1;
      await esperar(20);
      if (fallas > 0) {
        fallas -= 1;
        throw new Error("Chrome no abrió");
      }
    },
    conectarNavegador: async () => navegador,
    paginaDeCoto: async () => pagina,
    llamar: async (page, metodo, argumentos) => {
      if (metodo === "estado") return { sesion: true, claveBusqueda: true };
      registro.llamadas.push({ metodo, argumentos });
      if (metodo === "ofertas") return { total: 0, resultados: [] };
      if (metodo === "pedidos") return { codigoError: "0", datosPedidosOut: [] };
      if (metodo === "detallePedido") return null;
      if (metodo === "detalle") return argumentos.plu === "00566998" ? { plu: argumentos.plu, nombre: "Shampoo", precio: 1, pesable: false } : null;
      registro.busquedas.push(argumentos);
      return [{ plu: "00000001", nombre: argumentos.texto, precio: 10, pesable: false }];
    },
  };
  return { registro, coto: crearClienteCoto({ archivoAjustes: "no-se-usa.json", dependencias }) };
};

test("comparte una sola apertura de Chrome entre búsquedas simultáneas", async () => {
  const { registro, coto } = crearFalsos();
  const [leche, pan] = await Promise.all([coto.buscar("leche"), coto.buscar("pan")]);
  assert.equal(registro.aperturas, 1);
  assert.equal(leche[0].nombre, "leche");
  assert.equal(pan[0].nombre, "pan");
});

test("pasa la sucursal, la clave de los ajustes y un límite de 10", async () => {
  const { registro, coto } = crearFalsos();
  await coto.buscar("yerba");
  assert.deepEqual(registro.busquedas, [{ texto: "yerba", sucursal: "090", clave: null, limite: 10 }]);
});

test("si Chrome falla responde 502 y la próxima vez lo vuelve a intentar", async () => {
  const { registro, coto } = crearFalsos({ fallarAlAbrir: 1 });
  await assert.rejects(coto.buscar("leche"), { status: 502 });
  assert.equal((await coto.buscar("leche")).length, 1);
  assert.equal(registro.aperturas, 2);
});

test("si se desconecta, la próxima búsqueda vuelve a conectar", async () => {
  const { registro, coto } = crearFalsos();
  await coto.buscar("leche");
  registro.alDesconectar();
  await coto.buscar("leche");
  assert.equal(registro.aperturas, 2);
});

test("trae el detalle de un PLU o null si Coto no lo conoce", async () => {
  const { coto } = crearFalsos();
  assert.equal((await coto.detalle("00566998")).nombre, "Shampoo");
  assert.equal(await coto.detalle("00000001"), null);
});

test("pide ofertas, pedidos y detalle con los parámetros de Coto", async () => {
  const { registro, coto } = crearFalsos();
  await coto.ofertas({ grupo: "catv00001254", pagina: 2 });
  await coto.pedidos();
  await coto.detallePedido("1000000001");
  assert.deepEqual(registro.llamadas.filter(({ metodo }) => ["ofertas", "pedidos", "detallePedido"].includes(metodo)), [
    { metodo: "ofertas", argumentos: { sucursal: "090", clave: null, grupo: "catv00001254", pagina: 2, limite: 200 } },
    { metodo: "pedidos", argumentos: { cantidad: 50, desde: 0 } },
    { metodo: "detallePedido", argumentos: { orderId: "1000000001" } },
  ]);
});

test("si la pestaña de Coto no tiene clave, usa una pestaña propia en vez de navegar la del usuario", async () => {
  const navegaciones = [];
  const pestanaUsuario = { nombre: "usuario", goto: async () => navegaciones.push("usuario"), isClosed: () => false };
  const pestanaPropia = { nombre: "propia", goto: async () => navegaciones.push("propia"), isClosed: () => false };
  let pestanasNuevas = 0;
  const navegador = {
    on: () => undefined,
    contexts: () => [
      {
        newPage: async () => {
          pestanasNuevas += 1;
          return pestanaPropia;
        },
      },
    ],
  };
  const coto = crearClienteCoto({
    archivoAjustes: "no-se-usa.json",
    dependencias: {
      leerAjustes: async () => ({ ...AJUSTES_POR_DEFECTO }),
      abrirChrome: async () => undefined,
      conectarNavegador: async () => navegador,
      paginaDeCoto: async () => pestanaUsuario,
      llamar: async (page, metodo) =>
        metodo === "estado"
          ? { sesion: true, claveBusqueda: page === pestanaPropia }
          : [{ plu: "00000001", nombre: page.nombre, precio: 1, pesable: false }],
    },
  });
  assert.equal((await coto.buscar("leche"))[0].nombre, "propia");
  assert.equal((await coto.buscar("pan"))[0].nombre, "propia");
  assert.deepEqual(navegaciones, ["propia"]);
  assert.equal(pestanasNuevas, 1);
});

test("seis pedidos de ofertas simultáneos sin pestaña de Coto abren una sola pestaña", async () => {
  const pestanas = [];
  const contexto = {
    pages: () => pestanas,
    newPage: async () => {
      await esperar(10);
      let direccion = "about:blank";
      const pestana = {
        url: () => direccion,
        goto: async (url) => {
          direccion = url;
        },
        isClosed: () => false,
      };
      pestanas.push(pestana);
      return pestana;
    },
  };
  const coto = crearClienteCoto({
    archivoAjustes: "no-se-usa.json",
    dependencias: {
      leerAjustes: async () => ({ ...AJUSTES_POR_DEFECTO }),
      abrirChrome: async () => undefined,
      conectarNavegador: async () => ({ on: () => undefined, contexts: () => [contexto] }),
      llamar: async (page, metodo) =>
        metodo === "estado" ? { sesion: true, claveBusqueda: true } : { total: 0, resultados: [] },
    },
  });
  const grupos = ["a", "b", "c", "d", "e", "f"];
  await Promise.all(grupos.map((grupo) => coto.ofertas({ grupo, pagina: 1 })));
  await coto.ofertas({ grupo: "a", pagina: 2 });
  assert.equal(pestanas.length, 1);
});
