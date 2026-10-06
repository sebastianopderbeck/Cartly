const SOLO_DIGITOS = /^\d{1,8}$/;
const LINK_DE_PRODUCTO = /\/_\/[a-z]-(\d{8})-\d{8}/i;

export const esPlu = (valor) => typeof valor === "string" && SOLO_DIGITOS.test(valor);

export const completarPlu = (plu) => plu.padStart(8, "0");

export const extraerPlu = (referencia) => {
  const texto = referencia.trim();
  if (esPlu(texto)) return completarPlu(texto);
  return texto.match(LINK_DE_PRODUCTO)?.[1] ?? null;
};
