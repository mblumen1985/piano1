// Modo metrónomo: la partitura avanza sola a tempo y al final se analiza el ritmo.
import { Metronomo } from "./metronomo.js";
import { Toma, programar, TEMPO } from "./ritmo.js";
import { recorrido } from "./seguidor.js";
import { listar } from "./espera.js";

const VUELTAS = 5; // al repetir un compás
const CLAVE_TEMPOS = "tempos", CLAVE_SONIDO = "metronomo-sonido";

const leer = (clave, defecto) => {
  try { return JSON.parse(localStorage.getItem(clave)) ?? defecto; } catch { return defecto; }
};
const guardar = (clave, valor) => {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin espacio */ }
};

export class Pulso {
  #ui;
  #lienzo;
  #unidad = 1;
  #inicial = TEMPO.inicial;
  #medirSuelta = false;
  #metronomo = new Metronomo();
  #pasos = [];
  #compases = [];
  #clave = null;
  #activo = false;
  #tempos = leer(CLAVE_TEMPOS, {});
  #sonido = leer(CLAVE_SONIDO, true);
  #marcha = null; // { toma, inicio, negra, largo, inicios, compas, vuelta... }
  #cuadro = 0;
  #turno = 0; // invalida un arranque si se detiene mientras el audio despierta
  #resumen = null;
  #alEmpezar;
  #alTerminar;

  constructor(ui, lienzo, { alEmpezar, alTerminar }) {
    this.#ui = ui;
    this.#lienzo = lienzo;
    this.#alEmpezar = alEmpezar;
    this.#alTerminar = alTerminar;
    this.#ui("tocar").addEventListener("click", () => (this.#marcha ? this.detener() : this.empezar()));
    this.#ui("tempo-menos").addEventListener("click", () => this.#ajustar(-1));
    this.#ui("tempo-mas").addEventListener("click", () => this.#ajustar(1));
    this.#ui("sonido").addEventListener("click", () => {
      this.#sonido = !this.#sonido;
      this.#metronomo.sonido = this.#sonido;
      guardar(CLAVE_SONIDO, this.#sonido);
      this.#controles();
    });
  }

  /** Tempo guardado de un fragmento, aunque no sea el que está abierto en este modo. */
  tempoDe(clave, inicial = TEMPO.inicial) { return this.#tempos[clave] ?? inicial; }

  /** Recupera la marca y el mensaje después de escuchar. */
  retomar() {
    if (this.#marcha) return;
    this.#lienzo.marcar(this.#pasos[0]);
    this.#mensaje();
  }

  get tempo() { return this.#tempos[this.#clave] ?? this.#inicial; }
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

  activar(pasos, compases, clave, { casillas = [], tempoInicial = TEMPO.inicial, medirSuelta = false } = {}) {
    if (this.#marcha && clave === this.#clave) return this.#redibujar(pasos);
    this.detener();
    this.#activo = true;
    if (clave !== this.#clave) this.#resumen = null;
    this.#pasos = pasos;
    const tocados = recorrido(compases.map((c) => c.compas), casillas);
    this.#compases = compases.filter((c) => tocados.includes(c.compas));
    this.#unidad = this.#compases[0]?.unidad ?? 1;
    this.#clave = clave;
    this.#inicial = tempoInicial;
    this.#medirSuelta = medirSuelta;
    this.#prepararLuces(this.#compases[0]);
    this.#lienzo.limpiar(pasos);
    this.#lienzo.recuadrar(null);
    this.#lienzo.marcar(pasos[0]);
    this.#ui("pulso").hidden = false;
    this.#controles();
    this.#mensaje();
  }

  /** La partitura se volvió a dibujar (giro de la tablet, zoom) mientras se toca: sigue sin parar. */
  #redibujar(pasos) {
    const m = this.#marcha, nuevo = new Map(this.#pasos.map((p, i) => [p, pasos[i]]));
    const vuelta = m.inicio + m.vuelta * m.largoVuelta * m.negra;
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

  olvidar() { this.#resumen = null; }

  desactivar() {
    this.detener();
    this.#activo = false;
    this.#ui("pulso").hidden = true;
  }

  /** Sin opciones, todo el fragmento. desde: a partir de un compás. repetir: solo ese, varias vueltas. */
  async empezar({ desde = null, repetir = null } = {}) {
    this.detener();
    if (!this.#pasos.length) return;
    this.#resumen = null;
    this.#alEmpezar();
    const compases = this.#compases.filter((c) => (repetir ? c.compas === repetir : c.compas >= (desde ?? 0)));
    const { eventos, inicios, largo } = programar(this.#pasos, compases, repetir ? VUELTAS : 1);
    const { tempo } = this, turno = ++this.#turno;
    if (!eventos.length) return;
    const unidad = this.#unidad, negra = 60000 / tempo / unidad;
    // Un compás entero de entrada, aunque el fragmento empiece en anacrusa.
    const entrada = compases[0].nominal, clics = [], marcar = (desdeNegra, dura, paso) => {
      for (let n = 0; n < dura - 1e-6; n += paso) clics.push({ segundo: (desdeNegra + n) * negra / 1000, acento: n === 0 });
    };
    marcar(0, entrada, unidad);
    for (const c of inicios) marcar(entrada + c.negra, c.largo, c.unidad);
    this.#lienzo.limpiar(this.#pasos);
    this.#lienzo.recuadrar(repetir);
    this.#lienzo.marcar(eventos[0].paso, { desplazar: true });
    let comienzo;
    try {
      comienzo = await this.#metronomo.empezar({ clics, sonido: this.#sonido });
    } catch (e) {
      console.warn(e);
      this.#ui("mensaje").textContent = "No pude iniciar el sonido del metrónomo. Recarga la página e inténtalo otra vez.";
      return;
    }
    if (turno !== this.#turno) return this.#metronomo.parar();
    const inicio = comienzo + entrada * negra;
    this.#marcha = {
      toma: new Toma(eventos, { inicio, tempo, unidad, medirSuelta: this.#medirSuelta }), inicio, negra, tempo, unidad,
      largo, largoVuelta: largo / (repetir ? VUELTAS : 1), inicios, entrada, vuelta: 0, actual: null,
      compases, compas: repetir, opciones: { desde, repetir },
    };
    this.#ui("partitura").dataset.inicio = inicio; // instante del primer pulso; lo usan las pruebas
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

  soltar(nota, tiempo) { this.#marcha?.toma.soltar(nota, tiempo); }

  mostrarResumen(resumen) {
    this.#resumen = resumen;
    this.#mensaje();
  }

  #avanzar() {
    const m = this.#marcha;
    if (!m) return;
    const ahora = performance.now(), negra = (ahora - m.inicio) / m.negra;
    const compas = m.inicios.findLast((c) => c.negra <= negra) ?? m.inicios[0];
    if (negra < 0) this.#encender(Math.floor((negra + m.entrada) / m.unidad));
    else if (negra < m.largo) {
      this.#prepararLuces(compas);
      this.#encender(Math.floor((negra - compas.negra) / compas.unidad));
    }

    const vuelta = Math.floor(negra / m.largoVuelta);
    if (vuelta > m.vuelta && negra < m.largo) {
      m.vuelta = vuelta;
      this.#lienzo.limpiar(this.#pasos);
    }
    for (const { paso } of m.toma.vencidos(ahora)) this.#lienzo.colorear(paso, "repasar");

    const actual = m.toma.eventos.findLast((e) => e.instante <= ahora) ?? m.toma.eventos[0];
    if (actual !== m.actual) {
      m.actual = actual;
      this.#lienzo.marcar(actual.paso, { desplazar: true });
    }
    this.#ui("mensaje").textContent = negra < 0
      ? `Entrada: ${Math.max(1, Math.floor((negra + m.entrada) / m.unidad) + 1)}`
      : `Compás ${compas.compas}${m.compas ? ` · vuelta ${Math.min(vuelta, VUELTAS - 1) + 1} de ${VUELTAS}` : ""}`;

    if (ahora > m.inicio + m.largo * m.negra + Math.min(m.toma.ventana, 300)) return this.#terminar();
    this.#cuadro = requestAnimationFrame(() => this.#avanzar());
  }

  #terminar() {
    const { toma, compas, compases, tempo, unidad, opciones } = this.#marcha;
    const toco = toma.eventos.some((e) => e.golpes.length);
    this.#metronomo.parar();
    this.#encender(null);
    this.#marcha = null;
    this.#lienzo.marcar(null);
    this.#controles();
    if (!toco) {
      this.#ui("mensaje").textContent = "No recibí ninguna nota. Mira si el piano está conectado y pulsa Empezar cuando quieras.";
      return;
    }
    this.#ui("mensaje").textContent = "Listo.";
    this.#alTerminar({ modo: "metronomo", tempo, ...(unidad !== 1 && { unidad }), ...toma.resumen(), desde: compas ?? compases[0].compas, hasta: compas ?? compases.at(-1).compas }, opciones);
  }

  /** Una luz por pulso del compás; solo cambia si cambia el compás. */
  #prepararLuces(compas) {
    const cuantas = compas ? Math.max(1, Math.ceil(compas.largo / compas.unidad - 1e-6)) : 0, luces = this.#ui("luces");
    if (luces.children.length !== cuantas) luces.replaceChildren(...Array.from({ length: cuantas }, () => document.createElement("i")));
  }

  #encender(tiempo) {
    [...this.#ui("luces").children].forEach((luz, i) => luz.classList.toggle("encendida", i === tiempo));
  }

  #controles() {
    if (!this.#activo) return;
    const marcha = Boolean(this.#marcha);
    this.#ui("tempo").textContent = this.tempo;
    this.#ui("figura").textContent = this.#unidad === 1.5 ? "♩. =" : this.#unidad === 2 ? "blanca =" : this.#unidad === 0.5 ? "♪ =" : "♩ =";
    this.#ui("tempo-menos").disabled = marcha || this.tempo <= TEMPO.min;
    this.#ui("tempo-mas").disabled = marcha || this.tempo >= TEMPO.max;
    this.#ui("tocar").textContent = marcha ? "Detener" : "Empezar";
    this.#ui("tocar").disabled = !this.#pasos.length;
    this.#ui("sonido").textContent = this.#sonido ? "Sonido: sí" : "Sonido: no";
    this.#ui("sonido").setAttribute("aria-pressed", this.#sonido);
  }

  #mensaje() {
    if (!this.#activo || this.#marcha) return;
    this.#ui("mensaje").textContent = !this.#pasos.length ? "Esta mano descansa en estos compases."
      : this.#resumen ? describir(this.#resumen)
      : "Elige un tempo cómodo y pulsa Empezar. Oirás un compás de entrada.";
  }
}

/** Resumen en palabras: primero notas y pulso, luego pistas. */
export function describir({ total, limpios, pulso, tendencia, compases, fuertes, sueltas }) {
  const frases = [
    `Notas: ${limpios} de ${total}.`,
    pulso >= 0.85 ? "Pulso parejo." : pulso >= 0.7 ? "Pulso bastante parejo." : "Pulso irregular.",
  ];
  if (sueltas !== undefined) frases.push(sueltas >= 0.8 ? "Soltaste a tiempo." : "Te quedas en las teclas: suelta en cuanto suenen.");
  if (tendencia === "corre") frases.push("Hacia el final corriste.");
  if (tendencia === "frena") frases.push("Hacia el final te frenaste.");
  if (compases.length) frases.push(`Para repasar: ${listar(compases)}.`);
  if (fuertes.length) frases.push(`Sonó fuerte en ${listar(fuertes)}: fíjate si ahí aprietas.`);
  return frases.join(" ");
}
