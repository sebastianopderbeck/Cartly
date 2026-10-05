// Lectura de la lista desde la app Recordatorios (macOS) o desde la entrada estándar.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const ejecutar = promisify(execFile);

export const leerRecordatorios = async (nombreLista) => {
  const script = `JSON.stringify(Application("Reminders").lists.byName(${JSON.stringify(nombreLista)}).reminders.whose({ completed: false }).name())`;
  const { stdout } = await ejecutar("osascript", ["-l", "JavaScript", "-e", script]);
  return JSON.parse(stdout).join("\n");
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
