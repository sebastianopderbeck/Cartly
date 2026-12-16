import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import http from "node:http";
import { test } from "node:test";
import { asegurarPanel, panelResponde, plistServidor, urlPanel } from "../src/servidorPanel.js";

const leerPlist = (texto) => JSON.parse(execFileSync("plutil", ["-convert", "json", "-o", "-", "-"], { input: texto }));

const comoPanel = (req, res) => {
  const esAjustes = req.url === "/api/ajustes";
  res.writeHead(esAjustes ? 200 : 404, { "Content-Type": "application/json" });
  res.end(esAjustes ? "{}" : '{"error":"no"}');
};

const otraApp = (req, res) => {
  res.writeHead(404);
  res.end();
};

const servir = (puerto, manejador) =>
  new Promise((resolver) => {
    const servidor = http.createServer(manejador);
    servidor.listen(puerto, "127.0.0.1", () => resolver(servidor));
  });

const cerrar = (servidor) => {
  servidor.closeAllConnections();
  return new Promise((resolver) => servidor.close(resolver));
};

const puertoLibre = async () => {
  const servidor = await servir(0, otraApp);
  const { port } = servidor.address();
  await cerrar(servidor);
  return port;
};

test("arma la URL del panel en 127.0.0.1 con el puerto fijo", () => {
  assert.equal(urlPanel(5273), "http://127.0.0.1:5273/");
});

test("reconoce al panel porque contesta sus ajustes", async (t) => {
  const servidor = await servir(0, comoPanel);
  t.after(() => cerrar(servidor));
  assert.equal(await panelResponde(urlPanel(servidor.address().port)), true);
});

test("no confunde con el panel a otra app que usa el puerto", async (t) => {
  const servidor = await servir(0, otraApp);
  t.after(() => cerrar(servidor));
  assert.equal(await panelResponde(urlPanel(servidor.address().port)), false);
});

test("sabe que el panel no está cuando nadie escucha en el puerto", async () => {
  assert.equal(await panelResponde(urlPanel(await puertoLibre())), false);
});

test("si el panel ya está corriendo no lo vuelve a levantar", async (t) => {
  const servidor = await servir(0, comoPanel);
  t.after(() => cerrar(servidor));
  const arranques = [];
  const listo = await asegurarPanel({
    url: urlPanel(servidor.address().port),
    arrancar: async () => arranques.push("arranque"),
  });
  assert.equal(listo, true);
  assert.deepEqual(arranques, []);
});

test("si el panel no está lo levanta y espera a que conteste", async (t) => {
  const puerto = await puertoLibre();
  const servidores = [];
  t.after(() => Promise.all(servidores.map(cerrar)));
  const listo = await asegurarPanel({
    url: urlPanel(puerto),
    arrancar: async () => {
      setTimeout(async () => servidores.push(await servir(puerto, comoPanel)), 100);
    },
    intervaloMs: 50,
  });
  assert.equal(listo, true);
  assert.equal(servidores.length, 1);
});

test("avisa que no pudo cuando el panel nunca termina de levantar", async () => {
  const listo = await asegurarPanel({
    url: urlPanel(await puertoLibre()),
    arrancar: async () => undefined,
    intentos: 3,
    intervaloMs: 10,
  });
  assert.equal(listo, false);
});

test("arma el agente de launchd que corre el servidor del panel solo cuando se lo piden", () => {
  const plist = leerPlist(plistServidor({ etiqueta: "local.cartly.panel", script: "/repo/scripts/servidor-panel.sh" }));
  assert.deepEqual(plist, {
    Label: "local.cartly.panel",
    ProgramArguments: ["/bin/zsh", "/repo/scripts/servidor-panel.sh"],
    RunAtLoad: false,
    KeepAlive: false,
  });
});

test("escapa la ruta del script para que el plist siga siendo válido", () => {
  const script = "/Users/a & b/<repo>/scripts/servidor-panel.sh";
  const plist = leerPlist(plistServidor({ etiqueta: "local.cartly.panel", script }));
  assert.deepEqual(plist.ProgramArguments, ["/bin/zsh", script]);
});
