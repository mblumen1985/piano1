import test from "node:test";
import assert from "node:assert/strict";
import { gestos, evaluarCaidas, evaluarParejo } from "../js/medidas.js";
import { PASOS } from "../js/ejercicios.js";

const n = (inicio, fuerza = 60, dura = 200, nota = 60) => ({ nota, fuerza, inicio, fin: inicio + dura });

test("dos teclas a la vez son una sola caída", () => {
  const g = gestos([n(0, 50), n(30, 90, 300, 62), n(1000, 70)]);
  assert.equal(g.length, 2);
  assert.equal(g[0].fuerza, 90);
  assert.equal(g[0].fin, 330);
  assert.equal(gestos([n(0), { ...n(10), fin: null }])[0].fin, null);
});

test("pistas de las caídas con los valores del PX-160", () => {
  const serie = (fuerzas, dura) => fuerzas.map((f, i) => n(i * 1000, f, dura));
  assert.match(evaluarCaidas(serie([109, 107, 115, 109, 107], 200)), /más cerca/);
  assert.match(evaluarCaidas(serie([93, 90, 92, 100, 100], 200)), /sin golpear/);
  assert.match(evaluarCaidas(serie([60, 60, 60, 60, 60], 900)), /suelta enseguida/);
});

test("pistas de los cinco dedos", () => {
  const serie = (...f) => f.map((x, i) => n(i * 500, x, 200, 60 + i));
  assert.match(evaluarParejo(serie(40, 45, 50)), /muy parejo/);
  assert.match(evaluarParejo(serie(30, 45, 55)), /bastante parejo/);
  assert.match(evaluarParejo(serie(40, 42, 90, 41)), /^Re4 sonó más/);
  assert.match(evaluarParejo(serie(60, 62, 20, 61)), /^Re4 sonó menos/);
});

test("la izquierda va siempre antes que la derecha", () => {
  assert.equal(PASOS.length, 9);
  PASOS.forEach((p, i) => { if (p.mano === "Mano derecha") assert.equal(PASOS[i - 1].mano, "Mano izquierda"); });
});
