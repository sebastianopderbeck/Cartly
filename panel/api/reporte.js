import path from "node:path";
import { leerJson } from "../../src/util.js";

const conIds = (resultados) =>
  resultados.map((resultado, posicion) => {
    const repeticion = resultados.slice(0, posicion).filter(({ clave }) => clave === resultado.clave).length + 1;
    return { ...resultado, id: `${resultado.clave}#${repeticion}` };
  });

export const rutasDeReporte = ({ carpetaDatos }) => [
  {
    metodo: "GET",
    patron: "/api/reporte",
    manejar: async () => {
      const reporte = await leerJson(path.join(carpetaDatos, "ultimo-reporte.json"), null);
      return reporte && { ...reporte, simulado: Boolean(reporte.simulado), resultados: conIds(reporte.resultados ?? []) };
    },
  },
];
