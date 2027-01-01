// Modo espera: sigue lo que tocas y avanza solo cuando el paso está completo. Sin DOM.

/** Compases que se tocan, en orden: con las dos casillas a la vista se va a la segunda. casillas: [[desde, hasta]]. */
export const recorrido = (compases, casillas = []) =>
  casillas.reduce((lista, [a, b]) =>
    (compases.includes(a - 1) && compases.includes(b + 1) ? lista.filter((c) => c < a || c > b) : lista), compases);

/**
 * Agrupa las notas dibujadas en pasos: todo lo que suena a la vez.
 * nota: { compas, tiempo, midi, gracia, ligada, adorno }
 * paso: { compas, tiempo, duracion, notas: Set<midi>, libres: Set<midi>, dibujos: nota[] }
 *
 * "libres" son las notas de adorno: se aceptan, pero no se exigen.
 */
export function agrupar(notas, casillas = []) {
  const tocados = recorrido([...new Set(notas.map((n) => n.compas))], casillas);

  const pasos = new Map();
  for (const nota of notas) {
    if (!tocados.includes(nota.compas)) continue;
    const clave = nota.compas * 1000 + Math.round(nota.tiempo * 96) / 96;
    if (!pasos.has(clave))
      pasos.set(clave, { clave, compas: nota.compas, tiempo: nota.tiempo, duracion: nota.duracion, notas: new Set(), libres: new Set(), dibujos: [] });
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

  /** Todo el fragmento, desde el principio. */
  reiniciar() {
    this.bucle = null; // { compas, inicio, fin }: pasos [inicio, fin) que se repiten
    this.vueltas = 0;
    this.#situar(0, this.pasos.length);
  }

  /** Continúa el fragmento desde un compás; lo anterior queda como estaba. */
  irA(compas) {
    const inicio = this.pasos.findIndex((p) => p.compas >= compas);
    if (inicio < 0) return false;
    this.bucle = null;
    this.vueltas = 0;
    this.#situar(inicio, this.pasos.length);
    return true;
  }

  /** Repite un solo compás hasta que se salga con irA() o reiniciar(). */
  repetir(compas) {
    const inicio = this.pasos.findIndex((p) => p.compas === compas);
    if (inicio < 0) return false;
    const fin = this.pasos.findLastIndex((p) => p.compas === compas) + 1;
    this.bucle = { compas, inicio, fin };
    this.vueltas = 0;
    this.#situar(inicio, fin);
    return true;
  }

  tieneNotas(compas) { return this.pasos.some((p) => p.compas === compas); }
  get actual() { return this.pasos[this.indice] ?? null; }
  get terminado() { return this.indice >= this.pasos.length; }
  get empezado() { return this.hechos.includes(true) || this.fallos.some((n) => n > 0); }

  /** Borra lo hecho en [inicio, fin) y se coloca al principio. */
  #situar(inicio, fin) {
    this.fallos ??= [];
    this.hechos ??= [];
    for (let i = inicio; i < fin; i++) {
      this.fallos[i] = 0;
      this.hechos[i] = false;
    }
    this.indice = inicio;
    this.#adelantadas.clear();
    this.#preparar();
  }

  #preparar() {
    this.#pendientes = new Set(this.actual?.notas);
    for (const n of this.#adelantadas) this.#pendientes.delete(n);
    this.#adelantadas.clear();
  }

  #vecino(paso) {
    const { bucle } = this;
    if (bucle && this.indice + paso >= bucle.fin) return this.pasos[bucle.inicio];
    if (bucle && this.indice + paso < bucle.inicio) return this.vueltas ? this.pasos[bucle.fin - 1] : undefined;
    return this.pasos[this.indice + paso];
  }

  #avanzar() {
    this.hechos[this.indice++] = true;
    if (this.bucle && this.indice >= this.bucle.fin) {
      const { inicio, fin } = this.bucle;
      this.vueltas++;
      const adelantadas = [...this.#adelantadas];
      for (let i = inicio; i < fin; i++) this.hechos[i] = false;
      this.indice = inicio;
      this.#adelantadas = new Set(adelantadas);
    }
    this.#preparar();
  }

  /** Devuelve "avanza", "acierto" (falta parte del acorde), "libre", "fallo" o "nada". */
  pulsar(nota) {
    const { actual } = this;
    if (!actual) return "nada";

    if (this.#pendientes.delete(nota)) {
      if (this.#pendientes.size) return "acierto";
      do this.#avanzar(); while (this.actual && !this.#pendientes.size);
      return "avanza";
    }

    // Repetir una nota del acorde mientras se busca otra no es un fallo.
    if (actual.notas.has(nota)) return "libre";
    if (actual.libres.has(nota) || this.#vecino(-1)?.libres.has(nota)) return "libre";

    // Con el acorde a medias, la otra mano puede adelantarse un poco.
    const aMedias = this.#pendientes.size < actual.notas.size;
    if (aMedias && this.#vecino(1)?.notas.has(nota)) {
      this.#adelantadas.add(nota);
      return "libre";
    }

    this.fallos[this.indice]++;
    return "fallo";
  }

  /** Solo cuenta los pasos tocados: al saltar a un compás, los omitidos no suman. */
  resumen() {
    const tocados = this.pasos.map((p, i) => ({ compas: p.compas, fallos: this.fallos[i], hecho: this.hechos[i] })).filter((p) => p.hecho);
    return {
      total: tocados.length,
      limpios: tocados.filter((p) => !p.fallos).length,
      compases: [...new Set(tocados.filter((p) => p.fallos).map((p) => p.compas))],
    };
  }
}
