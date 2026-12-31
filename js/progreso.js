// Cálculos sobre el historial y formato de la copia de respaldo. Sin DOM.
import { FRAGMENTOS } from "./fragmentos.js";
import { vaBien } from "./ritmo.js";

export const MANOS = ["izquierda", "derecha", "juntas"];
export const diaDe = (fecha) => new Date(fecha).toLocaleDateString("sv"); // AAAA-MM-DD, hora local

/** Mejor tempo tocado suelto y bien; null si aún no hay. */
export function tempoSuelto(chequeos, { desde, hasta, mano }) {
  const tempos = chequeos
    .filter((c) => c.modo === "metronomo" && c.sensacion === "suelto" && vaBien(c)
      && c.desde === desde && c.hasta === hasta && c.mano === mano)
    .map((c) => c.tempo);
  return tempos.length ? Math.max(...tempos) : null;
}

/** Una fila por fragmento y una celda por mano: { tempo, ultima } o null. */
export function tablaVals(chequeos) {
  return FRAGMENTOS.map((f) => ({
    ...f,
    manos: MANOS.map((mano) => {
      const suyos = chequeos.filter((c) => c.actividad === "vals" && c.desde === f.desde && c.hasta === f.hasta && c.mano === mano);
      return suyos.length ? { tempo: tempoSuelto(chequeos, { ...f, mano }), ultima: suyos.at(-1).sensacion } : null;
    }),
  }));
}

/** Últimos días con práctica, del más reciente al más antiguo. */
export function resumirDias(chequeos, dias, cuantos = 14) {
  const mapa = new Map();
  const de = (dia) => {
    if (!mapa.has(dia)) mapa.set(dia, { dia, segundos: 0, suelto: 0, algo: 0, tenso: 0, dolor: 0 });
    return mapa.get(dia);
  };
  for (const { dia, segundos } of dias) de(dia).segundos = segundos;
  for (const c of chequeos) de(diaDe(c.fecha))[c.sensacion]++;
  return [...mapa.values()].sort((a, b) => b.dia.localeCompare(a.dia)).slice(0, cuantos);
}

/** Compases que más veces quedaron por repasar en las últimas tomas. */
export function porRepasar(chequeos, { tomas = 30, cuantos = 5 } = {}) {
  const cuenta = new Map();
  for (const c of chequeos.filter((c) => c.actividad === "vals" && c.compases).slice(-tomas))
    for (const compas of c.compases) cuenta.set(compas, (cuenta.get(compas) ?? 0) + 1);
  return [...cuenta].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, cuantos)
    .map(([compas, veces]) => ({ compas, veces }));
}

const FORMATO = "piano-suelto";

export const crearCopia = (chequeos, dias) => JSON.stringify({ formato: FORMATO, version: 1, creada: new Date().toISOString(), chequeos, dias });

/** Lee y valida una copia; lanza un error con un texto para mostrar. */
export function leerCopia(texto) {
  let datos;
  try { datos = JSON.parse(texto); } catch { throw new Error("El archivo no es una copia de esta app."); }
  if (datos?.formato !== FORMATO || !Array.isArray(datos.chequeos) || !Array.isArray(datos.dias))
    throw new Error("El archivo no es una copia de esta app.");
  if (datos.version !== 1) throw new Error("La copia es de una versión más nueva de la app. Recarga la página e inténtalo otra vez.");
  const chequeos = datos.chequeos.filter((c) =>
    !Number.isNaN(Date.parse(c?.fecha)) && ["suelto", "algo", "tenso", "dolor"].includes(c.sensacion));
  const dias = datos.dias.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d?.dia) && d.segundos >= 0);
  return { chequeos, dias };
}

/** Solo lo que falta en la tablet: importar dos veces no duplica nada. */
export function novedades(actuales, copia) {
  const clave = (c) => `${c.fecha}|${c.actividad}`;
  const vistos = new Set(actuales.chequeos.map(clave));
  const segundos = new Map(actuales.dias.map((d) => [d.dia, d.segundos]));
  return {
    chequeos: copia.chequeos.filter((c) => !vistos.has(clave(c))).map(({ id, ...resto }) => resto),
    dias: copia.dias.filter((d) => d.segundos > (segundos.get(d.dia) ?? -1)),
  };
}
