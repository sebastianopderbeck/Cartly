import { ErrorApi } from "./http.js";
import { extraerPlu } from "./plu.js";

export const rutasDeBusqueda = ({ coto, corridas }) => [
  {
    metodo: "GET",
    patron: "/api/buscar",
    manejar: ({ consulta }) => {
      corridas.asegurarLibre();
      const texto = (consulta.get("texto") ?? "").trim();
      if (!texto) throw new ErrorApi(400, "Escribí qué querés buscar");
      return coto.buscar(texto);
    },
  },
  {
    metodo: "GET",
    patron: "/api/producto",
    manejar: async ({ consulta }) => {
      corridas.asegurarLibre();
      const plu = extraerPlu(consulta.get("ref") ?? "");
      if (!plu) throw new ErrorApi(400, "No reconozco ese PLU o link");
      return (await coto.detalle(plu)) ?? { plu, nombre: null, precio: null, pesable: false };
    },
  },
];
