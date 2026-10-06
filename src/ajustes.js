import { writeFile } from "node:fs/promises";
import { leerJson } from "./util.js";

export const AJUSTES_POR_DEFECTO = {
  listaRecordatorios: "Compras",
  sucursal: "090",
  appChrome: "Google Chrome",
  puertoChrome: 9333,
  esperaLoginMinutos: 5,
  guardarNuevos: true,
  pausaEntreProductosMs: 300,
  claveBusqueda: null,
};

const esTexto = (valor) => typeof valor === "string" && valor.trim() !== "";

const esEnteroEntre =
  (minimo, maximo = Number.MAX_SAFE_INTEGER) =>
  (valor) =>
    Number.isInteger(valor) && valor >= minimo && valor <= maximo;

const REGLAS = {
  listaRecordatorios: [esTexto, "Escribí el nombre de la lista"],
  sucursal: [(valor) => typeof valor === "string" && /^\d{3}$/.test(valor), "Tienen que ser 3 dígitos, por ejemplo 090"],
  appChrome: [esTexto, "Escribí el nombre de la app"],
  puertoChrome: [esEnteroEntre(1024, 65535), "Tiene que ser un número entre 1024 y 65535"],
  esperaLoginMinutos: [esEnteroEntre(1), "Tiene que ser un número entero de 1 o más"],
  guardarNuevos: [(valor) => typeof valor === "boolean", "Tiene que ser sí o no"],
  pausaEntreProductosMs: [esEnteroEntre(0), "Tiene que ser un número entero de 0 o más"],
  claveBusqueda: [(valor) => valor === null || esTexto(valor), "Dejalo vacío o escribí la clave"],
};

export const completarAjustes = (ajustes) =>
  Object.fromEntries(
    Object.entries(AJUSTES_POR_DEFECTO).map(([campo, porDefecto]) => [campo, ajustes?.[campo] ?? porDefecto]),
  );

export const validarAjustes = (ajustes) =>
  Object.fromEntries(
    Object.entries(REGLAS)
      .filter(([campo, [esValido]]) => !esValido(ajustes[campo]))
      .map(([campo, [, mensaje]]) => [campo, mensaje]),
  );

export const leerAjustes = async (archivo) => completarAjustes(await leerJson(archivo, {}));

export const guardarAjustes = async (archivo, ajustes) => {
  const completos = completarAjustes(ajustes);
  await writeFile(archivo, `${JSON.stringify(completos, null, 2)}\n`);
  return completos;
};
