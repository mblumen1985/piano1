import test from "node:test";
import assert from "node:assert/strict";
import { Toma, programar, siguienteTempo, vaBien } from "../js/ritmo.js";
import { agrupar, recorrido } from "../js/seguidor.js";

const n = (compas, tiempo, midi, extra = {}) => ({ compas, tiempo, midi, gracia: false, ligada: false, adorno: false, ...extra });
const compases = [1, 2, 3, 4];
const pasos = agrupar(compases.flatMap((c) => [0, 1, 2].map((t) => n(c, t, 60 + t))));
const tres = (l) => l.map((compas) => ({ compas, largo: 3 }));
const nueva = (tempo = 60) => new Toma(programar(pasos, tres(compases)).eventos, { inicio: 1000, tempo });
/** desvio(i): ms respecto al pulso exacto. */
const tocar = (toma, desvio, omitir = []) => toma.eventos.forEach((e, i) => {
  if (!omitir.includes(i)) for (const nota of e.paso.notas) toma.pulsar(nota, e.instante + desvio(i), 60);
});

test("programar: silencios, vueltas, compases desiguales y casillas", () => {
  const { eventos, largo } = programar(pasos.filter((p) => p.compas !== 2), tres([1, 2, 3]), 2);
  assert.equal(largo, 18);
  assert.deepEqual(eventos.map((e) => e.negra), [0, 1, 2, 6, 7, 8, 9, 10, 11, 15, 16, 17]);
  const anacrusa = programar(agrupar([n(1, 0, 60), n(2, 0, 62), n(2, 3, 64)]), [{ compas: 1, largo: 1 }, { compas: 2, largo: 4.5 }]);
  assert.deepEqual(anacrusa.eventos.map((e) => e.negra), [0, 1, 4]);
  assert.equal(anacrusa.largo, 5.5);
  assert.deepEqual(recorrido([35, 36, 37], [[36, 36]]), [35, 37]);
  assert.deepEqual(recorrido([36, 37], [[36, 36]]), [36, 37]);
  assert.deepEqual(recorrido([7, 8, 9, 10, 11], [[8, 9]]), [7, 10, 11]);
});

test("pulso con puntillo: a 60, una corchea de 9/8 dura un tercio de segundo", () => {
  const p = agrupar([0, 0.5, 1, 1.5].map((t) => n(1, t, 60 + t * 2)));
  const t = new Toma(programar(p, [{ compas: 1, largo: 4.5 }]).eventos, { inicio: 0, tempo: 60, unidad: 1.5 });
  assert.deepEqual(t.eventos.map((e) => Math.round(e.instante)), [0, 333, 667, 1000]);
});

test("un retraso constante no cuenta como error de ritmo", () => {
  const t = nueva();
  tocar(t, () => 90);
  const r = t.resumen();
  assert.equal(r.pulso, 1);
  assert.equal(r.limpios, 12);
  assert.equal(r.tendencia, "estable");
  assert.deepEqual(r.compases, []);
  assert.ok(vaBien(r));
});

test("pulso irregular en un compás", () => {
  const t = nueva();
  tocar(t, (i) => (i >= 6 && i < 9 ? 250 : 0));
  assert.deepEqual(t.resumen().compases, [3]);
  assert.equal(t.resumen().pulso, 0.75);
});

test("correr y frenarse", () => {
  const corre = nueva(), frena = nueva();
  tocar(corre, (i) => -25 * i);
  tocar(frena, (i) => 25 * i);
  assert.equal(corre.resumen().tendencia, "corre");
  assert.equal(frena.resumen().tendencia, "frena");
});

test("notas que faltan y notas de más", () => {
  const t = nueva();
  tocar(t, () => 0, [4]);
  t.pulsar(99, 1000, 60);
  assert.equal(t.vencidos(1e9).length, 1);
  assert.equal(t.vencidos(1e9).length, 0);
  const r = t.resumen();
  assert.equal(r.limpios, 11);
  assert.equal(r.deMas, 1);
  assert.deepEqual(r.compases, [1, 2]);
});

test("adornos aceptados y golpes fuertes señalados", () => {
  const p = agrupar([n(1, 0, 68, { adorno: true }), n(1, 2, 70)]);
  const t = new Toma(programar(p, tres([1])).eventos, { inicio: 0, tempo: 60 });
  t.pulsar(70, 0, 60); // nota auxiliar, lejos del 70 escrito
  t.pulsar(68, 60, 95);
  t.pulsar(70, 2000, 60);
  const r = t.resumen();
  assert.equal(r.deMas, 0);
  assert.deepEqual(r.fuertes, [1]);
});

test("sin notas no hay análisis que falle", () => {
  const r = nueva().resumen();
  assert.equal(r.pulso, 0);
  assert.equal(r.fuerza, 0);
  assert.ok(!vaBien(r));
});

test("el tempo solo sube suelto y bien", () => {
  assert.equal(siguienteTempo(50, "suelto", true), 54);
  assert.equal(siguienteTempo(30, "suelto", true), 32);
  assert.equal(siguienteTempo(50, "suelto", false), 50);
  for (const s of ["algo", "tenso", "dolor"]) assert.ok(siguienteTempo(60, s, true) <= 60);
  assert.equal(siguienteTempo(60, "tenso", true), 48);
  assert.equal(siguienteTempo(240, "suelto", true), 240);
  assert.equal(siguienteTempo(30, "tenso", true), 30);
});
