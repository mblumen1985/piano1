import test from "node:test";
import assert from "node:assert/strict";
import { FRAGMENTOS, ULTIMO_COMPAS, normalizar, indiceDe } from "../js/fragmentos.js";
import { compasesPorRenglon } from "../js/partitura.js";

test("los fragmentos cubren el Vals sin huecos ni solapes", () => {
  let siguiente = 1;
  for (const f of FRAGMENTOS) {
    assert.equal(f.desde, siguiente);
    siguiente = f.hasta + 1;
  }
  assert.equal(siguiente, ULTIMO_COMPAS + 1);
});

test("normalizar ordena y limita", () => {
  assert.deepEqual(normalizar(12, 5), { desde: 5, hasta: 12 });
  assert.deepEqual(normalizar(0, 999), { desde: 1, hasta: 125 });
  assert.deepEqual(normalizar(NaN, NaN), { desde: 1, hasta: 1 });
  assert.equal(indiceDe({ desde: 5, hasta: 12 }), 1);
  assert.equal(indiceDe({ desde: 5, hasta: 11 }), -1);
});

test("renglones sin compases sueltos en los fragmentos de la tablet", () => {
  for (const f of FRAGMENTOS) {
    const total = f.hasta - f.desde + 1;
    assert.notEqual(total % compasesPorRenglon(850, total), 1);
  }
});
