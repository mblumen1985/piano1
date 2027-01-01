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
  const compases = (l) => agrupar(l.map((c) => n(c, 0, 60)), [[36, 36]]).map((p) => p.compas);
  assert.deepEqual(compases([35, 36, 37]), [35, 37]);
  assert.deepEqual(compases([35, 36]), [35, 36]);
  assert.deepEqual(compases([36, 37]), [36, 37]);
});

test("sin notas no hay nada que seguir", () => {
  const s = new Seguidor(agrupar([]));
  assert.ok(s.terminado && s.actual === null);
});

const tres = () => agrupar([n(5, 0, 60), n(5, 1, 62), n(6, 0, 64), n(6, 1, 65), n(7, 0, 67)]);

test("repetir un compás: da vueltas, cuenta y al salir sigue desde él", () => {
  const s = new Seguidor(tres());
  tocar(s, 60, 62);
  assert.ok(s.repetir(6));
  assert.deepEqual(tocar(s, 64, 65, 64, 65), Array(4).fill("avanza"));
  assert.equal(s.vueltas, 2);
  assert.equal(s.indice, 2);
  assert.equal(s.pulsar(67), "fallo"); // el compás 7 queda fuera
  s.irA(6);
  assert.deepEqual(tocar(s, 64, 65, 67), Array(3).fill("avanza"));
  assert.ok(s.terminado);
  assert.deepEqual(s.resumen(), { total: 5, limpios: 5, compases: [] });
});

test("bucle de una sola nota y mano adelantada entre vueltas", () => {
  const s = new Seguidor(tres());
  s.repetir(7);
  assert.deepEqual(tocar(s, 67, 67, 67), Array(3).fill("avanza"));
  assert.equal(s.vueltas, 3);
  const j = new Seguidor(agrupar([n(1, 0, 72), n(1, 1, 41), n(1, 1, 70)]));
  j.repetir(1);
  assert.deepEqual(tocar(j, 72, 70, 72, 41), ["avanza", "acierto", "libre", "avanza"]);
  assert.equal(j.vueltas, 1);
  assert.equal(j.indice, 1); // el 72 adelantado ya abrió la segunda vuelta
});

test("saltar adelante no regala aciertos y saltar atrás borra lo posterior", () => {
  const s = new Seguidor(tres());
  s.irA(7);
  s.pulsar(67);
  assert.deepEqual(s.resumen(), { total: 1, limpios: 1, compases: [] });
  s.irA(5);
  assert.ok(!s.empezado && !s.terminado);
  assert.equal(s.repetir(99), false);
  assert.equal(s.irA(99), false);
});
