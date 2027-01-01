import test from "node:test";
import assert from "node:assert/strict";
import { interpretar } from "../js/escucha.js";

const compases = [1, 2].map((compas) => ({ compas, largo: 4, unidad: 1 }));
const nota = (compas, tiempo, midi, duracion, mas = {}) => ({ compas, tiempo, midi, duracion, ...mas });
const corto = (lista) => lista.map(({ negra, dura, midi }) => [negra, dura, midi]);

test("une las ligadas, también de un compás a otro", () => {
  const notas = [nota(1, 2, 60, 2), nota(2, 0, 60, 1, { ligada: true }), nota(2, 1, 62, 1)];
  assert.deepEqual(corto(interpretar(notas, compases)), [[2, 3, 60], [5, 1, 62]]);
});

test("si se escucha desde la mitad de una ligadura, la nota suena", () => {
  assert.deepEqual(corto(interpretar([nota(2, 0, 60, 1, { ligada: true })], [compases[1]])), [[0, 1, 60]]);
});

test("una nota que comparten dos voces suena una vez, con la duración larga", () => {
  assert.deepEqual(corto(interpretar([nota(1, 0, 60, 1), nota(1, 0, 60, 2)], compases)), [[0, 2, 60]]);
});

test("repetir la tecla corta la anterior", () => {
  assert.deepEqual(corto(interpretar([nota(1, 0, 60, 4), nota(1, 1, 60, 1)], compases)), [[0, 1, 60], [1, 1, 60]]);
});

test("los adornos van antes del pulso y en orden", () => {
  const a = {}, b = {};
  const notas = [nota(1, 1, 64, 0.5, { gracia: true, entrada: a }), nota(1, 1, 65, 0.5, { gracia: true, entrada: b }), nota(1, 1, 67, 1)];
  const salida = interpretar(notas, compases);
  assert.deepEqual(salida.map((s) => s.midi), [64, 65, 67]);
  assert.ok(salida[0].antes > salida[1].antes && salida[1].antes > 0 && salida[2].antes === 0);
});
