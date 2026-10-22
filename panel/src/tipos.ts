export interface ProductoMapeado {
  clave: string;
  plu: string;
  nombre: string;
  pesable: boolean;
  cantidad?: number;
  revisar?: boolean;
  ignorar?: false;
}

export interface ProductoIgnorado {
  clave: string;
  ignorar: true;
}

export type Producto = ProductoMapeado | ProductoIgnorado;

export interface MapeoGuardable {
  plu: string;
  nombre: string;
  pesable: boolean;
  cantidad?: number;
}

export type ProductoGuardable = MapeoGuardable | { ignorar: true };

export interface Ajustes {
  listaRecordatorios: string;
  sucursal: string;
  appChrome: string;
  puertoChrome: number;
  esperaLoginMinutos: number;
  guardarNuevos: boolean;
  pausaEntreProductosMs: number;
  claveBusqueda: string | null;
}

export interface ResultadoBusqueda {
  plu: string;
  nombre: string;
  precio: number | null;
  pesable: boolean;
}

export interface DetalleProducto {
  plu: string;
  nombre: string | null;
  precio: number | null;
  pesable: boolean;
}

export type TipoCorrida = "sugerir" | "start" | "login";

export type EstadoCorrida = "corriendo" | "ok" | "error" | "cancelada";

export interface LineaLog {
  n: number;
  texto: string;
}

export interface FinCorrida {
  estado: EstadoCorrida;
  codigo: number | null;
  fin: string;
}

export interface Corrida {
  tipo: TipoCorrida;
  estado: EstadoCorrida;
  lineas: LineaLog[];
  inicio: string;
  fin: string | null;
  codigo: number | null;
}

export type EstadoResultado = "mapeado" | "nuevo" | "noEncontrado" | "ignorado" | "error";

export interface ResultadoReporte {
  id: string;
  clave: string;
  original: string;
  estado: EstadoResultado;
  cantidad?: number | null;
  producto?: { plu: string; nombre: string; pesable?: boolean };
  mensaje?: string;
}

export interface Reporte {
  fecha: string;
  resumen: string;
  total: number;
  simulado: boolean;
  resultados: ResultadoReporte[];
}

export type Errores = Partial<Record<string, string>>;

export type Tono = "ok" | "aviso" | "error" | "neutro";

export interface Oferta {
  plu: string;
  nombre: string;
  imagen: string | null;
  pesable: boolean;
  categoriaId: string;
  categoria: string;
  subcategoria: string | null;
  precio: number;
  precioNormal: number | null;
  etiqueta: string;
  condicion: string | null;
  cantidadSugerida: number;
  enProductos: boolean;
  vecesComprado: number;
  enLista: boolean;
}

export interface SubcategoriaOfertas {
  nombre: string;
  cantidad: number;
}

export interface CategoriaOfertas {
  id: string;
  nombre: string;
  cantidad: number;
  subcategorias: SubcategoriaOfertas[];
}

export interface HistorialOfertas {
  disponible: boolean;
  pedidos: number;
  actualizado: string | null;
}

export interface ResultadoOfertas {
  fecha: string;
  sucursal: string;
  vencido: boolean;
  historial: HistorialOfertas;
  categorias: CategoriaOfertas[];
  ofertas: Oferta[];
}

export interface AgregadoALista {
  clave: string;
  texto: string;
  cantidad: number;
}
