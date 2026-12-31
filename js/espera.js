// Modo espera en pantalla: marca el paso actual y colorea con discreción lo ya tocado.
import { Seguidor, agrupar } from "./seguidor.js";

const $ = (id) => document.getElementById(id);
const lista = new Intl.ListFormat("es");

export class Espera {
  #seguidor = new Seguidor([]);
  #clave = null;
  #marca = document.createElement("div");
  #conectado = false;
  #fuerzas = [];
  #conResumen = false;
  #alEmpezar;
  #alTerminar;

  /** alEmpezar(): fragmento nuevo o reiniciado. alTerminar(resumen): fragmento completo. */
  constructor({ alEmpezar, alTerminar }) {
    this.#alEmpezar = alEmpezar;
    this.#alTerminar = alTerminar;
    this.#marca.className = "marca";
    $("reiniciar").addEventListener("click", () => this.reiniciar());
  }

  set conectado(valor) {
    this.#conectado = valor;
    this.#mensaje();
  }

  /** Tras cada dibujo. Si el fragmento y la mano no cambian, conserva el avance. */
  preparar(notas, clave) {
    const pasos = agrupar(notas);
    if (clave === this.#clave) this.#seguidor.pasos = pasos;
    else {
      this.#seguidor = new Seguidor(pasos);
      this.#empezar();
    }
    this.#clave = clave;
    $("partitura").append(this.#marca);
    for (let i = 0; i < this.#seguidor.indice; i++) this.#colorear(i);
    this.#marcar(false);
    this.#mensaje();
  }

  reiniciar() {
    this.#seguidor.reiniciar();
    this.#empezar();
    for (const { dibujos } of this.#seguidor.pasos)
      for (const { elemento } of dibujos) elemento.classList.remove("bien", "repasar");
    this.#marcar(true);
    this.#mensaje();
  }

  #empezar() {
    this.#fuerzas = [];
    this.#conResumen = false;
    this.#alEmpezar();
  }

  /** Los aciertos se enseñan después de preguntar por la tensión. */
  mostrarResumen() {
    this.#conResumen = true;
    this.#mensaje();
  }

  pulsar(nota, fuerza) {
    if (this.#seguidor.terminado) return;
    this.#fuerzas.push(fuerza);
    const antes = this.#seguidor.indice;
    const resultado = this.#seguidor.pulsar(nota);
    if (resultado === "fallo") this.#marca.classList.add("duda");
    if (resultado !== "avanza") return;
    for (let i = antes; i < this.#seguidor.indice; i++) this.#colorear(i);
    this.#marcar(true);
    this.#mensaje();
    if (this.#seguidor.terminado) {
      const fuerza = Math.round(this.#fuerzas.reduce((a, b) => a + b, 0) / this.#fuerzas.length);
      this.#alTerminar({ ...this.#seguidor.resumen(), fuerza });
    }
  }

  #colorear(i) {
    const clase = this.#seguidor.fallos[i] ? "repasar" : "bien";
    for (const { elemento } of this.#seguidor.pasos[i].dibujos) elemento.classList.add(clase);
  }

  #marcar(desplazar) {
    const paso = this.#seguidor.actual;
    this.#marca.hidden = !paso;
    if (!paso) return;
    this.#marca.classList.toggle("duda", this.#seguidor.fallos[this.#seguidor.indice] > 0);
    const base = $("partitura").getBoundingClientRect();
    const cajas = paso.dibujos.map(({ elemento }) => elemento.getBoundingClientRect());
    const izquierda = Math.min(...cajas.map((c) => c.left)), derecha = Math.max(...cajas.map((c) => c.right));
    const arriba = Math.min(...cajas.map((c) => c.top)), abajo = Math.max(...cajas.map((c) => c.bottom));
    Object.assign(this.#marca.style, {
      left: `${izquierda - base.left - 7}px`, top: `${arriba - base.top - 8}px`,
      width: `${derecha - izquierda + 14}px`, height: `${abajo - arriba + 16}px`,
    });
    if (desplazar && (arriba < 0 || abajo > innerHeight))
      this.#marca.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  #mensaje() {
    const s = this.#seguidor;
    const vacio = !s.pasos.length;
    $("reiniciar").hidden = vacio || !s.empezado;
    $("conecta").hidden = this.#conectado;
    if (this.#clave === null) return;
    if (vacio) $("mensaje").textContent = "Esta mano descansa en estos compases.";
    else if (s.terminado) $("mensaje").textContent = this.#conResumen ? this.#final(s.resumen()) : "Fragmento completo.";
    else if (s.empezado) $("mensaje").textContent = `Compás ${s.actual.compas}`;
    else $("mensaje").textContent = "Toca cuando quieras: la partitura te espera, sin prisa.";
  }

  #final({ total, limpios, compases }) {
    const repaso = compases.length
      ? ` Para repasar: ${compases.length > 1 ? "compases" : "compás"} ${lista.format(compases.map(String))}.`
      : "";
    return `Fragmento completo. A la primera: ${limpios} de ${total}.${repaso}`;
  }
}
