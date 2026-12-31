// Avance en los caminos de técnica y elección del reto del día. Sin DOM.
import { CAMINOS } from "./tecnica.js";
import { vaBien } from "./ritmo.js";
import { diaDe } from "./progreso.js";

const deTecnica = (chequeos) => chequeos.filter((c) => c.actividad === "tecnica");

/**
 * "nuevo", "empezado", "casi" (falta otro día) o "listo".
 * Listo: suelto y bien al tempo meta en dos días, o en uno si nunca hubo tropiezos.
 * Si la última toma fue tensa, el nivel vuelve a estar en curso.
 */
export function estadoMano(chequeos, nivel, mano) {
  const suyos = deTecnica(chequeos).filter((c) => c.nivel === nivel.id && c.mano === mano);
  if (!suyos.length) return "nuevo";
  const tomas = suyos.filter((c) => c.modo === "metronomo" && !c.parcial);
  const limpia = (c) => c.sensacion === "suelto" && vaBien(c);
  const buena = (c) => limpia(c) && c.tempo >= nivel.tempo[1];
  const primera = tomas.findIndex(buena);
  if (primera < 0 || ["tenso", "dolor"].includes(suyos.at(-1).sensacion)) return "empezado";
  const sinTropiezos = tomas.slice(0, primera).every(limpia) && suyos.every((c) => c.sensacion === "suelto");
  const dias = new Set(tomas.filter(buena).map((c) => diaDe(c.fecha)));
  return sinTropiezos || dias.size > 1 ? "listo" : "casi";
}

export function estadoNivel(chequeos, nivel) {
  const manos = ["izquierda", "derecha"].map((m) => estadoMano(chequeos, nivel, m));
  if (manos.every((e) => e === "listo")) return "listo";
  if (manos.every((e) => e === "listo" || e === "casi")) return "casi";
  return manos.every((e) => e === "nuevo") ? "nuevo" : "empezado";
}

/** Primer nivel sin terminar; con todos listos, el último, para mantenerlo. */
export const nivelQueToca = (chequeos, camino) =>
  camino.niveles.find((n) => estadoNivel(chequeos, n) !== "listo") ?? camino.niveles.at(-1);

/** Alterna Soltar, que es la prioridad, con el camino que lleve más tiempo sin tocarse. */
export function retoDelDia(chequeos, hoy = Date.now()) {
  const propios = deTecnica(chequeos);
  const ultimo = propios.at(-1);
  const soltar = CAMINOS[0], otros = CAMINOS.slice(1);
  let elegido;
  if (ultimo && diaDe(ultimo.fecha) === diaDe(hoy)) elegido = CAMINOS.find((c) => c.id === ultimo.camino) ?? soltar;
  else if (ultimo?.camino !== soltar.id) elegido = soltar;
  else {
    const ultimaVez = (c) => propios.findLast((r) => r.camino === c.id)?.fecha ?? "";
    elegido = [...otros].sort((a, b) => ultimaVez(a).localeCompare(ultimaVez(b)))[0];
  }
  return { camino: elegido, nivel: nivelQueToca(chequeos, elegido) };
}
