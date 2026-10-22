// Lectura de la lista desde la app Recordatorios (macOS) o desde la entrada estándar.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { parsearLinea } from "./lista.js";

const ejecutar = promisify(execFile);

const ESTADOS_CARGADOS = new Set(["mapeado", "nuevo"]);

const ejecutarJxa = async (script) => {
  const { stdout } = await ejecutar("osascript", ["-l", "JavaScript", "-e", script]);
  return stdout;
};

export const leerPendientes = async (nombreLista) => {
  const stdout = await ejecutarJxa(
    `const pendientes = Application("Reminders").lists.byName(${JSON.stringify(nombreLista)}).reminders.whose({ completed: false });
    JSON.stringify({ ids: pendientes.id(), nombres: pendientes.name() })`,
  );
  const { ids, nombres } = JSON.parse(stdout);
  return ids.map((id, indice) => ({ id, nombre: nombres[indice] }));
};

export const leerRecordatorios = async (nombreLista) =>
  (await leerPendientes(nombreLista)).map(({ nombre }) => nombre).join("\n");

export const elegirParaTildar = (pendientes, resultados) => {
  const cargados = new Set(
    resultados.filter(({ estado }) => ESTADOS_CARGADOS.has(estado)).map(({ original }) => original),
  );
  return pendientes.filter(({ nombre }) => cargados.has(parsearLinea(nombre).original)).map(({ id }) => id);
};

export const tildarRecordatorios = async (ids) => {
  if (!ids.length) return 0;
  await ejecutarJxa(
    `const recordatorios = Application("Reminders").reminders;
    ${JSON.stringify(ids)}.forEach((id) => { recordatorios.byId(id).completed = true; });`,
  );
  return ids.length;
};

export const agregarRecordatorio = async (nombreLista, texto) => {
  await ejecutarJxa(
    `const app = Application("Reminders");
    app.lists.byName(${JSON.stringify(nombreLista)}).reminders.push(app.Reminder({ name: ${JSON.stringify(texto)} }));`,
  );
};

export const leerEntradaEstandar = async () => {
  const partes = [];
  for await (const parte of process.stdin) partes.push(parte);
  return Buffer.concat(partes).toString("utf8");
};

export const notificar = (mensaje, titulo = "Compra de Coto") =>
  ejecutar("osascript", ["-e", `display notification ${JSON.stringify(mensaje)} with title ${JSON.stringify(titulo)}`]).catch(
    () => undefined,
  );
