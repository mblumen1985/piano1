import test from "node:test";
import assert from "node:assert/strict";
import { interpretar } from "../js/midi.js";
import { nombreNota, esNegra } from "../js/notas.js";

test("pulsar, en cualquier canal", () => {
  assert.deepEqual(interpretar([0x90, 60, 80]), { tipo: "pulsar", nota: 60, fuerza: 80 });
  assert.deepEqual(interpretar([0x93, 60, 1]), { tipo: "pulsar", nota: 60, fuerza: 1 });
});

test("soltar, también como nota con fuerza 0", () => {
  assert.deepEqual(interpretar([0x80, 60, 64]), { tipo: "soltar", nota: 60 });
  assert.deepEqual(interpretar([0x90, 60, 0]), { tipo: "soltar", nota: 60 });
});

test("pedal", () => {
  assert.deepEqual(interpretar([0xb0, 64, 127]), { tipo: "pedal", pisado: true });
  assert.deepEqual(interpretar([0xb0, 64, 0]), { tipo: "pedal", pisado: false });
});

test("ignora lo que no interesa", () => {
  for (const m of [[0xfe], [0xf8], [], [0xb0, 1, 50], [0xe0, 0, 64], [0xc0, 5]])
    assert.equal(interpretar(m), null);
});

test("nombres de notas", () => {
  assert.equal(nombreNota(60), "Do4");
  assert.equal(nombreNota(21), "La0");
  assert.equal(nombreNota(108), "Do8");
  assert.equal(nombreNota(61), "Do♯4");
  assert.ok(esNegra(61) && !esNegra(60));
});
