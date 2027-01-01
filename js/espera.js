// Modo espera: la partitura avanza contigo. Permite pausar, repetir un compás o seguir desde él.
import { Seguidor } from "./seguidor.js";

const VUELTAS_POR_CHEQUEO = 5;

export const listar = (compases) =>
  `${compases.length > 1 ? "compases" : "compás"} ${new Intl.ListFormat("es").format(compases.map(String))}`;

export class Espera {
  #ui;
  #lienzo;
  #pieza;
  #seguidor = new Seguidor([]);
  #clave = null;
  #activa = false;
  #conectado = false;
  #pausado = false;
  #preguntando = false;
  #fuerzas = [];
  #conResumen = false;
  #alEmpezar;
  #alTerminar;

  /** alEmpezar(): se vuelve a tocar. alTerminar(resumen): fragmento completo o varias vueltas de un compás. */
  constructor(ui, lienzo, { pieza, alEmpezar, alTerminar }) {
    this.#ui = ui;
    this.#pieza = pieza; // "Fragmento" o "Ejercicio"
    this.#lienzo = lienzo;
    this.#alEmpezar = alEmpezar;
    this.#alTerminar = alTerminar;
    this.#ui("reiniciar").addEventListener("click", () => this.reiniciar());
    this.#ui("pausa").addEventListener("click", () => this.#pausar(!this.#pausado));
    this.#ui("salir-compas").addEventListener("click", () => this.volverAlFragmento());
  }

  set conectado(valor) {
    this.#conectado = valor;
    if (this.#activa) this.#mensaje();
  }

  /** Tras cada dibujo o al volver a este modo. Con la misma clave conserva el avance. */
  activar(pasos, clave) {
    this.#activa = true;
    if (clave === this.#clave) this.#seguidor.pasos = pasos;
    else {
      this.#seguidor = new Seguidor(pasos);
      this.#clave = clave;
      this.#empezar();
    }
    this.#pintar(false);
  }

  /** La próxima activación empieza de cero, aunque la clave coincida. */
  olvidar() { this.#clave = null; }

  desactivar() {
    this.#activa = false;
    this.#preguntando = false;
    for (const id of ["reiniciar", "pausa", "salir-compas"]) this.#ui(id).hidden = true;
  }

  reiniciar() {
    this.#seguidor.reiniciar();
    this.#empezar();
    this.#pintar(true);
  }

  repetir(compas) {
    this.#seguidor.repetir(compas);
    this.#empezar();
    this.#pintar(true);
  }

  seguirDesde(compas) {
    this.#seguidor.irA(compas);
    this.#empezar();
    this.#pintar(true);
  }

  /** Recupera la marca y el mensaje después de escuchar. */
  retomar() {
    this.#marcar(true);
    this.#mensaje();
  }

  volverAlFragmento() { this.seguirDesde(this.#seguidor.bucle.compas); }

  #empezar() {
    this.#fuerzas = [];
    this.#conResumen = false;
    this.#pausado = false;
    this.#preguntando = false;
    this.#alEmpezar();
  }

  #pausar(valor) {
    this.#pausado = valor;
    this.#lienzo.cerrarMenu();
    this.#marcar(!valor);
    this.#mensaje();
  }

  /** Los aciertos se enseñan después de preguntar por la tensión. */
  mostrarResumen() {
    this.#conResumen = true;
    this.#mensaje();
  }

  pulsar(nota, fuerza) {
    const s = this.#seguidor;
    if (s.terminado || this.#pausado || this.#preguntando) return;
    this.#fuerzas.push(fuerza);
    const { indice: antes, vueltas } = s;
    const resultado = s.pulsar(nota);
    if (resultado === "fallo") this.#lienzo.dudar();
    if (resultado !== "avanza") return;
    if (s.vueltas > vueltas) this.#cerrarVuelta(antes);
    else {
      if (antes === s.bucle?.inicio) this.#lienzo.limpiar(s.pasos.slice(s.bucle.inicio, s.bucle.fin));
      for (let i = antes; i < s.indice; i++) this.#colorear(i);
    }
    this.#marcar(true);
    this.#mensaje();
    if (s.terminado) this.#preguntar({ modo: "espera", ...s.resumen() });
  }

  /** Deja a la vista los colores de la vuelta hasta que empiece la siguiente. */
  #cerrarVuelta(desde) {
    const { bucle, fallos, vueltas, pasos } = this.#seguidor;
    if (desde === bucle.inicio) this.#lienzo.limpiar(pasos.slice(bucle.inicio, bucle.fin));
    for (let i = desde; i < bucle.fin; i++) this.#colorear(i);
    fallos.fill(0, bucle.inicio, bucle.fin);
    if (vueltas % VUELTAS_POR_CHEQUEO === 0) this.#preguntar({ modo: "compas", compas: bucle.compas, vueltas });
  }

  #preguntar(resumen) {
    this.#preguntando = true;
    const fuerza = Math.round(this.#fuerzas.reduce((a, b) => a + b, 0) / this.#fuerzas.length);
    this.#alTerminar({ ...resumen, fuerza });
  }

  #colorear(i) {
    this.#lienzo.colorear(this.#seguidor.pasos[i], this.#seguidor.fallos[i] ? "repasar" : "bien");
  }

  #marcar(desplazar) {
    const s = this.#seguidor;
    this.#lienzo.marcar(s.actual, { duda: s.fallos[s.indice] > 0, pausada: this.#pausado, desplazar });
  }

  #pintar(desplazar) {
    const s = this.#seguidor;
    this.#lienzo.limpiar(s.pasos);
    s.hechos.forEach((hecho, i) => { if (hecho) this.#colorear(i); });
    this.#lienzo.recuadrar(s.bucle?.compas ?? null);
    this.#marcar(desplazar);
    this.#mensaje();
  }

  #mensaje() {
    const s = this.#seguidor;
    const vacio = !s.pasos.length;
    this.#ui("reiniciar").hidden = vacio || !s.empezado;
    this.#ui("pausa").hidden = vacio || s.terminado || !this.#conectado;
    this.#ui("pausa").textContent = this.#pausado ? "Continuar" : "Pausa";
    this.#ui("salir-compas").hidden = !s.bucle;
    this.#ui("mensaje").textContent = this.#texto(s, vacio);
  }

  #texto(s, vacio) {
    if (vacio) return "Esta mano descansa en estos compases.";
    if (this.#pausado) return `En pausa: toca libre, la partitura no te sigue. Continuarás en el compás ${s.actual.compas}.`;
    if (s.bucle) {
      const vueltas = s.vueltas === 1 ? "1 vuelta" : `${s.vueltas} vueltas`;
      return `Repitiendo el compás ${s.bucle.compas}${s.vueltas ? ` · ${vueltas}` : ""}`;
    }
    if (s.terminado) return this.#conResumen ? this.#final(s.resumen()) : `${this.#pieza} completo.`;
    if (s.empezado) return `Compás ${s.actual.compas}`;
    return "Toca cuando quieras: la partitura te espera. Para repetir o escuchar un compás, tócalo en la partitura.";
  }

  #final({ total, limpios, compases }) {
    const repaso = compases.length ? ` Para repasar: ${listar(compases)}.` : "";
    return `${this.#pieza} completo. A la primera: ${limpios} de ${total}.${repaso}`;
  }
}
