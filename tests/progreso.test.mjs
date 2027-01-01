import test from "node:test";
import assert from "node:assert/strict";
import { pieza } from "../js/piezas.js";
import { tempoSuelto, tablaPieza, resumirDias, porRepasar, crearCopia, leerCopia, novedades } from "../js/progreso.js";

const c = (extra) => ({ fecha: "2027-01-02T15:00:00.000Z", actividad: "vals", modo: "metronomo", desde: 5, hasta: 12, mano: "izquierda", sensacion: "suelto", tempo: 60, total: 10, limpios: 10, pulso: 1, compases: [], ...extra });
const donde = { pieza: "vals", desde: 5, hasta: 12, mano: "izquierda" };

test("el tempo suelto exige soltura, notas y pulso", () => {
  assert.equal(tempoSuelto([c({}), c({ tempo: 70, sensacion: "algo" }), c({ tempo: 80, pulso: 0.5 }), c({ tempo: 90, limpios: 5 }), c({ tempo: 100, mano: "derecha" })], donde), 60);
  assert.equal(tempoSuelto([], donde), null);
});

test("tabla por fragmentos, también con registros antiguos", () => {
  const fila = tablaPieza([c({}), c({ sensacion: "tenso", tempo: 70 })], pieza("vals"))[1];
  assert.deepEqual(fila.partes, [{ tempo: 60, ultima: "tenso" }, null, null]);
});

test("días en hora local, del más reciente al más antiguo", () => {
  const local = (d, h) => new Date(2027, 0, d, h).toISOString();
  const dias = resumirDias([c({ fecha: local(2, 23) }), c({ fecha: local(3, 1), sensacion: "algo" })], [{ dia: "2027-01-03", segundos: 90 }]);
  assert.deepEqual(dias.map((d) => [d.dia, d.segundos, d.suelto, d.algo]), [["2027-01-03", 90, 0, 1], ["2027-01-02", 0, 1, 0]]);
});

test("por repasar: solo lo que falla más de una vez", () => {
  assert.deepEqual(porRepasar([c({ compases: [7, 9] }), c({ compases: [7] }), { sensacion: "suelto" }]), [{ pieza: "vals", compas: 7, veces: 2 }]);
});

test("copia: ida y vuelta, sin duplicar y con validación", () => {
  const chequeos = [{ id: 1, ...c({}) }], dias = [{ dia: "2027-01-02", segundos: 100 }];
  const copia = leerCopia(crearCopia(chequeos, dias));
  assert.deepEqual(novedades({ chequeos, dias }, copia), { chequeos: [], dias: [] });
  const todo = novedades({ chequeos: [], dias: [{ dia: "2027-01-02", segundos: 50 }] }, copia);
  assert.equal(todo.chequeos.length, 1);
  assert.ok(!("id" in todo.chequeos[0]));
  assert.equal(todo.dias.length, 1);
  assert.throws(() => leerCopia("hola"), /no es una copia/);
  assert.throws(() => leerCopia('{"formato":"piano-suelto","version":9,"chequeos":[],"dias":[]}'), /más nueva/);
  assert.equal(leerCopia('{"formato":"piano-suelto","version":1,"chequeos":[{"fecha":"x"},null],"dias":[{}]}').chequeos.length, 0);
});
