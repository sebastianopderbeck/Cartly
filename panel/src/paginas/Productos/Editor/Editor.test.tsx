import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../../api";
import { ProveedorValorProductos } from "../../../contexto/ProductosContext";
import type { Producto, ProductoMapeado } from "../../../tipos";
import Editor from "./Editor";

vi.mock("../../../api", async (importarOriginal) => {
  const original = await importarOriginal<typeof import("../../../api")>();
  return { ...original, api: { ...original.api, buscar: vi.fn(), producto: vi.fn() } };
});

const leche: ProductoMapeado = {
  clave: "leche",
  plu: "00251876",
  nombre: "Leche 1l",
  pesable: false,
  cantidad: 2,
  revisar: true,
};

const montar = (producto: Producto | undefined, claveNueva = "") => {
  const usuario = userEvent.setup();
  const guardar = vi.fn().mockResolvedValue(leche);
  const borrar = vi.fn().mockResolvedValue(undefined);
  const onCerrar = vi.fn();
  render(
    <ProveedorValorProductos value={{ productos: [], cargando: false, error: null, guardar, borrar }}>
      <Editor producto={producto} claveNueva={claveNueva} bloqueado={false} onCerrar={onCerrar} />
    </ProveedorValorProductos>,
  );
  return { usuario, guardar, borrar, onCerrar };
};

beforeEach(() => {
  vi.mocked(api.buscar).mockReset();
  vi.mocked(api.producto).mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Editor", () => {
  it("elegir un resultado de Coto y guardar lo da por revisado", async () => {
    vi.mocked(api.buscar).mockResolvedValue([{ plu: "00251877", nombre: "Leche Entera 1l", precio: 1500, pesable: false }]);
    const { usuario, guardar, onCerrar } = montar(leche);
    await usuario.click(screen.getByRole("button", { name: "Buscar" }));
    expect(api.buscar).toHaveBeenCalledWith("leche");
    await usuario.click(await screen.findByRole("button", { name: "Elegir" }));
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));
    expect(guardar).toHaveBeenCalledWith("leche", {
      plu: "00251877",
      nombre: "Leche Entera 1l",
      pesable: false,
      cantidad: 2,
    });
    await vi.waitFor(() => expect(onCerrar).toHaveBeenCalledTimes(1));
  });

  it("ignorar guarda solo ignorar", async () => {
    const { usuario, guardar } = montar(leche);
    await usuario.click(screen.getByLabelText("Ignorar: no lo compro en Coto"));
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));
    expect(guardar).toHaveBeenCalledWith("leche", { ignorar: true });
  });

  it("un PLU que Coto no conoce pide el nombre antes de guardar", async () => {
    vi.mocked(api.producto).mockResolvedValue({ plu: "00999999", nombre: null, precio: null, pesable: false });
    const { usuario, guardar } = montar(undefined, "fideos");
    await usuario.click(screen.getByRole("button", { name: "PLU o link" }));
    await usuario.type(screen.getByLabelText("PLU o link del producto"), "999999");
    await usuario.click(screen.getByRole("button", { name: "Usar" }));
    const nombre = await screen.findByLabelText("Nombre");
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));
    expect(guardar).not.toHaveBeenCalled();
    expect(screen.getByText("Escribí el nombre del producto")).toBeTruthy();
    await usuario.type(nombre, "Fideos Tirabuzón");
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));
    expect(guardar).toHaveBeenCalledWith("fideos", { plu: "00999999", nombre: "Fideos Tirabuzón", pesable: false });
  });

  it("cerrar con cambios sin guardar pide confirmación", async () => {
    const confirmar = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { usuario, onCerrar } = montar(leche);
    const cantidad = screen.getByLabelText("Cantidad por defecto");
    await usuario.clear(cantidad);
    await usuario.type(cantidad, "3");
    await usuario.keyboard("{Escape}");
    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(onCerrar).not.toHaveBeenCalled();
    confirmar.mockReturnValue(true);
    await usuario.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it("sin cambios cierra directo con Escape", async () => {
    const confirmar = vi.spyOn(window, "confirm");
    const { usuario, onCerrar } = montar(leche);
    await usuario.keyboard("{Escape}");
    expect(confirmar).not.toHaveBeenCalled();
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });
});
