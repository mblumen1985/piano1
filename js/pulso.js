// Modo metrónomo: la partitura avanza sola a tempo y al final se analiza el ritmo.
import { Metronomo } from "./metronomo.js";
import { Toma, programar, TEMPO } from "./ritmo.js";
import { recorrido } from "./seguidor.js";
import { listar } from "./espera.js";

const $ = (id) => document.getElementById(id);
const POR_COMPAS = 3;
const VUELTAS = 5; // al repetir un compás
const CLAVE_TEMPOS = "tempos", CLAVE_SONIDO = "metronomo-sonido";

const leer = (clave, defecto) => {
  try { return JSON.parse(localStorage.getItem(clave)) ?? defecto; } catch { return defecto; }
};
const guardar = (clave, valor) => {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin espacio */ }
};

export class Pulso {
  #lienzo;
  #metronomo = new Metronomo();
  #pasos = [];
  #compases = [];
  #clave = null;
  #activo = false;
  #tempos = leer(CLAVE_TEMPOS, {});
  #sonido = leer(CLAVE_SONIDO, true);
  #marcha = null; // { toma, inicio, pulso, pulsos, compas, vuelta }
  #cuadro = 0;
  #turno = 0; // invalida un arranque si se detiene mientras el audio despierta
  #resumen = null;
  #alEmpezar;
  #alTerminar;

  constructor(lienzo, { alEmpezar, alTerminar }) {
    this.#lienzo = lienzo;
    this.#alEmpezar = alEmpezar;
    this.#alTerminar = alTerminar;
    $("tocar").addEventListener("click", () => (this.#marcha ? this.detener() : this.empezar()));
    $("tempo-menos").addEventListener("click", () => this.#ajustar(-1));
    $("tempo-mas").addEventListener("click", () => this.#ajustar(1));
    $("sonido").addEventListener("click", () => {
      this.#sonido = !this.#sonido;
      this.#metronomo.sonido = this.#sonido;
      guardar(CLAVE_SONIDO, this.#sonido);
      this.#controles();
    });
  }

  get tempo() { return this.#tempos[this.#clave] ?? TEMPO.inicial; }
  set tempo(valor) {
    this.#tempos[this.#clave] = Math.min(TEMPO.max, Math.max(TEMPO.min, valor));
    guardar(CLAVE_TEMPOS, this.#tempos);
    this.#controles();
  }

  /** Pasos más finos en lo lento, como en un metrónomo de péndulo. */
  #ajustar(sentido) {
    const t = this.tempo + (sentido < 0 ? -1 : 0);
    this.tempo += sentido * (t < 60 ? 2 : t < 120 ? 4 : 6);
  }

  activar(pasos, compases, clave) {
    if (this.#marcha && clave === this.#clave) return this.#redibujar(pasos);
    this.detener();
    this.#activo = true;
    if (clave !== this.#clave) this.#resumen = null;
    this.#pasos = pasos;
    this.#compases = recorrido(compases);
    this.#clave = clave;
    this.#lienzo.limpiar(pasos);
    this.#lienzo.recuadrar(null);
    this.#lienzo.marcar(pasos[0]);
    $("pulso").hidden = false;
    this.#controles();
    this.#mensaje();
  }

  /** La partitura se volvió a dibujar (giro de la tablet, zoom) mientras se toca: sigue sin parar. */
  #redibujar(pasos) {
    const m = this.#marcha, nuevo = new Map(this.#pasos.map((p, i) => [p, pasos[i]]));
    const vuelta = m.inicio + m.vuelta * m.compases.length * POR_COMPAS * m.pulso;
    for (const e of m.toma.eventos) {
      e.paso = nuevo.get(e.paso);
      if (e.instante < vuelta - 1) continue;
      if (!e.pendientes.size) this.#lienzo.colorear(e.paso, "bien");
      else if (e.cerrado) this.#lienzo.colorear(e.paso, "repasar");
    }
    this.#pasos = pasos;
    this.#lienzo.recuadrar(m.compas);
    m.actual = null; // se marca de nuevo en el siguiente cuadro
  }

  desactivar() {
    this.detener();
    this.#activo = false;
    $("pulso").hidden = true;
  }

  /** Sin opciones, todo el fragmento. desde: a partir de un compás. repetir: solo ese, varias vueltas. */
  async empezar({ desde = null, repetir = null } = {}) {
    this.detener();
    if (!this.#pasos.length) return;
    this.#resumen = null;
    this.#alEmpezar();
    const compases = repetir ? [repetir] : this.#compases.filter((c) => c >= (desde ?? 0));
    const { eventos, pulsos } = programar(this.#pasos, compases, POR_COMPAS, repetir ? VUELTAS : 1);
    const { tempo } = this, turno = ++this.#turno;
    this.#lienzo.limpiar(this.#pasos);
    this.#lienzo.recuadrar(repetir);
    this.#lienzo.marcar(eventos[0].paso, { desplazar: true });
    let entrada;
    try {
      entrada = await this.#metronomo.empezar({ tempo, porCompas: POR_COMPAS, pulsos: POR_COMPAS + pulsos, sonido: this.#sonido });
    } catch (e) {
      console.warn(e);
      $("mensaje").textContent = "No pude iniciar el sonido del metrónomo. Recarga la página e inténtalo otra vez.";
      return;
    }
    if (turno !== this.#turno) return this.#metronomo.parar();
    const pulso = 60000 / tempo, inicio = entrada + POR_COMPAS * pulso;
    this.#marcha = {
      toma: new Toma(eventos, { inicio, tempo }), inicio, pulso, pulsos, tempo, vuelta: 0, actual: null,
      compases, compas: repetir, opciones: { desde, repetir },
    };
    $("partitura").dataset.inicio = inicio; // instante del primer pulso; lo usan las pruebas
    this.#controles();
    this.#cuadro = requestAnimationFrame(() => this.#avanzar());
  }

  detener() {
    this.#turno++;
    this.#metronomo.parar();
    cancelAnimationFrame(this.#cuadro);
    this.#encender(null);
    if (!this.#marcha) return;
    this.#marcha = null;
    this.#lienzo.recuadrar(null);
    this.#lienzo.marcar(this.#pasos[0]);
    this.#controles();
    this.#mensaje();
  }

  pulsar(nota, fuerza, tiempo) {
    const evento = this.#marcha?.toma.pulsar(nota, tiempo, fuerza);
    if (evento) this.#lienzo.colorear(evento.paso, "bien");
  }

  mostrarResumen(resumen) {
    this.#resumen = resumen;
    this.#mensaje();
  }

  #avanzar() {
    const m = this.#marcha;
    if (!m) return;
    const ahora = performance.now(), pulso = Math.floor((ahora - m.inicio) / m.pulso);
    if (pulso >= -POR_COMPAS && pulso < m.pulsos) this.#encender((pulso + POR_COMPAS) % POR_COMPAS);

    const vuelta = Math.floor(pulso / (m.compases.length * POR_COMPAS));
    if (vuelta > m.vuelta && pulso < m.pulsos) {
      m.vuelta = vuelta;
      this.#lienzo.limpiar(this.#pasos);
    }
    for (const { paso } of m.toma.vencidos(ahora)) this.#lienzo.colorear(paso, "repasar");

    const actual = m.toma.eventos.findLast((e) => e.instante <= ahora) ?? m.toma.eventos[0];
    if (actual !== m.actual) {
      m.actual = actual;
      this.#lienzo.marcar(actual.paso, { desplazar: true });
    }
    $("mensaje").textContent = pulso < 0
      ? `Entrada: ${pulso + POR_COMPAS + 1 > 0 ? pulso + POR_COMPAS + 1 : ""}`
      : `Compás ${m.compases[Math.min(m.compases.length - 1, Math.floor(pulso / POR_COMPAS) % m.compases.length)]}`
        + (m.compas ? ` · vuelta ${Math.min(vuelta, VUELTAS - 1) + 1} de ${VUELTAS}` : "");

    if (ahora > m.inicio + m.pulsos * m.pulso + Math.min(m.toma.ventana, 300)) return this.#terminar();
    this.#cuadro = requestAnimationFrame(() => this.#avanzar());
  }

  #terminar() {
    const { toma, compas, compases, tempo, opciones } = this.#marcha;
    const toco = toma.eventos.some((e) => e.golpes.length);
    this.#metronomo.parar();
    this.#encender(null);
    this.#marcha = null;
    this.#lienzo.marcar(null);
    this.#controles();
    if (!toco) {
      $("mensaje").textContent = "No recibí ninguna nota. Mira si el piano está conectado y pulsa Empezar cuando quieras.";
      return;
    }
    $("mensaje").textContent = "Listo.";
    this.#alTerminar({ modo: "metronomo", tempo, ...toma.resumen(), desde: compas ?? compases[0], hasta: compas ?? compases.at(-1) }, opciones);
  }

  #encender(tiempo) {
    [...$("luces").children].forEach((luz, i) => luz.classList.toggle("encendida", i === tiempo));
  }

  #controles() {
    if (!this.#activo) return;
    const marcha = Boolean(this.#marcha);
    $("tempo").textContent = this.tempo;
    $("tempo-menos").disabled = marcha || this.tempo <= TEMPO.min;
    $("tempo-mas").disabled = marcha || this.tempo >= TEMPO.max;
    $("tocar").textContent = marcha ? "Detener" : "Empezar";
    $("tocar").disabled = !this.#pasos.length;
    $("sonido").textContent = this.#sonido ? "Sonido: sí" : "Sonido: no";
    $("sonido").setAttribute("aria-pressed", this.#sonido);
  }

  #mensaje() {
    if (!this.#activo || this.#marcha) return;
    $("mensaje").textContent = !this.#pasos.length ? "Esta mano descansa en estos compases."
      : this.#resumen ? describir(this.#resumen)
      : "Elige un tempo cómodo y pulsa Empezar. Oirás un compás de entrada.";
  }
}

/** Resumen en palabras: primero notas y pulso, luego pistas. */
export function describir({ total, limpios, pulso, tendencia, compases, fuertes }) {
  const frases = [
    `Notas: ${limpios} de ${total}.`,
    pulso >= 0.85 ? "Pulso parejo." : pulso >= 0.7 ? "Pulso bastante parejo." : "Pulso irregular.",
  ];
  if (tendencia === "corre") frases.push("Hacia el final corriste.");
  if (tendencia === "frena") frases.push("Hacia el final te frenaste.");
  if (compases.length) frases.push(`Para repasar: ${listar(compases)}.`);
  if (fuertes.length) frases.push(`Sonó fuerte en ${listar(fuertes)}: fíjate si ahí aprietas.`);
  return frases.join(" ");
}
