import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { access, constants, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { RAIZ } from "../src/constantes.js";

const ejecutar = promisify(execFile);
const SCRIPT = path.join(RAIZ, "scripts", "crear-acceso-directo.sh");

const carpetaDestino = () => mkdtemp(path.join(os.tmpdir(), "cartly escritorio "));

const crearAcceso = (destino) => ejecutar("zsh", [SCRIPT, destino]);

const leerPlist = async (app) => {
  const { stdout } = await ejecutar("plutil", ["-convert", "json", "-o", "-", path.join(app, "Contents", "Info.plist")]);
  return JSON.parse(stdout);
};

test("crea Cartly.app con su ícono y un ejecutable que abre el panel de este proyecto", async () => {
  const destino = await carpetaDestino();
  await crearAcceso(destino);
  const app = path.join(destino, "Cartly.app");

  const plist = await leerPlist(app);
  assert.equal(plist.CFBundleName, "Cartly");
  assert.equal(plist.CFBundleIdentifier, "local.cartly");
  assert.equal(plist.CFBundlePackageType, "APPL");

  const ejecutable = path.join(app, "Contents", "MacOS", plist.CFBundleExecutable);
  await access(ejecutable, constants.X_OK);
  assert.match(await readFile(ejecutable, "utf8"), new RegExp(`${RAIZ}/scripts/abrir-panel\\.sh`));

  const icono = await readFile(path.join(app, "Contents", "Resources", `${plist.CFBundleIconFile}.icns`));
  assert.equal(icono.subarray(0, 4).toString("ascii"), "icns");
});

test("vuelve a crear el acceso directo si ya existía", async () => {
  const destino = await carpetaDestino();
  await crearAcceso(destino);
  await crearAcceso(destino);
  assert.equal((await leerPlist(path.join(destino, "Cartly.app"))).CFBundleIdentifier, "local.cartly");
});

test("no pisa otra app que se llame Cartly.app", async () => {
  const destino = await carpetaDestino();
  const ajena = path.join(destino, "Cartly.app", "Contents");
  await mkdir(ajena, { recursive: true });
  await writeFile(path.join(ajena, "Info.plist"), '{"CFBundleIdentifier":"com.otra.app"}');

  await assert.rejects(crearAcceso(destino), /no es el acceso directo de Cartly/);
  assert.equal(await readFile(path.join(ajena, "Info.plist"), "utf8"), '{"CFBundleIdentifier":"com.otra.app"}');
});
