export const CATEGORIAS_SUPER = [
  { id: "catv00001255", nombre: "Frescos" },
  { id: "catv00001257", nombre: "Perfumería" },
  { id: "catv00001256", nombre: "Bebidas" },
  { id: "catv00001258", nombre: "Limpieza" },
  { id: "catv00001254", nombre: "Almacén" },
  { id: "catv00001296", nombre: "Congelados" },
];

const TIPO_GENERAL = "Todas las Ofertas";

export const numeroDePrecio = (texto) => {
  const coincidencia = /\$(\d[\d.]*)/.exec(texto ?? "");
  return coincidencia ? Number(coincidencia[1]) : null;
};

const raizDeGrupos = (grupos) => {
  const raiz = grupos.find(({ path }) => path === "/categoria");
  return raiz && { id: raiz.group_id, nombre: raiz.display_name };
};

export const aOferta = (data, sucursal, categoriaPedida) => {
  const descuento = data.discounts?.[0];
  const grupos = data.groups ?? [];
  const categoria = categoriaPedida ?? raizDeGrupos(grupos);
  const subcategoria = categoria && grupos.find(({ path }) => path === `/categoria/${categoria.id}`);
  const precio =
    numeroDePrecio(descuento?.discountPrice) ??
    data.price?.find(({ store }) => store === sucursal)?.listPrice ??
    data.product_list_price;
  const precioNormal = numeroDePrecio(descuento?.regularPriceText);
  return {
    plu: String(data.sku_plu).padStart(8, "0"),
    nombre: data.sku_display_name,
    imagen: data.product_medium_image_url ?? null,
    pesable: data.product_weighable === 1,
    categoriaId: categoria?.id,
    categoria: categoria?.nombre,
    subcategoria: subcategoria?.display_name ?? null,
    precio,
    precioNormal: precioNormal > precio ? precioNormal : null,
    textoDescuento: descuento?.discountText ?? null,
    tipos: (data.sale_type ?? []).filter((tipo) => tipo !== TIPO_GENERAL).map((tipo) => tipo.trim()),
  };
};

export const cantidadDePromo = ({ textoDescuento, tipos }) => {
  const multiple = /^(\d+)\s*x\s*\d+$/i.exec(textoDescuento ?? "");
  if (multiple) return Number(multiple[1]);
  const llevando = tipos.map((tipo) => /Llevando (\d+)/i.exec(tipo)).find(Boolean);
  if (llevando) return Number(llevando[1]);
  const segundaUnidad = /2da/i.test(textoDescuento ?? "") || tipos.some((tipo) => /2da/i.test(tipo));
  return segundaUnidad ? 2 : null;
};

export const etiquetaDeOferta = ({ textoDescuento, precio, precioNormal }) => {
  const texto = textoDescuento?.trim();
  if (texto) {
    const porcentaje = /^(\d+)\s*%\s*(dto)?$/i.exec(texto);
    if (porcentaje) return `${porcentaje[1]}% DTO`;
    if (/^\d+\s*x\s*\d+$/i.test(texto)) return texto.replace(/\s+/g, "").toUpperCase();
    const segunda = /^(\d+)\s*%\s*2da$/i.exec(texto);
    if (segunda) return `2da al ${segunda[1]}%`;
    return texto;
  }
  return precioNormal ? `−${Math.round((1 - precio / precioNormal) * 100)}%` : "Oferta";
};

export const condicionDeOferta = ({ textoDescuento, tipos }) => {
  const cantidad = cantidadDePromo({ textoDescuento, tipos });
  if (cantidad) return `c/u llevando ${cantidad}`;
  return ["Exclusivas", "Miembros Comunidad"].find((tipo) => tipos.includes(tipo)) ?? null;
};

const contarPorNombre = (nombres) => {
  const cantidades = new Map();
  nombres.forEach((nombre) => cantidades.set(nombre, (cantidades.get(nombre) ?? 0) + 1));
  return [...cantidades].map(([nombre, cantidad]) => ({ nombre, cantidad }));
};

const masCantidadPrimero = (a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre);

export const resumirCategorias = (ofertas) => {
  const porCategoria = new Map();
  ofertas.forEach((oferta) => {
    porCategoria.set(oferta.categoriaId, [...(porCategoria.get(oferta.categoriaId) ?? []), oferta]);
  });
  return [...porCategoria]
    .map(([id, delGrupo]) => ({
      id,
      nombre: delGrupo[0].categoria,
      cantidad: delGrupo.length,
      subcategorias: contarPorNombre(delGrupo.map(({ subcategoria }) => subcategoria).filter(Boolean)).sort(
        masCantidadPrimero,
      ),
    }))
    .sort(masCantidadPrimero);
};
