import { describe, expect, it } from "vitest";
import { formatearDuracion, formatearPesos, textoCantidad } from "./formato";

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
});
