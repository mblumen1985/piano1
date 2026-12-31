// Modo espera: sigue lo que tocas y avanza solo cuando el paso está completo. Sin DOM.

const PRIMERA_CASILLA = 36, SEGUNDA_CASILLA = 37;

/**
 * Agrupa las notas dibujadas en pasos: todo lo que suena a la vez.
 * nota: { compas, tiempo, midi, gracia, ligada, adorno }
 * paso: { compas, notas: Set<midi>, libres: Set<midi>, dibujos: nota[] }
 *
 * "libres" son las notas de adorno: se aceptan, pero no se exigen.
 */
export function agrupar(notas) {
  const compases = new Set(notas.map((n) => n.compas));
  // Con las dos casillas a la vista se va a la segunda, como en la repetición.
  const omitir = compases.has(SEGUNDA_CASILLA) && compases.has(PRIMERA_CASILLA - 1) ? PRIMERA_CASILLA : null;

  const pasos = new Map();
  for (const nota of notas) {
    if (nota.compas === omitir) continue;
    const clave = nota.compas * 1000 + Math.round(nota.tiempo * 24) / 24;
    if (!pasos.has(clave))
      pasos.set(clave, { clave, compas: nota.compas, notas: new Set(), libres: new Set(), dibujos: [] });
    const paso = pasos.get(clave);
    if (nota.gracia || nota.ligada) paso.libres.add(nota.midi);
    else {
      paso.notas.add(nota.midi);
      paso.dibujos.push(nota);
    }
    if (nota.adorno) for (const d of [-2, -1, 0, 1, 2]) paso.libres.add(nota.midi + d);
  }
  const ordenados = [...pasos.values()].sort((a, b) => a.clave - b.clave);

  // Un paso formado solo por notas ligadas no se toca: sus adornos (un trino que sigue) pasan al anterior.
  const salida = [];
  for (const paso of ordenados) {
    if (paso.notas.size) salida.push(paso);
    else if (salida.length) for (const n of paso.libres) salida.at(-1).libres.add(n);
  }
  return salida;
}

export class Seguidor {
  #pendientes = new Set();
  #adelantadas = new Set();

  constructor(pasos) {
    this.pasos = pasos;
    this.reiniciar();
  }

  reiniciar() {
    this.indice = 0;
    this.fallos = this.pasos.map(() => 0);
    this.#adelantadas.clear();
    this.#preparar();
  }

  get actual() { return this.pasos[this.indice] ?? null; }
  get terminado() { return this.indice >= this.pasos.length; }
  get empezado() { return this.indice > 0 || this.fallos[0] > 0; }

  #preparar() {
    this.#pendientes = new Set(this.actual?.notas);
    for (const n of this.#adelantadas) this.#pendientes.delete(n);
    this.#adelantadas.clear();
  }

  /** Devuelve "avanza", "acierto" (falta parte del acorde), "libre", "fallo" o "nada". */
  pulsar(nota) {
    const { actual } = this;
    if (!actual) return "nada";

    if (this.#pendientes.delete(nota)) {
      if (this.#pendientes.size) return "acierto";
      do {
        this.indice++;
        this.#preparar();
      } while (this.actual && !this.#pendientes.size);
      return "avanza";
    }

    // Repetir una nota del acorde mientras se busca otra no es un fallo.
    if (actual.notas.has(nota)) return "libre";
    if (actual.libres.has(nota) || this.pasos[this.indice - 1]?.libres.has(nota)) return "libre";

    // Con el acorde a medias, la otra mano puede adelantarse un poco.
    const aMedias = this.#pendientes.size < actual.notas.size;
    if (aMedias && this.pasos[this.indice + 1]?.notas.has(nota)) {
      this.#adelantadas.add(nota);
      return "libre";
    }

    this.fallos[this.indice]++;
    return "fallo";
  }

  resumen() {
    const compases = new Set();
    this.fallos.forEach((n, i) => { if (n) compases.add(this.pasos[i].compas); });
    return {
      total: this.pasos.length,
      limpios: this.fallos.filter((n) => !n).length,
      compases: [...compases],
    };
  }
}
