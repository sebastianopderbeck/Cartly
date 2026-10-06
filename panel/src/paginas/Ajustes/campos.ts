import type { Ajustes } from "../../tipos";

export type FormularioAjustes = { [Campo in keyof Ajustes]: Ajustes[Campo] extends boolean ? boolean : string };

export interface DefinicionCampo {
  campo: keyof Ajustes;
  etiqueta: string;
  ayuda: string;
  tipo: "texto" | "numero" | "si-no";
}

export interface GrupoDeCampos {
  titulo: string;
  campos: DefinicionCampo[];
}

export const GRUPOS: GrupoDeCampos[] = [
  {
    titulo: "Recordatorios",
    campos: [
      { campo: "listaRecordatorios", etiqueta: "Lista", ayuda: "Nombre de la lista en la app Recordatorios.", tipo: "texto" },
    ],
  },
  {
    titulo: "Coto",
    campos: [
      {
        campo: "sucursal",
        etiqueta: "Sucursal",
        ayuda: "Sucursal que Coto Digital usa para tu dirección de envío.",
        tipo: "texto",
      },
      {
        campo: "claveBusqueda",
        etiqueta: "Clave de búsqueda",
        ayuda: "Respaldo por si no se puede leer la clave de búsqueda del sitio. Normalmente queda vacía.",
        tipo: "texto",
      },
    ],
  },
  {
    titulo: "Chrome",
    campos: [
      { campo: "appChrome", etiqueta: "App", ayuda: "Nombre de la app de Chrome que se abre.", tipo: "texto" },
      {
        campo: "puertoChrome",
        etiqueta: "Puerto",
        ayuda: "Puerto de depuración del Chrome de compras.",
        tipo: "numero",
      },
    ],
  },
  {
    titulo: "Corridas",
    campos: [
      {
        campo: "esperaLoginMinutos",
        etiqueta: "Espera de login (minutos)",
        ayuda: "Si no hay sesión iniciada, cuánto espera a que te loguees.",
        tipo: "numero",
      },
      {
        campo: "pausaEntreProductosMs",
        etiqueta: "Pausa entre productos (ms)",
        ayuda: "Pausa entre cada producto que carga al carrito.",
        tipo: "numero",
      },
      {
        campo: "guardarNuevos",
        etiqueta: "Guardar productos nuevos",
        ayuda: "Guarda en productos.json lo que encontró por búsqueda, marcado para revisar.",
        tipo: "si-no",
      },
    ],
  },
];

export const aFormulario = (ajustes: Ajustes): FormularioAjustes => ({
  listaRecordatorios: ajustes.listaRecordatorios,
  sucursal: ajustes.sucursal,
  appChrome: ajustes.appChrome,
  puertoChrome: String(ajustes.puertoChrome),
  esperaLoginMinutos: String(ajustes.esperaLoginMinutos),
  guardarNuevos: ajustes.guardarNuevos,
  pausaEntreProductosMs: String(ajustes.pausaEntreProductosMs),
  claveBusqueda: ajustes.claveBusqueda ?? "",
});

export const aAjustes = (formulario: FormularioAjustes): Ajustes => ({
  listaRecordatorios: formulario.listaRecordatorios,
  sucursal: formulario.sucursal,
  appChrome: formulario.appChrome,
  puertoChrome: Number(formulario.puertoChrome),
  esperaLoginMinutos: Number(formulario.esperaLoginMinutos),
  guardarNuevos: formulario.guardarNuevos,
  pausaEntreProductosMs: Number(formulario.pausaEntreProductosMs),
  claveBusqueda: formulario.claveBusqueda.trim() || null,
});
