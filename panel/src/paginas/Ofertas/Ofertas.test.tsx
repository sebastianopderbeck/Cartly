import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ErrorApi } from "../../api";
import { ProveedorValorCorrida } from "../../contexto/CorridaContext";
import { ProveedorOfertas, useOfertasActuales } from "../../contexto/OfertasContext";
import type { ValorCorrida } from "../../hooks/useCorrida";
import type { ResultadoOfertas } from "../../tipos";
import Ofertas from "./Ofertas";

const CORRIDA: ValorCorrida = {
  corrida: null,
  conectado: true,
  terminadas: 0,
  enCurso: false,
  bloqueaEdicion: false,
  iniciar: vi.fn(),
  cancelar: vi.fn(),
};

const resultado = (campos: Partial<ResultadoOfertas> = {}): ResultadoOfertas => ({
  fecha: new Date().toISOString(),
  sucursal: "090",
  vencido: false,
  historial: { disponible: true, pedidos: 0, actualizado: null },
  categorias: [],
  ofertas: [],
  ...campos,
});

const Cargadas = () => {
  const { cargando } = useOfertasActuales();
  if (cargando) return null;
  return <p>Ofertas cargadas</p>;
};

interface PanelProps {
  conPagina?: boolean;
  terminadas?: number;
}

const Panel = ({ conPagina = true, terminadas = 0 }: PanelProps) => (
  <StrictMode>
    <ProveedorValorCorrida value={{ ...CORRIDA, terminadas }}>
      <ProveedorOfertas>{conPagina ? <Ofertas /> : <Cargadas />}</ProveedorOfertas>
    </ProveedorValorCorrida>
  </StrictMode>
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Ofertas", () => {
  it("al entrar con ofertas de otro día revisa una sola vez, aunque StrictMode monte dos veces", async () => {
    vi.spyOn(api, "ofertas").mockResolvedValue(resultado({ vencido: true }));
    const revisarOfertas = vi
      .spyOn(api, "revisarOfertas")
      .mockResolvedValueOnce(resultado())
      .mockRejectedValue(new ErrorApi(409, "Hay una revisión de ofertas en curso"));
    const { rerender } = render(<Panel conPagina={false} />);
    await screen.findByText("Ofertas cargadas");
    rerender(<Panel />);
    expect(await screen.findByText(/^0 ofertas de super/)).toBeTruthy();
    expect(revisarOfertas).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Hay una revisión de ofertas en curso")).toBeNull();
    expect((screen.getByRole("button", { name: "Revisar ofertas" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("si no puede leer las ofertas guardadas, deja revisarlas de nuevo", async () => {
    vi.spyOn(api, "ofertas").mockRejectedValue(new ErrorApi(500, "ofertas.json no es un JSON válido"));
    const revisarOfertas = vi.spyOn(api, "revisarOfertas").mockResolvedValue(resultado());
    render(<Panel />);
    expect(await screen.findByText("ofertas.json no es un JSON válido")).toBeTruthy();
    await userEvent.setup().click(screen.getByRole("button", { name: "Revisar ofertas" }));
    expect(await screen.findByText(/^0 ofertas de super/)).toBeTruthy();
    expect(revisarOfertas).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("ofertas.json no es un JSON válido")).toBeNull();
  });

  it("si falla una recarga, lo avisa sin esconder las ofertas y el aviso se va al revisar de nuevo", async () => {
    const falla = { activa: false };
    vi.spyOn(api, "ofertas").mockImplementation(async () => {
      if (falla.activa) throw new ErrorApi(502, "El panel no responde");
      return resultado();
    });
    vi.spyOn(api, "revisarOfertas").mockResolvedValue(resultado());
    const { rerender } = render(<Panel />);
    expect(await screen.findByText(/^0 ofertas de super/)).toBeTruthy();
    falla.activa = true;
    rerender(<Panel terminadas={1} />);
    expect(await screen.findByText(/No pude recargar las ofertas .*: El panel no responde$/)).toBeTruthy();
    expect(screen.getByText(/^0 ofertas de super/)).toBeTruthy();
    await userEvent.setup().click(screen.getByRole("button", { name: "Revisar ofertas" }));
    await waitFor(() => expect(screen.queryByText(/No pude recargar las ofertas/)).toBeNull());
  });
});
