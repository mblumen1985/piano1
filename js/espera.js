// Modo espera en pantalla: marca el paso actual, colorea con discreción lo ya tocado,
// y permite pausar, repetir un compás o seguir desde él.
import { Seguidor, agrupar } from "./seguidor.js";

const $ = (id) => document.getElementById(id);
const lista = new Intl.ListFormat("es");
const VUELTAS_POR_CHEQUEO = 5;

const capa = (clase) => Object.assign(document.createElement("div"), { className: clase, hidden: true });
const colocar = (capa, { x, y, ancho, alto }) =>
  Object.assign(capa.style, { left: `${x}px`, top: `${y}px`, width: `${ancho}px`, height: `${alto}px` });

export class Espera {
  #seguidor = new Seguidor([]);
  #clave = null;
  #marca = capa("marca");
  #tramo = capa("tramo");
  #menu = $("menu-compas");
  #compases = [];
  #elegido = null;
  #conectado = false;
  #pausado = false;
  #preguntando = false;
  #fuerzas = [];
  #conResumen = false;
  #alEmpezar;
  #alTerminar;

  /** alEmpezar(): se vuelve a tocar. alTerminar(resumen): fragmento completo o varias vueltas de un compás. */
  constructor({ alEmpezar, alTerminar }) {
    this.#alEmpezar = alEmpezar;
    this.#alTerminar = alTerminar;
    $("reiniciar").addEventListener("click", () => this.reiniciar());
    $("pausa").addEventListener("click", () => this.#pausar(!this.#pausado));
    $("salir-compas").addEventListener("click", () => this.volverAlFragmento());
    $("partitura").addEventListener("click", (e) => this.#elegir(e));
    $("compas-repetir").addEventListener("click", () => this.#repetir(this.#elegido.compas));
    $("compas-seguir").addEventListener("click", () => this.#seguirDesde(this.#elegido.compas));
    $("compas-cerrar").addEventListener("click", () => this.#cerrarMenu());
    addEventListener("keydown", (e) => { if (e.key === "Escape") this.#cerrarMenu(); });
  }

  set conectado(valor) {
    this.#conectado = valor;
    this.#mensaje();
  }

  /** Tras cada dibujo. Si el fragmento y la mano no cambian, conserva el avance. */
  preparar(notas, compases, clave) {
    const pasos = agrupar(notas);
    this.#compases = compases;
    this.#cerrarMenu();
    if (clave === this.#clave) this.#seguidor.pasos = pasos;
    else {
      this.#seguidor = new Seguidor(pasos);
      this.#empezar();
    }
    this.#clave = clave;
    $("partitura").append(this.#tramo, this.#marca);
    this.#pintar(false);
  }

  reiniciar() {
    this.#seguidor.reiniciar();
    this.#empezar();
    this.#pintar(true);
  }

  volverAlFragmento() {
    this.#seguirDesde(this.#seguidor.bucle.compas);
  }

  /** Tras el chequeo de un compás repetido: otra tanda, sin salir de él. */
  otraTanda() {
    this.#repetir(this.#seguidor.bucle.compas);
  }

  #repetir(compas) {
    this.#cerrarMenu();
    this.#seguidor.repetir(compas);
    this.#empezar();
    this.#pintar(true);
  }

  #seguirDesde(compas) {
    this.#cerrarMenu();
    this.#seguidor.irA(compas);
    this.#empezar();
    this.#pintar(true);
  }

  #empezar() {
    this.#fuerzas = [];
    this.#conResumen = false;
    this.#pausado = false;
    this.#preguntando = false;
    this.#alEmpezar();
  }

  #pausar(valor) {
    this.#pausado = valor;
    this.#cerrarMenu();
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
    if (resultado === "fallo") this.#marca.classList.add("duda");
    if (resultado !== "avanza") return;
    if (s.vueltas > vueltas) this.#cerrarVuelta(antes);
    else {
      if (antes === s.bucle?.inicio) this.#descolorear(s.bucle.inicio, s.bucle.fin);
      for (let i = antes; i < s.indice; i++) this.#colorear(i);
    }
    this.#marcar(true);
    this.#mensaje();
    if (s.terminado) this.#preguntar({ modo: "espera", ...s.resumen() });
  }

  /** Deja a la vista los colores de la vuelta hasta que empiece la siguiente. */
  #cerrarVuelta(desde) {
    const { bucle, fallos, vueltas } = this.#seguidor;
    if (desde === bucle.inicio) this.#descolorear(bucle.inicio, bucle.fin);
    for (let i = desde; i < bucle.fin; i++) this.#colorear(i);
    fallos.fill(0, bucle.inicio, bucle.fin);
    if (vueltas % VUELTAS_POR_CHEQUEO === 0) this.#preguntar({ modo: "compas", compas: bucle.compas, vueltas });
  }

  #preguntar(resumen) {
    this.#preguntando = true;
    const fuerza = Math.round(this.#fuerzas.reduce((a, b) => a + b, 0) / this.#fuerzas.length);
    this.#alTerminar({ ...resumen, fuerza });
  }

  #elegir(evento) {
    const base = $("partitura").getBoundingClientRect();
    const x = evento.clientX - base.left, y = evento.clientY - base.top;
    const lejos = (c) => Math.max(c.y - y, y - (c.y + c.alto), 0);
    const [cerca] = this.#compases.filter((c) => x >= c.x && x <= c.x + c.ancho).sort((a, b) => lejos(a) - lejos(b));
    if (!cerca || lejos(cerca) > 70 || cerca.compas === this.#elegido?.compas) return this.#cerrarMenu();
    this.#elegido = cerca;
    const hayNotas = this.#seguidor.tieneNotas(cerca.compas);
    $("compas-nombre").textContent = hayNotas ? `Compás ${cerca.compas}` : `Compás ${cerca.compas}: aquí no hay notas que seguir`;
    $("compas-repetir").hidden = $("compas-seguir").hidden = !hayNotas;
    this.#menu.hidden = false;
    // Debajo del compás; si no cabe, encima.
    const hoja = this.#menu.parentElement, marco = hoja.getBoundingClientRect();
    const { offsetWidth: ancho, offsetHeight: alto } = this.#menu;
    const arriba = base.top - marco.top + cerca.y, abajo = arriba + cerca.alto + 26;
    const izquierda = base.left - marco.left + cerca.x + cerca.ancho / 2 - ancho / 2;
    this.#menu.style.left = `${Math.max(8, Math.min(izquierda, marco.width - ancho - 8))}px`;
    this.#menu.style.top = `${abajo + alto + 8 <= marco.height ? abajo : Math.max(8, arriba - alto - 26)}px`;
    this.#pintarTramo();
  }

  #cerrarMenu() {
    this.#elegido = null;
    this.#menu.hidden = true;
    this.#pintarTramo();
  }

  /** Recuadro del compás elegido o del que se está repitiendo. */
  #pintarTramo() {
    const compas = this.#elegido?.compas ?? this.#seguidor.bucle?.compas;
    const caja = this.#compases.find((c) => c.compas === compas);
    this.#tramo.hidden = !caja;
    if (!caja) return;
    // Abarca también las notas que salen del pentagrama.
    const base = $("partitura").getBoundingClientRect().top;
    const notas = this.#seguidor.pasos.filter((p) => p.compas === compas)
      .flatMap((p) => p.dibujos.map(({ elemento }) => elemento.getBoundingClientRect()));
    const arriba = Math.min(caja.y, ...notas.map((n) => n.top - base)) - 5;
    const abajo = Math.max(caja.y + caja.alto, ...notas.map((n) => n.bottom - base)) + 5;
    colocar(this.#tramo, { x: caja.x, y: arriba, ancho: caja.ancho, alto: abajo - arriba });
  }

  #pintar(desplazar) {
    const s = this.#seguidor;
    this.#descolorear(0, s.pasos.length);
    s.hechos.forEach((hecho, i) => { if (hecho) this.#colorear(i); });
    this.#pintarTramo();
    this.#marcar(desplazar);
    this.#mensaje();
  }

  #colorear(i) {
    const clase = this.#seguidor.fallos[i] ? "repasar" : "bien";
    for (const { elemento } of this.#seguidor.pasos[i].dibujos) elemento.classList.add(clase);
  }

  #descolorear(desde, hasta) {
    for (const { dibujos } of this.#seguidor.pasos.slice(desde, hasta))
      for (const { elemento } of dibujos) elemento.classList.remove("bien", "repasar");
  }

  #marcar(desplazar) {
    const paso = this.#seguidor.actual;
    this.#marca.hidden = !paso;
    if (!paso) return;
    this.#marca.classList.toggle("duda", this.#seguidor.fallos[this.#seguidor.indice] > 0);
    this.#marca.classList.toggle("pausada", this.#pausado);
    const base = $("partitura").getBoundingClientRect();
    const cajas = paso.dibujos.map(({ elemento }) => elemento.getBoundingClientRect());
    const izquierda = Math.min(...cajas.map((c) => c.left)), derecha = Math.max(...cajas.map((c) => c.right));
    const arriba = Math.min(...cajas.map((c) => c.top)), abajo = Math.max(...cajas.map((c) => c.bottom));
    colocar(this.#marca, {
      x: izquierda - base.left - 7, y: arriba - base.top - 8, ancho: derecha - izquierda + 14, alto: abajo - arriba + 16,
    });
    if (desplazar && (arriba < 0 || abajo > innerHeight))
      this.#marca.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  #mensaje() {
    const s = this.#seguidor;
    const vacio = !s.pasos.length;
    $("reiniciar").hidden = vacio || !s.empezado;
    $("pausa").hidden = vacio || s.terminado || !this.#conectado;
    $("pausa").textContent = this.#pausado ? "Continuar" : "Pausa";
    $("salir-compas").hidden = !s.bucle;
    $("conecta").hidden = this.#conectado;
    if (this.#clave === null) return;
    $("mensaje").textContent = this.#texto(s, vacio);
  }

  #texto(s, vacio) {
    if (vacio) return "Esta mano descansa en estos compases.";
    if (this.#pausado) return `En pausa: toca libre, la partitura no te sigue. Continuarás en el compás ${s.actual.compas}.`;
    if (s.bucle) {
      const vueltas = s.vueltas === 1 ? "1 vuelta" : `${s.vueltas} vueltas`;
      return `Repitiendo el compás ${s.bucle.compas}${s.vueltas ? ` · ${vueltas}` : ""}`;
    }
    if (s.terminado) return this.#conResumen ? this.#final(s.resumen()) : "Fragmento completo.";
    if (s.empezado) return `Compás ${s.actual.compas}`;
    return "Toca cuando quieras: la partitura te espera. Para repetir un compás, tócalo en la partitura.";
  }

  #final({ total, limpios, compases }) {
    const repaso = compases.length
      ? ` Para repasar: ${compases.length > 1 ? "compases" : "compás"} ${lista.format(compases.map(String))}.`
      : "";
    return `Fragmento completo. A la primera: ${limpios} de ${total}.${repaso}`;
  }
}
