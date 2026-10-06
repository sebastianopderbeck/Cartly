// API no oficial de Coto Digital. Todo se ejecuta DENTRO de la página (page.evaluate),
// así usa tu sesión (cookies) sin manejar el login desde Node.
// Por eso instalarApiCoto no puede usar nada que esté fuera de su propio cuerpo.
export const instalarApiCoto = () => {
  const ATG = "/rest/model/atg/actors";
  const BFF = "https://api.coto.com.ar/api/v1/ms-digital-sitio-bff-web/api/v1";

  const sesion = () => {
    const guardado = sessionStorage.getItem("_dynSessConf");
    return guardado ? Object.values(JSON.parse(guardado))[0] : null;
  };

  // Clave pública del buscador: la saco de los pedidos que el propio sitio ya hizo
  const claveBusqueda = () =>
    performance
      .getEntriesByType("resource")
      .map((entrada) => entrada.name)
      .filter((url) => url.includes("ms-digital-sitio-bff-web"))
      .map((url) => new URL(url).searchParams.get("key"))
      .find(Boolean) ?? null;

  const atg = (ruta, opciones = {}) => {
    const separador = ruta.includes("?") ? "&" : "?";
    return fetch(`${ATG}/${ruta}${separador}pushSite=CotoDigital&_dynSessConf=${sesion()}`, {
      credentials: "include",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      ...opciones,
    }).then((respuesta) => respuesta.json());
  };

  window.__cotoAuto = {
    estado: () => ({ sesion: Boolean(sesion()), claveBusqueda: Boolean(claveBusqueda()) }),

    estaLogueado: async () => {
      const perfil = await atg("cProfileActor/init");
      return Boolean(perfil.email) && perfil.securityStatus >= 2;
    },

    buscar: async ({ texto, sucursal, clave, limite = 5 }) => {
      const filtro = encodeURIComponent(JSON.stringify({ name: "store_availability", value: sucursal }));
      const parametros = `key=${clave ?? claveBusqueda()}&num_results_per_page=${limite}&pre_filter_expression=${filtro}`;
      const { response } = await fetch(`${BFF}/products/search/${encodeURIComponent(texto)}?${parametros}`).then((r) => r.json());
      return (response?.results ?? []).map(({ value, data }) => ({
        plu: String(data.sku_plu).padStart(8, "0"),
        nombre: value,
        precio: data.price?.find((precio) => precio.store === sucursal)?.listPrice ?? null,
        pesable: data.product_weighable === 1,
      }));
    },

    detalle: async ({ plu }) => {
      const respuesta = await fetch(`/sitios/cdigi/productos/x/_/R-${plu}-${plu}-200?format=json`, {
        headers: { Accept: "application/json" },
      }).then((r) => r.json());
      const atributos = respuesta.contents?.[0]?.Main?.find((parte) => parte["@type"] === "Product_Detail")?.record
        ?.attributes;
      if (!atributos) return null;
      const precio = Number(atributos["sku.activePrice"]?.[0]);
      return {
        plu,
        nombre: atributos["product.displayName"]?.[0] ?? null,
        precio: Number.isFinite(precio) ? precio : null,
        pesable: atributos["product.unidades.esPesable"]?.[0] === "1",
      };
    },

    // Fija la cantidad final del producto en el carrito (0 lo saca)
    fijarCantidad: async ({ plu, cantidad }) => {
      const respuesta = await atg("cCarritoActor/addOrRemoveItemToOrderV2", {
        method: "POST",
        body: JSON.stringify({ skuId: `sku${plu}`, prodId: `prod${plu}`, quantity: cantidad, sucPickUp: null, cambiaSuc: "true" }),
      });
      return { ok: respuesta.codigoError === "0", mensaje: respuesta.mensajeError };
    },

    leerCarrito: async () => {
      const carrito = await atg(`cCarritoActor/getCarrito?_t=${Date.now()}`);
      return Object.values(carrito.output?.productoItems ?? {}).map((item) => ({
        nombre: item.commerceItem?.productDisplayName,
        total: item.total,
      }));
    },
  };
};

export const llamar = async (page, metodo, argumentos) => {
  await page.evaluate(instalarApiCoto);
  return page.evaluate(([nombre, args]) => window.__cotoAuto[nombre](args), [metodo, argumentos]);
};
