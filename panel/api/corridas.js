import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ErrorApi } from "./http.js";

export const COMANDOS = {
  sugerir: ["src/index.js", "--simular"],
  start: ["src/index.js"],
  login: ["src/login.js"],
};

const BLOQUEAN_EDICION = new Set(["sugerir", "start"]);
const MAXIMO_LINEAS = 2000;

const anotar = (escribir, archivo, texto) => {
  try {
    escribir(archivo, texto);
  } catch (error) {
    console.error(`No pude escribir ${archivo}: ${error.message}`);
  }
};

export const crearCorridas = ({
  raiz,
  archivoLog,
  comandos = COMANDOS,
  ejecutable = process.execPath,
  ocupado = { motivo: () => null },
}) => {
  const suscriptores = new Set();
  let corrida = null;
  let proceso = null;
  let cancelando = false;

  const emitir = (evento, datos) => suscriptores.forEach((avisar) => avisar(evento, datos));
  const actual = () => corrida && { ...corrida, lineas: [...corrida.lineas] };
  const enCurso = () => corrida?.estado === "corriendo";

  const agregarLinea = (texto) => {
    if (!enCurso()) return;
    const linea = { n: (corrida.lineas.at(-1)?.n ?? 0) + 1, texto };
    corrida.lineas = [...corrida.lineas, linea].slice(-MAXIMO_LINEAS);
    anotar(appendFileSync, archivoLog, `${texto}\n`);
    emitir("linea", linea);
  };

  const leerSalida = (flujo) => {
    let pendiente = "";
    flujo.setEncoding("utf8");
    flujo.on("data", (texto) => {
      const partes = (pendiente + texto).split(/\r?\n/);
      pendiente = partes.pop();
      partes.forEach(agregarLinea);
    });
    flujo.on("end", () => {
      if (pendiente) agregarLinea(pendiente);
    });
  };

  const estadoFinal = (codigo) => {
    if (cancelando) return "cancelada";
    return codigo === 0 ? "ok" : "error";
  };

  const terminar = (estado, codigo) => {
    if (!enCurso()) return;
    corrida = { ...corrida, estado, codigo, fin: new Date().toISOString() };
    proceso = null;
    emitir("fin", { estado, codigo, fin: corrida.fin });
  };

  const iniciar = (tipo) => {
    if (!Object.hasOwn(comandos, tipo)) throw new ErrorApi(400, `No conozco la corrida "${tipo}"`);
    if (enCurso()) throw new ErrorApi(409, "Ya hay una corrida en curso");
    if (BLOQUEAN_EDICION.has(tipo) && ocupado.motivo()) throw new ErrorApi(409, ocupado.motivo());
    mkdirSync(path.dirname(archivoLog), { recursive: true });
    anotar(writeFileSync, archivoLog, "");
    cancelando = false;
    corrida = { tipo, estado: "corriendo", lineas: [], inicio: new Date().toISOString(), fin: null, codigo: null };
    proceso = spawn(ejecutable, comandos[tipo], { cwd: raiz, stdio: ["ignore", "pipe", "pipe"] });
    leerSalida(proceso.stdout);
    leerSalida(proceso.stderr);
    proceso.on("error", (error) => {
      agregarLinea(error.message);
      terminar("error", null);
    });
    proceso.on("close", (codigo) => terminar(estadoFinal(codigo), codigo));
    emitir("inicio", actual());
    return actual();
  };

  const cancelar = () => {
    if (!enCurso()) throw new ErrorApi(404, "No hay una corrida en curso");
    cancelando = true;
    proceso.kill("SIGTERM");
    return actual();
  };

  const asegurarLibre = () => {
    if (enCurso() && BLOQUEAN_EDICION.has(corrida.tipo)) {
      throw new ErrorApi(409, "Hay una corrida en curso: esperá a que termine");
    }
  };

  const suscribir = (avisar) => {
    suscriptores.add(avisar);
    return () => suscriptores.delete(avisar);
  };

  return { actual, iniciar, cancelar, asegurarLibre, suscribir };
};

const enviarEvento = (res, evento, datos) => res.write(`event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`);

export const rutasDeCorridas = ({ corridas }) => [
  {
    metodo: "POST",
    patron: "/api/corridas",
    manejar: ({ cuerpo, res }) => {
      const corrida = corridas.iniciar(cuerpo.tipo);
      res.statusCode = 202;
      return corrida;
    },
  },
  { metodo: "GET", patron: "/api/corridas/actual", manejar: () => corridas.actual() },
  { metodo: "POST", patron: "/api/corridas/actual/cancelar", manejar: () => corridas.cancelar() },
  {
    metodo: "GET",
    patron: "/api/corridas/eventos",
    manejar: ({ req, res }) => {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      enviarEvento(res, "inicio", corridas.actual());
      const desuscribir = corridas.suscribir((evento, datos) => enviarEvento(res, evento, datos));
      req.on("close", desuscribir);
    },
  },
];
