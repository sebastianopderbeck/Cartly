import assert from "node:assert/strict";
import { test } from "node:test";
import { crearOcupado } from "../../panel/api/ocupado.js";

test("ocupa, rechaza un segundo uso con el motivo y libera", () => {
  const ocupado = crearOcupado();
  assert.equal(ocupado.motivo(), null);
  const liberar = ocupado.ocupar("Hay una revisión de ofertas en curso");
  assert.equal(ocupado.motivo(), "Hay una revisión de ofertas en curso");
  assert.throws(() => ocupado.ocupar("otra"), { status: 409, message: "Hay una revisión de ofertas en curso" });
  liberar();
  liberar();
  assert.equal(ocupado.motivo(), null);
});
