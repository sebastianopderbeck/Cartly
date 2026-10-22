import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as esperar } from "node:timers/promises";

export { esperar };

// Ejecuta fn sobre cada elemento, uno detrás del otro
export const enSerie = (fn) => (lista) =>
  lista.reduce(async (acumulado, elemento) => [...(await acumulado), await fn(elemento)], Promise.resolve([]));

// Reintenta condicion() hasta que devuelva true o se acaben los intentos
export const esperarHasta = async (condicion, { intentos = 40, intervaloMs = 500 } = {}) => {
  const cumplida = await Promise.resolve()
    .then(condicion)
    .catch(() => false);
  if (cumplida) return true;
  if (intentos <= 1) return false;
  await esperar(intervaloMs);
  return esperarHasta(condicion, { intentos: intentos - 1, intervaloMs });
};

export const leerJson = async (archivo, siFalta) => {
  try {
    return JSON.parse(await readFile(archivo, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return siFalta;
    if (error instanceof SyntaxError) throw new Error(`${path.basename(archivo)} no es un JSON válido: ${error.message}`);
    throw error;
  }
};

export const guardarJson = async (archivo, datos) => {
  await mkdir(path.dirname(archivo), { recursive: true });
  const temporal = path.join(path.dirname(archivo), `.${path.basename(archivo)}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporal, `${JSON.stringify(datos, null, 2)}\n`);
    await rename(temporal, archivo);
  } catch (error) {
    await rm(temporal, { force: true });
    throw error;
  }
};
