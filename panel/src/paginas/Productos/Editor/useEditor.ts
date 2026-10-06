import { useCallback, useMemo, useState } from "react";
import { aErrorApi } from "../../../api";
import { useProductosActuales } from "../../../contexto/ProductosContext";
import type { DetalleProducto, Errores, Producto } from "../../../tipos";
import {
  armarGuardado,
  type Borrador,
  borradorInicial,
  conEleccion,
  type Eleccion,
  hayCambios,
  validarBorrador,
} from "./borrador";

interface OpcionesEditor {
  producto?: Producto;
  claveNueva: string;
  onCerrar: () => void;
}

export interface ValorEditor {
  borrador: Borrador;
  nombreManual: boolean;
  errores: Errores;
  errorGeneral: string | null;
  ocupado: boolean;
  esNuevo: boolean;
  cambiar: <K extends keyof Borrador>(campo: K, valor: Borrador[K]) => void;
  elegir: (eleccion: Eleccion) => void;
  resolverReferencia: (detalle: DetalleProducto) => void;
  cerrar: () => void;
  guardar: () => void;
  borrar: () => void;
}

export const useEditor = ({ producto, claveNueva, onCerrar }: OpcionesEditor): ValorEditor => {
  const { guardar, borrar } = useProductosActuales();
  const inicial = useMemo(() => borradorInicial(producto, claveNueva), [producto, claveNueva]);
  const [borrador, setBorrador] = useState(inicial);
  const [nombreManual, setNombreManual] = useState(() => !inicial.ignorar && inicial.plu !== "" && !inicial.nombre);
  const [errores, setErrores] = useState<Errores>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cambiar = useCallback(<K extends keyof Borrador>(campo: K, valor: Borrador[K]) => {
    setBorrador((actual) => ({ ...actual, [campo]: valor }));
  }, []);

  const elegir = useCallback((eleccion: Eleccion) => {
    setBorrador((actual) => conEleccion(actual, eleccion));
    setNombreManual(false);
  }, []);

  const resolverReferencia = useCallback(({ plu, nombre, pesable }: DetalleProducto) => {
    setBorrador((actual) => conEleccion(actual, { plu, nombre: nombre ?? "", pesable }));
    setNombreManual(nombre === null);
  }, []);

  const cerrar = () => {
    if (hayCambios(inicial, borrador) && !window.confirm("Tenés cambios sin guardar. ¿Los descartás?")) return;
    onCerrar();
  };

  const ejecutar = async (accion: () => Promise<unknown>) => {
    setOcupado(true);
    setErrorGeneral(null);
    try {
      await accion();
      onCerrar();
    } catch (causa) {
      const fallo = aErrorApi(causa);
      setErrores(fallo.campos);
      setErrorGeneral(fallo.message);
      setOcupado(false);
    }
  };

  const guardarBorrador = () => {
    const encontrados = validarBorrador(borrador);
    setErrores(encontrados);
    if (Object.keys(encontrados).length) return;
    ejecutar(() => guardar(borrador.clave, armarGuardado(borrador)));
  };

  const borrarProducto = () => {
    if (!window.confirm(`¿Borrar "${borrador.clave}" de productos.json?`)) return;
    ejecutar(() => borrar(borrador.clave));
  };

  return {
    borrador,
    nombreManual,
    errores,
    errorGeneral,
    ocupado,
    esNuevo: !producto,
    cambiar,
    elegir,
    resolverReferencia,
    cerrar,
    guardar: guardarBorrador,
    borrar: borrarProducto,
  };
};
