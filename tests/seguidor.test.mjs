import test from "node:test";
import assert from "node:assert/strict";
import { Seguidor, agrupar } from "../js/seguidor.js";

const n = (compas, tiempo, midi, extra = {}) => ({ compas, tiempo, midi, gracia: false, ligada: false, adorno: false, ...extra });
const tocar = (s, ...notas) => notas.map((x) => s.pulsar(x));

test("avanza nota a nota y termina", () => {
  const s = new Seguidor(agrupar([n(1, 0, 60), n(1, 1, 62), n(1, 2, 62)]));
  assert.deepEqual(tocar(s, 60, 62), ["avanza", "avanza"]);
  assert.ok(!s.terminado);
  assert.equal(s.pulsar(62), "avanza");
  assert.ok(s.terminado);
  assert.equal(s.pulsar(62), "nada");
  assert.deepEqual(s.resumen(), { total: 3, limpios: 3, compases: [] });
});

test("un acorde se completa en cualquier orden", () => {
  const s = new Seguidor(agrupar([n(1, 0, 60), n(1, 0, 64), n(1, 0, 67)]));
  assert.deepEqual(tocar(s, 67, 60, 60, 64), ["acierto", "acierto", "libre", "avanza"]);
  assert.equal(s.resumen().limpios, 1);
});

test("espera ante un fallo y lo anota en su compás", () => {
  const s = new Seguidor(agrupar([n(7, 0, 60), n(8, 0, 62)]));
  assert.deepEqual(tocar(s, 61, 62, 60), ["fallo", "fallo", "avanza"]);
  assert.equal(s.indice, 1);
  s.pulsar(62);
  assert.deepEqual(s.resumen(), { total: 2, limpios: 1, compases: [7] });
  s.reiniciar();
  assert.equal(s.indice, 0);
  assert.ok(!s.empezado);
});

test("las manos pueden desfasarse un poco", () => {
  // Juntas: bajo 41 + melodía 72; después melodía 70.
  const s = new Seguidor(agrupar([n(1, 0, 41), n(1, 0, 72), n(1, 0.5, 70), n(1, 1, 68)]));
  assert.deepEqual(tocar(s, 72, 70, 41), ["acierto", "libre", "avanza"]);
  assert.equal(s.indice, 2); // la nota adelantada ya cuenta
  assert.equal(s.pulsar(68), "avanza");
  assert.equal(s.resumen().limpios, 3);
});

test("saltarse una nota sí es un fallo", () => {
  const s = new Seguidor(agrupar([n(1, 0, 60), n(1, 1, 62)]));
  assert.equal(s.pulsar(62), "fallo");
});

test("notas de gracia opcionales", () => {
  const notas = [n(1, 0, 68, { gracia: true }), n(1, 0, 77), n(1, 2, 70)];
  assert.deepEqual(tocar(new Seguidor(agrupar(notas)), 68, 77, 70), ["libre", "avanza", "avanza"]);
  assert.deepEqual(tocar(new Seguidor(agrupar(notas)), 77, 70), ["avanza", "avanza"]);
});

test("mordente y trino largo ligado, con o sin adorno", () => {
  const notas = [
    n(70, 0, 68, { adorno: true }), n(71, 0, 68, { adorno: true, ligada: true }),
    n(72, 0, 68, { adorno: true, ligada: true }), n(74, 0, 67), n(74, 0.5, 68),
  ];
  const pasos = agrupar(notas);
  assert.equal(pasos.length, 3);
  const s = new Seguidor(pasos);
  assert.deepEqual(tocar(s, 70, 68, 70, 68, 70, 68), ["libre", "avanza", "libre", "libre", "libre", "libre"]);
  assert.deepEqual(tocar(s, 67, 68), ["avanza", "avanza"]);
  assert.equal(s.resumen().limpios, 3);
  assert.equal(tocar(new Seguidor(pasos), 68, 67, 68).at(-1), "avanza");
});

test("de las dos casillas se toca la segunda", () => {
  const compases = (l) => agrupar(l.map((c) => n(c, 0, 60))).map((p) => p.compas);
  assert.deepEqual(compases([35, 36, 37]), [35, 37]);
  assert.deepEqual(compases([35, 36]), [35, 36]);
  assert.deepEqual(compases([36, 37]), [36, 37]);
});

test("sin notas no hay nada que seguir", () => {
  const s = new Seguidor(agrupar([]));
  assert.ok(s.terminado && s.actual === null);
});
