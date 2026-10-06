import { completarAjustes, guardarAjustes, leerAjustes, validarAjustes } from "../../src/ajustes.js";
import { ErrorApi } from "./http.js";

export const rutasDeAjustes = ({ archivoAjustes }) => [
  { metodo: "GET", patron: "/api/ajustes", manejar: () => leerAjustes(archivoAjustes) },
  {
    metodo: "PUT",
    patron: "/api/ajustes",
    manejar: ({ cuerpo }) => {
      const ajustes = completarAjustes(cuerpo);
      const campos = validarAjustes(ajustes);
      if (Object.keys(campos).length) throw new ErrorApi(400, "Hay ajustes inválidos", campos);
      return guardarAjustes(archivoAjustes, ajustes);
    },
  },
];
