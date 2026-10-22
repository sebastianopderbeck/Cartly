import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorApi } from "../../api";
import type { Oferta } from "../../tipos";
import TarjetaOferta from "./TarjetaOferta";

const coca: Oferta = {
  plu: "00470498",
  nombre: "Gaseosa Coca-Cola Sin Azúcar 220 Ml",
  imagen: null,
  pesable: false,
  categoriaId: "catv00001256",
  categoria: "Bebidas",
  subcategoria: "Bebidas sin Alcohol",
  precio: 825,
  precioNormal: 1100,
  etiqueta: "8X6",
  condicion: "c/u llevando 8",
  cantidadSugerida: 8,
  enProductos: true,
  vecesComprado: 5,
  enLista: false,
};

afterEach(cleanup);

describe("TarjetaOferta", () => {
  it("muestra precio, precio normal, etiqueta, condición y marcas", () => {
    render(<TarjetaOferta oferta={coca} onAgregar={vi.fn()} />);
    expect(screen.getByText("8X6")).toBeTruthy();
    expect(screen.getByText("$825")).toBeTruthy();
    expect(screen.getByText("$1.100")).toBeTruthy();
    expect(screen.getByText("c/u llevando 8")).toBeTruthy();
    expect(screen.getByText("En tus productos")).toBeTruthy();
    expect(screen.getByText("Comprado 5 veces")).toBeTruthy();
  });

  it("agrega con el PLU y queda en la lista cuando el padre la marca", async () => {
    const onAgregar = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(<TarjetaOferta oferta={coca} onAgregar={onAgregar} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "+ Lista" }));
    expect(onAgregar).toHaveBeenCalledWith("00470498");
    rerender(<TarjetaOferta oferta={{ ...coca, enLista: true }} onAgregar={onAgregar} />);
    expect((screen.getByRole("button", { name: "✓ En la lista" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("si falla muestra el error y deja reintentar", async () => {
    const onAgregar = vi.fn().mockRejectedValue(new ErrorApi(409, "Ya está en la lista"));
    render(<TarjetaOferta oferta={coca} onAgregar={onAgregar} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "+ Lista" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Ya está en la lista");
    expect((screen.getByRole("button", { name: "+ Lista" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("deshabilitada mientras corre una corrida", () => {
    render(<TarjetaOferta oferta={coca} deshabilitado onAgregar={vi.fn()} />);
    expect((screen.getByRole("button", { name: "+ Lista" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
