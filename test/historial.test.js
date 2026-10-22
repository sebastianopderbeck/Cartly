import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import {
  HISTORIAL_VACIO,
  aListaDePedidos,
  aProductosDePedido,
  actualizarHistorial,
  contarCompras,
  guardarHistorial,
  leerHistorial,
  pedidosParaBajar,
} from "../src/historial.js";
import { carpetaTemporal } from "./panel/ayudas.js";

const fixture = async (nombre) => JSON.parse(await readFile(new URL(`./fixtures/${nombre}`, import.meta.url), "utf8"));
const AHORA = new Date("2026-10-22T12:00:00Z");

test("lee la lista de pedidos y si hay sesión", async () => {
  const { disponible, pedidos } = aListaDePedidos(await fixture("coto-pedidos.json"));
  assert.equal(disponible, true);
  assert.deepEqual(pedidos[0], { id: "1000000001", fecha: "2026-10-19T17:58:14.706Z", estado: "Entregado" });
  assert.deepEqual(aListaDePedidos(await fixture("coto-pedidos-sin-sesion.json")), { disponible: false, pedidos: [] });
});

test("saca PLU, nombre y cantidad de todos los tipos de entrega y categorías", async () => {
  const detalle = await fixture("coto-pedido-detalle.json");
  const conRetiro = { ...detalle, retiro: { Bebidas: detalle.domicilio["Almacén"].slice(0, 1) } };
  const productos = aProductosDePedido(conRetiro);
  assert.equal(productos.length, 6);
  assert.deepEqual(productos.find(({ plu }) => plu === "00042214"), {
    plu: "00042214",
    nombre: "Suprema Sin Piel X Kg Congelado",
    cantidad: 1.8,
  });
  assert.deepEqual(aProductosDePedido(null), []);
});

test("baja solo los pedidos que faltan o son de los últimos 14 días", async () => {
  const { pedidos } = aListaDePedidos(await fixture("coto-pedidos.json"));
  const guardado = { actualizado: null, pedidos: { 1000000001: {}, 1000000002: {}, 1000000003: {} } };
  assert.deepEqual(pedidosParaBajar(pedidos, guardado, AHORA), ["1000000001", "1000000002", "1000000004", "1000000005"]);
  assert.deepEqual(pedidosParaBajar(pedidos, HISTORIAL_VACIO, AHORA).length, 5);
});

test("cuenta en cuántos pedidos aparece cada PLU, sin los cancelados", () => {
  const historial = {
    actualizado: null,
    pedidos: {
      a: { fecha: "", estado: "Entregado", productos: [{ plu: "00000446", nombre: "Banana", cantidad: 1 }] },
      b: { fecha: "", estado: "Realizado", productos: [{ plu: "00000446", nombre: "Banana", cantidad: 2 }] },
      c: { fecha: "", estado: "Cancelado", productos: [{ plu: "00000446", nombre: "Banana", cantidad: 1 }] },
      d: { fecha: "", estado: "Pedido Anulado", productos: [{ plu: "00000684", nombre: "Tomate", cantidad: 1 }] },
    },
  };
  assert.deepEqual(contarCompras(historial), { "00000446": 2 });
});

test("actualiza de a tandas, guarda a medida que avanza y conserva lo bajado si falla", async () => {
  const { pedidos } = aListaDePedidos(await fixture("coto-pedidos.json"));
  const detalle = await fixture("coto-pedido-detalle.json");
  const guardados = [];
  const bajarDetalle = async (id) => {
    if (id === "1000000005") throw new Error("Coto no responde");
    return aProductosDePedido(detalle);
  };
  await assert.rejects(
    actualizarHistorial({
      historial: HISTORIAL_VACIO,
      lista: pedidos,
      bajarDetalle,
      guardar: async (historial) => guardados.push(historial),
      ahora: AHORA,
      paralelo: 2,
    }),
    /Coto no responde/,
  );
  const ultimo = guardados.at(-1);
  assert.deepEqual(Object.keys(ultimo.pedidos).sort(), ["1000000001", "1000000002", "1000000003", "1000000004"]);
  assert.equal(ultimo.pedidos["1000000001"].estado, "Entregado");
  assert.equal(ultimo.pedidos["1000000001"].productos.length, 5);
});

test("al terminar marca la fecha de actualización", async () => {
  const { pedidos } = aListaDePedidos(await fixture("coto-pedidos.json"));
  const historial = await actualizarHistorial({
    historial: HISTORIAL_VACIO,
    lista: pedidos,
    bajarDetalle: async () => [],
    guardar: async () => undefined,
    ahora: AHORA,
  });
  assert.equal(historial.actualizado, AHORA.toISOString());
  assert.equal(Object.keys(historial.pedidos).length, 5);
});

test("lee el historial vacío si no hay archivo y lo guarda como JSON", async () => {
  const archivo = path.join(await carpetaTemporal(), "data", "historial-coto.json");
  assert.deepEqual(await leerHistorial(archivo), HISTORIAL_VACIO);
  await guardarHistorial(archivo, { actualizado: "x", pedidos: {} });
  assert.deepEqual(await leerHistorial(archivo), { actualizado: "x", pedidos: {} });
});

test("guarda el historial en un archivo nuevo que reemplaza al anterior", async () => {
  const carpeta = path.join(await carpetaTemporal(), "data");
  const archivo = path.join(carpeta, "historial-coto.json");
  await guardarHistorial(archivo, HISTORIAL_VACIO);
  const { ino } = await stat(archivo);
  await guardarHistorial(archivo, { actualizado: "x", pedidos: {} });
  assert.notEqual((await stat(archivo)).ino, ino);
  assert.deepEqual(await readdir(carpeta), ["historial-coto.json"]);
  assert.deepEqual(await leerHistorial(archivo), { actualizado: "x", pedidos: {} });
});
