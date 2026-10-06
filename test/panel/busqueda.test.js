import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { rutasDeBusqueda } from "../../panel/api/busqueda.js";
import { ErrorApi } from "../../panel/api/http.js";
import { levantarRutas } from "./ayudas.js";

const pedidos = { detalle: [] };
const coto = {
  buscar: async (texto) => [{ plu: "00251876", nombre: `Resultado de ${texto}`, precio: 1500, pesable: false }],
  detalle: async (plu) => {
    pedidos.detalle.push(plu);
    return plu === "00566998" ? { plu, nombre: "Shampoo ELVIVE", precio: 11990.99, pesable: false } : null;
  },
};
const corridas = {
  ocupada: false,
  asegurarLibre() {
    if (this.ocupada) throw new ErrorApi(409, "Hay una corrida en curso");
  },
};

let servidor;

before(async () => {
  servidor = await levantarRutas(rutasDeBusqueda({ coto, corridas }));
});

after(() => servidor.cerrar());

beforeEach(() => {
  corridas.ocupada = false;
  pedidos.detalle = [];
});

test("busca en Coto con el texto recortado", async () => {
  const { status, datos } = await servidor.pedir("GET", `/api/buscar?texto=${encodeURIComponent("  leche ")}`);
  assert.equal(status, 200);
  assert.equal(datos[0].nombre, "Resultado de leche");
  assert.equal((await servidor.pedir("GET", "/api/buscar?texto=%20")).status, 400);
});

test("resuelve un link o PLU y completa con null si Coto no lo conoce", async () => {
  const link = "https://www.coto.com.ar/productos/shampoo/_/R-00566998-00566998-200";
  assert.deepEqual((await servidor.pedir("GET", `/api/producto?ref=${encodeURIComponent(link)}`)).datos, {
    plu: "00566998",
    nombre: "Shampoo ELVIVE",
    precio: 11990.99,
    pesable: false,
  });
  assert.deepEqual((await servidor.pedir("GET", "/api/producto?ref=1")).datos, {
    plu: "00000001",
    nombre: null,
    precio: null,
    pesable: false,
  });
  assert.deepEqual(pedidos.detalle, ["00566998", "00000001"]);
  assert.equal((await servidor.pedir("GET", "/api/producto?ref=leche")).status, 400);
});

test("no busca mientras corre sugerir o start", async () => {
  corridas.ocupada = true;
  assert.equal((await servidor.pedir("GET", "/api/buscar?texto=leche")).status, 409);
  assert.equal((await servidor.pedir("GET", "/api/producto?ref=566998")).status, 409);
});
