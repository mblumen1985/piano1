import test from "node:test";
import assert from "node:assert/strict";
import { CAMINOS } from "../js/tecnica.js";
import { leer, crearMusicXml } from "../js/musicxml.js";
import { estadoMano, estadoNivel, retoDelDia, nivelQueToca } from "../js/caminos.js";
import { Toma, programar } from "../js/ritmo.js";

const NIVELES = CAMINOS.flatMap((c) => c.niveles.map((n) => ({ ...n, camino: c.id })));
const MANOS = ["izquierda", "derecha"];

test("cada nivel está bien escrito", () => {
  assert.equal(new Set(NIVELES.map((n) => n.id)).size, NIVELES.length);
  for (const n of NIVELES) {
    const [izq, der] = MANOS.map((m) => leer(n[m]));
    assert.equal(izq.length, der.length, n.id);
    assert.ok(n.tempo[0] < n.tempo[1], n.id);
    for (const [mano, compases] of [["izquierda", izq], ["derecha", der]])
      compases.forEach((c, i) => {
        const donde = `${n.id}, ${mano}, compás ${i + 1}`;
        assert.equal(c.reduce((s, t) => s + t.duracion, 0), n.porCompas, donde);
        for (const { notas, dedos } of c) {
          const alturas = notas.map((x) => x.midi);
          assert.ok(alturas.every((m, k) => m >= 21 && m <= 108 && (!k || m > alturas[k - 1])), donde);
          // Ningún acorde pasa de la octava.
          if (alturas.length) assert.ok(alturas.at(-1) - alturas[0] <= 12, donde);
          if (dedos.length > 1) {
            const orden = [...dedos].sort((a, b) => (mano === "derecha" ? a - b : b - a));
            assert.deepEqual(dedos, orden, donde);
          }
        }
        assert.ok(c.every((t) => [0.5, 1, 1.5, 2, 3, 4].includes(t.duracion)), donde);
      });
    assert.ok(crearMusicXml(n).includes("<score-partwise"));
  }
});

test("las octavas van en dosis: nunca más de cinco seguidas sin silencio", () => {
  for (const n of CAMINOS[0].niveles) for (const mano of MANOS) {
    let seguidas = 0;
    for (const t of leer(n[mano]).flat()) {
      seguidas = t.notas.length ? seguidas + 1 : 0;
      assert.ok(seguidas <= 5, `${n.id} ${mano}`);
    }
  }
});

test("notación con errores", () => {
  assert.throws(() => leer("H3"), /no válida/);
  assert.throws(() => leer("C3+C4(5)"), /incompleta/);
});

const nivel = CAMINOS[0].niveles[0];
let segundo = 0;
const c = (dia, extra = {}) => ({
  fecha: new Date(2027, 0, dia, 12, 0, segundo++).toISOString(), actividad: "tecnica", camino: "soltar", nivel: nivel.id, mano: "izquierda",
  modo: "metronomo", tempo: nivel.tempo[1], sensacion: "suelto", total: 10, limpios: 10, pulso: 1, sueltas: 1, ...extra,
});
const estado = (...r) => estadoMano(r, nivel, "izquierda");

test("un nivel queda listo en un día sin tropiezos o en dos días", () => {
  assert.equal(estado(), "nuevo");
  assert.equal(estado(c(1, { tempo: 60 })), "empezado");
  assert.equal(estado(c(1, { tempo: 60 }), c(1)), "listo");
  assert.equal(estado(c(1, { limpios: 5 }), c(1)), "casi");
  assert.equal(estado(c(1, { limpios: 5 }), c(1), c(1)), "casi");
  assert.equal(estado(c(1, { limpios: 5 }), c(1), c(2)), "listo");
  assert.equal(estado(c(1, { sueltas: 0.5 })), "empezado");
  assert.equal(estado(c(1, { parcial: true })), "empezado");
  assert.equal(estado(c(1), c(2), c(3, { sensacion: "tenso" })), "empezado");
  assert.equal(estadoNivel([c(1)], nivel), "empezado");
  assert.equal(estadoNivel([c(1), c(1, { mano: "derecha" })], nivel), "listo");
  assert.equal(nivelQueToca([c(1), c(1, { mano: "derecha" })], CAMINOS[0]), CAMINOS[0].niveles[1]);
});

test("el reto alterna Soltar con los otros caminos", () => {
  const dia = (n) => new Date(2027, 0, n, 18).getTime(), r = (n, camino) => c(n, { camino });
  const elegido = (h, n) => retoDelDia(h, dia(n)).camino.id;
  const historia = [];
  assert.equal(elegido(historia, 1), "soltar");
  const vistos = [];
  for (let n = 1; n <= 6; n++) {
    const id = elegido(historia, n);
    vistos.push(id);
    historia.push(r(n, id));
    assert.equal(elegido(historia, n), id); // el mismo durante todo el día
  }
  assert.deepEqual(vistos, ["soltar", "correr", "soltar", "saltar", "soltar", "correr"]);
});

test("mide si se sueltan las teclas", () => {
  const pasos = [0, 2].map((tiempo) => ({ compas: 1, tiempo, duracion: 1, notas: new Set([60, 72]), libres: new Set(), dibujos: [] }));
  const tocar = (largo) => {
    const t = new Toma(programar(pasos, [{ compas: 1, largo: 4 }]).eventos, { inicio: 0, tempo: 60, medirSuelta: true });
    for (const i of [0, 2000]) {
      t.pulsar(60, i, 50); t.pulsar(72, i, 50);
      t.soltar(60, i + 300); t.soltar(72, i + largo);
    }
    return t.resumen().sueltas;
  };
  assert.equal(tocar(900), 1);
  assert.equal(tocar(1800), 0);
});
