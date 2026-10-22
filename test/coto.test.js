import assert from "node:assert/strict";
import { test } from "node:test";
import { instalarApiCoto } from "../src/coto.js";

const apiDeLaPagina = (t, respuesta) => {
  globalThis.window = {};
  globalThis.sessionStorage = { getItem: () => JSON.stringify({ sitio: "sesion" }) };
  t.mock.method(globalThis, "fetch", async () => ({ json: async () => respuesta }));
  t.after(() => {
    delete globalThis.window;
    delete globalThis.sessionStorage;
  });
  instalarApiCoto();
  return globalThis.window.__cotoAuto;
};

test("el detalle de un pedido devuelve sus productos", async (t) => {
  const productos = { domicilio: { Frescos: [] } };
  const api = apiDeLaPagina(t, { datosPedidosOut: { dtoDetallePedidos: [{ productos }] } });
  assert.deepEqual(await api.detallePedido({ orderId: "1000000001" }), productos);
});

test("un detalle sin productos queda vacío", async (t) => {
  const api = apiDeLaPagina(t, { datosPedidosOut: { dtoDetallePedidos: [{}] } });
  assert.deepEqual(await api.detallePedido({ orderId: "1000000001" }), {});
});

test("si Coto no devuelve el detalle de un pedido, falla con su mensaje", async (t) => {
  const api = apiDeLaPagina(t, { codigoError: "2", mensajeError: "Debe estar logueado para acceder a este recurso" });
  await assert.rejects(api.detallePedido({ orderId: "1000000001" }), {
    message: "Debe estar logueado para acceder a este recurso",
  });
});

test("si Coto no devuelve el detalle ni un mensaje, falla igual", async (t) => {
  const api = apiDeLaPagina(t, { datosPedidosOut: { dtoDetallePedidos: [] } });
  await assert.rejects(api.detallePedido({ orderId: "1000000001" }), {
    message: "Coto no devolvió el detalle del pedido",
  });
});
