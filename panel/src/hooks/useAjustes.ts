import { useState } from "react";
import { aErrorApi, api, type ErrorApi } from "../api";
import { aAjustes, aFormulario, type FormularioAjustes } from "../paginas/Ajustes/campos";
import type { Errores, Tono } from "../tipos";
import { useCarga } from "./useCarga";

interface AvisoFormulario {
  tono: Tono;
  texto: string;
}

export interface ValorAjustes {
  formulario: FormularioAjustes | null;
  cargando: boolean;
  error: ErrorApi | null;
  errores: Errores;
  guardando: boolean;
  aviso: AvisoFormulario | null;
  hayCambios: boolean;
  cambiar: (campo: keyof FormularioAjustes, valor: string | boolean) => void;
  guardar: () => Promise<void>;
}

export const useAjustes = (): ValorAjustes => {
  const { datos, setDatos, cargando, error } = useCarga(api.ajustes, []);
  const [cambios, setCambios] = useState<FormularioAjustes | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<AvisoFormulario | null>(null);
  const guardados = datos && aFormulario(datos);
  const formulario = cambios ?? guardados;
  const hayCambios = cambios !== null && JSON.stringify(cambios) !== JSON.stringify(guardados);

  const cambiar = (campo: keyof FormularioAjustes, valor: string | boolean) => {
    if (!formulario) return;
    setCambios({ ...formulario, [campo]: valor });
    setAviso(null);
  };

  const guardar = async () => {
    if (!formulario) return;
    setGuardando(true);
    setErrores({});
    try {
      setDatos(await api.guardarAjustes(aAjustes(formulario)));
      setCambios(null);
      setAviso({ tono: "ok", texto: "Guardado. Se aplica en la próxima corrida." });
    } catch (causa) {
      const fallo = aErrorApi(causa);
      setErrores(fallo.campos);
      setAviso({ tono: "error", texto: fallo.message });
    } finally {
      setGuardando(false);
    }
  };

  return { formulario, cargando, error, errores, guardando, aviso, hayCambios, cambiar, guardar };
};
