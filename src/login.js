// Abre el Chrome de compras para que inicies sesión en Coto una sola vez.
import config from "../config.js";
import { abrirChrome } from "./navegador.js";

await abrirChrome(config.chrome, config.urlInicio);
console.log("Listo: se abrió el Chrome de compras. Iniciá sesión en Coto ahí y después podés cerrarlo.");
