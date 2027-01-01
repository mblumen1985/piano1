import test from "node:test";
import assert from "node:assert/strict";
import { crearPlan, bloquesDe, bloqueDe, anotar, reproducir, cumplido, pendientes, opcionesExtra, cambiar, porAprender, repasos, segundosDe, actualizar } from "../js/plan.js";
import { PIEZAS, pieza, partesDe } from "../js/piezas.js";

const a = (dia, hora = 12, minuto = 0) => new Date(2027, 0, dia, hora, minuto);
const v = (dia, desde, hasta, mano, extra = {}) => ({
  fecha: a(dia).toISOString(), actividad: "vals", modo: "espera", desde, hasta, mano, sensacion: "suelto", total: 20, limpios: 20, compases: [], ...extra });
const todas = (dia, desde, hasta, extra) => ["izquierda", "derecha", "juntas"].map((m) => v(dia, desde, hasta, m, extra));
const minutos = (p) => bloquesDe(p).filter((b) => !b.extra).reduce((s, b) => s + b.minutos, 0);
const trozo = (b) => `${b.desde}-${b.hasta} ${b.mano}`;
const de = (p, tipo) => p.bloques.find((b) => b.tipo === tipo);

test("primer día: media hora, sin repaso, y 15 minutos en un día corto", () => {
  const p = crearPlan([], a(1));
  assert.deepEqual(p.bloques.map((b) => b.tipo), ["suelta", "tecnica", "nuevo"]);
  assert.equal(trozo(de(p, "nuevo")), "5-12 izquierda");
  assert.equal(minutos(p), 30);
  p.breve = true;
  assert.equal(minutos(p), 15);
});

test("lo nuevo avanza por manos y luego por fragmentos", () => {
  const nuevo = (h) => trozo(de(crearPlan(h, a(5)), "nuevo"));
  assert.equal(nuevo([v(1, 5, 12, "izquierda")]), "5-12 derecha");
  assert.equal(nuevo([v(1, 5, 12, "izquierda", { sensacion: "tenso" })]), "5-12 izquierda");
  assert.equal(nuevo([v(1, 5, 12, "izquierda", { limpios: 10 })]), "5-12 izquierda");
  assert.equal(nuevo(todas(1, 5, 12)), "13-20 izquierda");
  assert.equal(nuevo([...todas(1, 5, 12), ...todas(2, 13, 20)]), "1-4 derecha"); // la izquierda descansa
  assert.equal(nuevo([v(1, 38, 45, "izquierda")]), "38-45 derecha"); // sigue lo que dejó a medias
  assert.equal(nuevo([v(1, 7, 7, "izquierda", { modo: "compas" })]), "5-12 izquierda"); // un compás suelto no cuenta
});

test("repaso: a 1, 3 y 7 días, y al día siguiente si hubo tensión", () => {
  const atraso = (h, dia) => Math.round(repasos(h, a(dia))[0].atraso / 864e5);
  assert.equal(atraso(todas(1, 5, 12), 2), 0);
  assert.equal(atraso([...todas(1, 5, 12), v(2, 5, 12, "juntas")], 5), 0);
  assert.equal(atraso([...todas(1, 5, 12), v(2, 5, 12, "juntas"), v(5, 5, 12, "juntas")], 12), 0);
  assert.equal(atraso([...todas(1, 5, 12), v(2, 5, 12, "juntas", { sensacion: "tenso" })], 3), 0);
  // Primero el más atrasado.
  const p = crearPlan([...todas(1, 5, 12), ...todas(3, 13, 20)], a(4));
  assert.equal(trozo(de(p, "repaso")), "5-12 juntas");
  assert.equal(minutos(p), 30);
});

test("con toda la pieza aprendida, trabaja el tempo", () => {
  const h = pieza("vals").fragmentos.flatMap((f) => partesDe(f).map((m) => v(1, f.desde, f.hasta, m)));
  assert.equal(porAprender(h, pieza("vals")), null);
  assert.equal(de(crearPlan(h, a(2)), "nuevo").modo, "metronomo");
});

test("el plan de hoy no cambia con lo que se practica hoy", () => {
  const h = todas(4, 5, 12);
  assert.deepEqual(crearPlan(h, a(4)).bloques, crearPlan([], a(4)).bloques);
});

test("cada práctica va a su bloque y se marca sola", () => {
  const p = crearPlan([], a(1)), h = [];
  const hacer = (c, s) => { h.push(c); return anotar(p, c, h, s); };
  hacer({ fecha: a(1).toISOString(), actividad: "calentamiento", sensacion: "suelto" }, 100);
  assert.ok(de(p, "suelta").hecho);
  hacer(v(1, 5, 12, "izquierda"), 600);
  assert.ok(!de(p, "nuevo").hecho);
  hacer(v(1, 7, 7, "izquierda", { modo: "compas" }), 700); // un compás de dentro también suma
  assert.ok(de(p, "nuevo").hecho);
  assert.equal(hacer(v(1, 46, 53, "izquierda"), 60), null); // práctica libre
  assert.equal(segundosDe(p), 1460);
  assert.deepEqual(pendientes(p).map((b) => b.tipo), ["tecnica"]);
  // Otro nivel también cuenta para el bloque de técnica, pero solo lo completa el tiempo.
  const t = { fecha: a(1).toISOString(), actividad: "tecnica", camino: "correr", nivel: "cinco", mano: "izquierda", modo: "espera", sensacion: "suelto", total: 1, limpios: 1 };
  hacer(t, 300);
  assert.ok(!cumplido(p));
  hacer(t, 60);
  assert.ok(cumplido(p));
});

test("el repaso termina antes si sale suelto", () => {
  const h = todas(1, 5, 12), p = crearPlan(h, a(2)), c = v(2, 5, 12, "juntas");
  anotar(p, { ...c, sensacion: "algo" }, h, 30);
  assert.ok(!de(p, "repaso").hecho);
  anotar(p, c, h, 30);
  assert.ok(de(p, "repaso").hecho);
});

test("si el plan nace a media práctica, recupera lo hecho hoy", () => {
  const h = [0, 2, 4, 30].map((m) => ({ ...v(1, 5, 12, "izquierda"), fecha: a(1, 12, m).toISOString() }));
  const p = reproducir(crearPlan(h, a(1, 13)), h);
  assert.equal(de(p, "nuevo").segundos, 60 + 120 + 120 + 60);
});

test("extras: segundo y tercer nivel, otro fragmento, sin repetir el plan", () => {
  const p = crearPlan([], a(1)), h = [];
  const niveles = [];
  for (let i = 0; i < 3; i++) {
    const [soltar] = opcionesExtra(h, p, a(1)).tecnica;
    niveles.push(soltar.nivel);
    p.bloques.push(soltar);
  }
  assert.deepEqual(niveles, ["abrir", "octavas", "seguidas"]);
  const [otro] = opcionesExtra(h, p, a(1)).piezas;
  assert.equal(trozo(otro), "13-20 izquierda");
  p.bloques.push(otro);
  assert.equal(trozo(opcionesExtra(h, p, a(1)).piezas[0]), "1-4 derecha");
  assert.equal(new Set(p.bloques.map((b) => b.id)).size, p.bloques.length);
  assert.equal(minutos(p), 30); // lo extra no aumenta la cuota
  for (const b of p.bloques) if (!b.extra) b.hecho = true;
  assert.ok(cumplido(p));
});

test("cambiar un bloque conserva su sitio y su tiempo", () => {
  const p = crearPlan([], a(1)), t = de(p, "tecnica"), n = { ...de(p, "nuevo"), segundos: 40 };
  const otro = cambiar(t, [], p, a(1));
  assert.equal(otro.camino, "correr");
  assert.equal(otro.id, t.id);
  const f = cambiar(n, [], p, a(1));
  assert.equal(trozo(f), "13-20 izquierda");
  assert.equal(f.segundos, 40);
  assert.equal(cambiar(de(p, "suelta"), [], p, a(1)), null);
});

test("fuera de los bloques de la pieza no se asigna nada", () => {
  const p = crearPlan([], a(1));
  assert.equal(bloqueDe(p, { actividad: "pieza", pieza: "vals", desde: 1, hasta: 12 }), null);
  assert.equal(bloqueDe(p, null), null);
});

test("un plan guardado antes de haber varias piezas sigue valiendo", () => {
  const viejo = { dia: "2027-01-01", bloques: [{ id: "nuevo", actividad: "vals", desde: 5, hasta: 12 }, { id: "suelta", actividad: "suelta" }] };
  assert.deepEqual(actualizar(viejo).bloques[0], { id: "nuevo", actividad: "pieza", pieza: "vals", desde: 5, hasta: 12 });
  assert.equal(actualizar(null), null);
});

test("el catálogo está bien formado", () => {
  for (const p of PIEZAS) {
    let siguiente = 1;
    for (const f of p.fragmentos) {
      assert.equal(f.desde, siguiente, `${p.id} ${f.desde}`);
      assert.ok(f.hasta >= f.desde && f.hasta - f.desde < 12, `${p.id} ${f.desde}`);
      siguiente = f.hasta + 1;
    }
    for (const d of p.soloDerecha) assert.ok(p.fragmentos.some((f) => f.desde === d));
    for (const i of p.empezar) assert.ok(p.fragmentos[i]);
  }
});
