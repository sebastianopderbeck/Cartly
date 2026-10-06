import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ErrorApi } from "../../panel/api/http.js";
import { levantarRutas } from "./ayudas.js";

const rutas = [
  {
    metodo: "GET",
    patron: "/api/eco/:nombre",
    manejar: ({ parametros, consulta }) => ({ nombre: parametros.nombre, q: consulta.get("q") }),
  },
  {
    metodo: "POST",
    patron: "/api/eco",
    manejar: ({ cuerpo, res }) => {
      res.statusCode = 202;
      return cuerpo;
    },
  },
  {
    metodo: "GET",
    patron: "/api/ocupado",
    manejar: () => {
      throw new ErrorApi(409, "Ocupado", { campo: "x" });
    },
  },
  {
    metodo: "GET",
    patron: "/api/explota",
    manejar: () => {
      throw new Error("boom");
    },
  },
];

let servidor;

before(async () => {
  servidor = await levantarRutas(rutas);
});

after(() => servidor.cerrar());

test("decodifica parámetros, incluso barras y espacios, y lee la consulta", async () => {
  const { status, datos } = await servidor.pedir("GET", "/api/eco/1%2F2%20kg?q=leche");
  assert.equal(status, 200);
  assert.deepEqual(datos, { nombre: "1/2 kg", q: "leche" });
});

test("responde con el status que fija el handler", async () => {
  assert.deepEqual(await servidor.pedir("POST", "/api/eco", { a: 1 }), { status: 202, datos: { a: 1 } });
});

test("404 para rutas desconocidas bajo /api y siguiente() para el resto", async () => {
  const { status, datos } = await servidor.pedir("GET", "/api/nada");
  assert.equal(status, 404);
  assert.match(datos.error, /No existe GET \/api\/nada/);
  assert.equal((await fetch(`${servidor.base}/index.html`)).status, 418);
});

test("ErrorApi usa su status y campos; cualquier otro error da 500", async () => {
  assert.deepEqual(await servidor.pedir("GET", "/api/ocupado"), {
    status: 409,
    datos: { error: "Ocupado", campos: { campo: "x" } },
  });
  assert.deepEqual(await servidor.pedir("GET", "/api/explota"), { status: 500, datos: { error: "boom" } });
});

test("rechaza pedidos que modifican si no vienen del panel o no son JSON", async () => {
  const ajeno = await fetch(`${servidor.base}/api/eco`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://malo.example" },
    body: "{}",
  });
  assert.equal(ajeno.status, 403);
  const sinJson = await fetch(`${servidor.base}/api/eco`, {
    method: "POST",
    headers: { "Content-Type": "text/plain", Origin: servidor.base },
    body: "{}",
  });
  assert.equal(sinJson.status, 403);
});

test("rechaza cuerpos que no son un objeto JSON", async () => {
  const respuesta = await fetch(`${servidor.base}/api/eco`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: servidor.base },
    body: "[1, 2]",
  });
  assert.equal(respuesta.status, 400);
});
