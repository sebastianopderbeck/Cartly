import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Acciones from "./Acciones";

afterEach(cleanup);

describe("Acciones", () => {
  it("bloquea solo las corridas indicadas", () => {
    render(<Acciones deshabilitado={false} bloqueadas={["sugerir", "start"]} onCorrer={vi.fn()} />);
    const deshabilitado = (nombre: string) => (screen.getByRole("button", { name: nombre }) as HTMLButtonElement).disabled;
    expect(deshabilitado("Sugerir")).toBe(true);
    expect(deshabilitado("Llenar carrito")).toBe(true);
    expect(deshabilitado("Iniciar sesión")).toBe(false);
  });
});
