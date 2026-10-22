import { describe, expect, it } from "vitest";
import {
  formatearAntiguedad,
  formatearDia,
  formatearDuracion,
  formatearFecha,
  formatearPesos,
  textoCantidad,
} from "./formato";

describe("formato", () => {
  it("formatea pesos argentinos", () => {
    expect(formatearPesos(62400.98)).toBe("$62.400,98");
  });

  it("muestra kilos para pesables y unidades para el resto", () => {
    expect(textoCantidad(1.5, true)).toBe("1,5 kg");
    expect(textoCantidad(undefined, true)).toBe("1 kg");
    expect(textoCantidad(2, false)).toBe("x2");
    expect(textoCantidad(undefined, false)).toBe("x1");
  });

  it("formatea duraciones como m:ss", () => {
    expect(formatearDuracion(42_000)).toBe("0:42");
    expect(formatearDuracion(70_500)).toBe("1:10");
    expect(formatearDuracion(-5)).toBe("0:00");
  });

  it("dice hace cuánto", () => {
    const ahora = new Date("2026-10-22T12:00:00Z");
    expect(formatearAntiguedad("2026-10-22T11:59:40Z", ahora)).toBe("recién");
    expect(formatearAntiguedad("2026-10-22T11:58:00Z", ahora)).toBe("hace 2 min");
    expect(formatearAntiguedad("2026-10-22T09:00:00Z", ahora)).toBe("hace 3 h");
    expect(formatearAntiguedad("2026-10-20T12:00:00Z", ahora)).toBe(formatearFecha("2026-10-20T12:00:00Z"));
  });

  it("muestra el día como dd/mm", () => {
    expect(formatearDia("2026-09-02T12:00:00")).toBe("02/09");
  });
});
