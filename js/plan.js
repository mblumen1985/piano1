// Qué toca cada día: técnica, lo nuevo y el repaso, según lo practicado antes. Sin DOM.
import { FRAGMENTOS } from "./fragmentos.js";
import { CAMINOS } from "./tecnica.js";
import { estadoNivel, retoDelDia } from "./caminos.js";
import { diaDe, tempoSuelto } from "./progreso.js";

export const MINUTOS = { suelta: 3, tecnica: 6, nuevo: 13, repaso: 8 };
const MINUTOS_BREVE = { suelta: 3, tecnica: 5, nuevo: 7 };
const MINUTOS_EXTRA = { suelta: 3, tecnica: 5, vals: 8 };
const ESPERA = [1, 3, 7, 14]; // días hasta el siguiente repaso, según los días seguidos sin tensión
const DIA = 864e5;

// Se aprende en el orden de la pieza, salvo el comienzo: en 1–4 solo toca la derecha y no conviene empezar por ahí.
const ORDEN = [1, 2, 0, ...FRAGMENTOS.keys()].filter((i, k, t) => t.indexOf(i) === k).map((i) => FRAGMENTOS[i]);
const SOLO_DERECHA = new Set([1, 70]); // fragmentos (por su primer compás) en los que la izquierda descansa
export const manosDe = (f) => (SOLO_DERECHA.has(f.desde) ? ["derecha"] : ["izquierda", "derecha", "juntas"]);

const mismo = (a, b) => a.desde === b.desde && a.hasta === b.hasta;
/** Tomas del fragmento entero; repetir un compás no cuenta. */
const tomasDe = (chequeos, f) =>
  chequeos.filter((c) => c.actividad === "vals" && mismo(c, f) && (c.modo === "espera" || c.modo === "metronomo"));

const salio = (c) => c.sensacion === "suelto" && c.total > 0 && c.limpios / c.total >= 0.85;
const manoLista = (chequeos, f, mano) => {
  const ultima = tomasDe(chequeos, f).findLast((c) => c.mano === mano);
  return Boolean(ultima && salio(ultima));
};
const manoQueToca = (chequeos, f) => manosDe(f).find((m) => !manoLista(chequeos, f, m)) ?? null;

/** Fragmento por aprender: el que ya estaba a medias o el siguiente de la pieza. */
export function porAprender(chequeos, evitar = []) {
  const libres = ORDEN.filter((f) => !evitar.some((e) => mismo(e, f)) && manoQueToca(chequeos, f));
  const ultimo = chequeos.findLast((c) => libres.some((f) => tomasDe([c], f).length));
  const f = libres.find((x) => ultimo && mismo(x, ultimo)) ?? libres[0];
  return f ? { ...f, mano: manoQueToca(chequeos, f) } : null;
}

/** Días seguidos, contando hacia atrás, en que salió sin tensión. */
function racha(tomas) {
  const dias = new Map();
  for (const c of tomas) dias.set(diaDe(c.fecha), (dias.get(diaDe(c.fecha)) ?? true) && c.sensacion === "suelto");
  const orden = [...dias].sort(([a], [b]) => b.localeCompare(a));
  const corte = orden.findIndex(([, bien]) => !bien);
  return corte < 0 ? orden.length : corte;
}

/** Fragmentos con alguna mano lista, del más atrasado al menos. Si hubo tensión, vuelven al día siguiente. */
export function repasos(chequeos, ahora, evitar = []) {
  return FRAGMENTOS.filter((f) => !evitar.some((e) => mismo(e, f))).flatMap((f) => {
    const mano = manosDe(f).findLast((m) => manoLista(chequeos, f, m));
    if (!mano) return [];
    const tomas = tomasDe(chequeos, f);
    const dias = ESPERA[Math.min(Math.max(racha(tomas) - 1, 0), ESPERA.length - 1)];
    return [{ ...f, mano, atraso: ahora - Date.parse(tomas.at(-1).fecha) - dias * DIA }];
  }).sort((a, b) => b.atraso - a.atraso);
}

const bloqueVals = (id, tipo, { desde, hasta, nombre, mano }, minutos, extra = {}) =>
  ({ id, actividad: "vals", tipo, desde, hasta, nombre, mano, minutos, segundos: 0, chequeos: 0, hecho: false, ...extra });
const bloqueTecnica = (id, { camino, nivel }, minutos, extra = {}) =>
  ({ id, actividad: "tecnica", tipo: "tecnica", camino: camino.id, nivel: nivel.id, nombre: nivel.titulo, minutos, segundos: 0, chequeos: 0, hecho: false, ...extra });
const bloqueSuelta = (id, minutos, extra = {}) =>
  ({ id, actividad: "suelta", tipo: "suelta", nombre: "Mano suelta", minutos, segundos: 0, chequeos: 0, hecho: false, ...extra });

/** Con todo aprendido, lo nuevo es ganar tempo en el fragmento más lento. */
const porAcelerar = (chequeos, evitar = []) => {
  const [f] = FRAGMENTOS.filter((x) => !evitar.some((e) => mismo(e, x))).map((x) => ({ ...x, mano: manosDe(x).at(-1) }))
    .sort((a, b) => (tempoSuelto(chequeos, a) ?? 0) - (tempoSuelto(chequeos, b) ?? 0));
  return f && { ...f, modo: "metronomo" };
};

/** Plan de un día a partir de lo practicado antes de ese día. */
export function crearPlan(chequeos, ahora) {
  const dia = diaDe(ahora), previos = chequeos.filter((c) => diaDe(c.fecha) < dia);
  const nuevo = porAprender(previos) ?? porAcelerar(previos);
  const [repaso] = repasos(previos, ahora, [nuevo]);
  const bloques = [
    bloqueSuelta("suelta", MINUTOS.suelta),
    bloqueTecnica("tecnica", retoDelDia(previos, ahora), MINUTOS.tecnica),
    bloqueVals("nuevo", "nuevo", nuevo, MINUTOS.nuevo + (repaso ? 0 : MINUTOS.repaso), nuevo.modo && { modo: nuevo.modo }),
    ...(repaso ? [bloqueVals("repaso", "repaso", repaso, MINUTOS.repaso)] : []),
  ];
  return { dia, breve: false, dolor: false, libre: 0, bloques };
}

/** Bloques a la vista: en un día corto, menos tiempo y sin repaso. */
export const bloquesDe = (plan) => plan.bloques
  .filter((b) => !plan.breve || b.tipo !== "repaso" || b.extra || b.hecho)
  .map((b) => (plan.breve && !b.extra && MINUTOS_BREVE[b.tipo] ? { ...b, minutos: MINUTOS_BREVE[b.tipo] } : b));

export const pendientes = (plan) => bloquesDe(plan).filter((b) => !b.hecho && !b.extra);
export const cumplido = (plan) => pendientes(plan).length === 0;

/** Bloque al que pertenece lo que se practica; null es práctica libre. */
export function bloqueDe(plan, lugar) {
  if (!lugar) return null;
  const bloques = bloquesDe(plan).filter((b) => b.actividad === lugar.actividad);
  const abierto = (lista) => lista.find((b) => !b.hecho) ?? lista.at(-1) ?? null;
  if (lugar.actividad === "suelta") return abierto(bloques);
  if (lugar.actividad === "tecnica")
    return abierto(bloques.filter((b) => b.nivel === lugar.nivel)) ?? bloques.find((b) => !b.hecho && !b.extra) ?? null;
  return abierto(bloques.filter((b) => lugar.desde >= b.desde && lugar.hasta <= b.hasta));
}

/** ¿Queda hecho? Por tiempo, o antes si ya se cumplió su objetivo. registro: el último chequeo, si lo hay. */
export function completo(bloque, registro, chequeos) {
  if (bloque.hecho) return true;
  if (!bloque.chequeos) return false;
  if (bloque.tipo === "suelta" || bloque.segundos >= bloque.minutos * 60) return true;
  if (bloque.tipo === "tecnica") {
    const nivel = CAMINOS.flatMap((c) => c.niveles).find((n) => n.id === bloque.nivel);
    return registro?.nivel === bloque.nivel && ["listo", "casi"].includes(estadoNivel(chequeos, nivel));
  }
  return bloque.tipo !== "nuevo" && Boolean(registro && tomasDe([registro], bloque).length && registro.mano === bloque.mano && salio(registro));
}

/** Opciones para seguir por gusto, sin repetir lo que ya está en el plan. */
export function opcionesExtra(chequeos, plan, ahora) {
  const id = (n) => `extra-${plan.bloques.length + 1}-${n}`, extra = { extra: true };
  const vistos = new Set([
    ...plan.bloques.map((b) => b.nivel), ...chequeos.filter((c) => diaDe(c.fecha) === plan.dia).map((c) => c.nivel),
  ]);
  const tecnica = CAMINOS.flatMap((camino) => {
    const nivel = camino.niveles.find((n) => !vistos.has(n.id) && estadoNivel(chequeos, n) !== "listo");
    return nivel ? [bloqueTecnica(id(camino.id), { camino, nivel }, MINUTOS_EXTRA.tecnica, extra)] : [];
  });
  const enPlan = plan.bloques.filter((b) => b.actividad === "vals");
  const nuevo = porAprender(chequeos, enPlan);
  const [repaso] = repasos(chequeos, ahora, [...enPlan, ...(nuevo ? [nuevo] : [])]);
  return {
    tecnica,
    vals: [
      ...(nuevo ? [bloqueVals(id("nuevo"), "extra", nuevo, MINUTOS_EXTRA.vals, extra)] : []),
      ...(repaso ? [bloqueVals(id("repaso"), "repaso", repaso, MINUTOS_EXTRA.vals, extra)] : []),
    ],
    suelta: [bloqueSuelta(id("suelta"), MINUTOS_EXTRA.suelta, extra)],
  };
}

/** Otra propuesta para un bloque sin terminar; null si no hay alternativa. */
export function cambiar(bloque, chequeos, plan, ahora) {
  const base = { id: bloque.id, segundos: bloque.segundos, minutos: bloque.minutos, ...(bloque.extra && { extra: true }) };
  if (bloque.tipo === "tecnica") {
    const i = CAMINOS.findIndex((c) => c.id === bloque.camino);
    for (let k = 1; k < CAMINOS.length; k++) {
      const camino = CAMINOS[(i + k) % CAMINOS.length];
      const nivel = camino.niveles.find((n) => estadoNivel(chequeos, n) !== "listo" && !plan.bloques.some((b) => b.nivel === n.id));
      if (nivel) return { ...bloqueTecnica(bloque.id, { camino, nivel }, bloque.minutos), ...base };
    }
    return null;
  }
  if (bloque.actividad !== "vals") return null;
  const otros = plan.bloques.filter((b) => b.actividad === "vals");
  if (bloque.tipo === "repaso") {
    const lista = repasos(chequeos, ahora, otros.filter((b) => b.id !== bloque.id));
    const i = lista.findIndex((f) => mismo(f, bloque)), f = lista[(i + 1) % lista.length];
    return f && !mismo(f, bloque) ? { ...bloqueVals(bloque.id, bloque.tipo, f, bloque.minutos), ...base } : null;
  }
  // Recorre la pieza en orden y vuelve al principio.
  const i = ORDEN.findIndex((f) => mismo(f, bloque));
  for (let k = 1; k < ORDEN.length; k++) {
    const f = ORDEN[(i + k) % ORDEN.length], mano = manoQueToca(chequeos, f);
    if (mano && !otros.some((b) => mismo(b, f))) return { ...bloqueVals(bloque.id, bloque.tipo, { ...f, mano }, bloque.minutos), ...base };
  }
  return null;
}

const PAUSA_ESTIMADA = 300; // s: huecos mayores entre chequeos no cuentan

/** Reconstruye el avance de hoy con los chequeos guardados, si el plan se crea a media práctica. */
export function reproducir(plan, chequeos) {
  const deHoy = chequeos.filter((c) => diaDe(c.fecha) === plan.dia);
  let previa = null;
  for (const c of deHoy) {
    const hueco = previa === null ? 60 : (Date.parse(c.fecha) - previa) / 1000;
    previa = Date.parse(c.fecha);
    anotar(plan, c, chequeos.filter((x) => x.fecha <= c.fecha), hueco > PAUSA_ESTIMADA ? 60 : hueco);
  }
  return plan;
}

const lugarDe = (c) => ({ ...c, actividad: c.actividad === "calentamiento" ? "suelta" : c.actividad });

/** Suma un chequeo (y, si se indica, su tiempo) al bloque que le toca. Devuelve ese bloque. */
export function anotar(plan, chequeo, chequeos, segundos = 0) {
  const encontrado = bloqueDe(plan, lugarDe(chequeo));
  if (chequeo.sensacion === "dolor") plan.dolor = true;
  const bloque = encontrado && plan.bloques.find((b) => b.id === encontrado.id);
  if (!bloque) {
    plan.libre += segundos;
    return null;
  }
  bloque.segundos += segundos;
  bloque.chequeos++;
  bloque.hecho = completo({ ...bloque, minutos: encontrado.minutos }, chequeo, chequeos);
  return bloque;
}

export const segundosDe = (plan) => plan.libre + plan.bloques.reduce((s, b) => s + b.segundos, 0);
