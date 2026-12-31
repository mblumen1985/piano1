// Pantalla de mano suelta: calentamiento guiado, siempre con la izquierda primero.
import { PASOS, PASOS_BREVES } from "./ejercicios.js";
import { gestos, evaluarCaidas, evaluarParejo } from "./medidas.js";
import { Animacion, formasDeMano } from "./figuras.js";
import { Chequeo } from "./chequeo.js";
import { guardarChequeo } from "./registro.js";

const $ = (id) => document.getElementById(id);
const CLAVE = "calentamiento";
const hoy = () => new Date().toLocaleDateString("sv"); // AAAA-MM-DD, hora local

export const calentamientoHecho = () => {
  try { return localStorage.getItem(CLAVE) === hoy(); } catch { return false; }
};

/** Ya hizo el calentamiento completo algún día anterior. */
const conocidos = () => {
  try { return (localStorage.getItem(CLAVE) ?? hoy()) < hoy(); } catch { return false; }
};

export class PantallaSuelta {
  #pasos = conocidos() ? PASOS_BREVES : PASOS;
  #indice = 0;
  #notas = [];
  #medido = false;
  #conectado = false;
  #reloj = null;
  #animacion = new Animacion($("figura"), $("figura-leyenda"));
  #chequeo = new Chequeo($("chequeo-suelta"));

  constructor(piano) {
    $("formas").append(formasDeMano());
    piano.addEventListener("conexion", ({ detail }) => {
      this.#conectado = detail.estado === "conectado";
      this.#pintarMedida();
    });
    piano.addEventListener("pulsar", ({ detail }) => this.#pulsar(detail));
    piano.addEventListener("soltar", ({ detail }) => this.#soltar(detail));
    $("ejercicio-siguiente").addEventListener("click", () => this.#ir(this.#indice + 1));
    $("ejercicio-anterior").addEventListener("click", () => this.#ir(this.#indice - 1));
    $("ejercicio-repetir").addEventListener("click", () => this.#ir(this.#indice));
    $("ejercicio-tiempo").addEventListener("click", () => this.#cronometrar());
    $("suelta-breve").hidden = this.#pasos === PASOS;
    $("suelta-completa").addEventListener("click", () => {
      this.#pasos = PASOS;
      $("suelta-breve").hidden = true;
      this.#ir(0);
    });
    this.#ir(0);
  }

  get #paso() { return this.#pasos[this.#indice]; }

  #ir(indice) {
    clearInterval(this.#reloj);
    if (indice >= this.#pasos.length) return this.#terminar();
    this.#indice = indice;
    this.#notas = [];
    this.#medido = false;
    this.#chequeo.cerrar();
    const { titulo, mano, lado, figura, formas, postura, pasos, atencion, segundos } = this.#paso;
    $("ejercicio").hidden = false;
    $("ejercicio-cuenta").textContent = `${indice + 1} de ${this.#pasos.length} · ${mano}`;
    $("ejercicio-titulo").textContent = titulo;
    $("ejercicio-postura").textContent = postura;
    this.#animacion.mostrar(figura, lado === "izquierda");
    $("formas").hidden = !formas;
    $("ejercicio-pasos").replaceChildren(...pasos.map((texto) =>
      Object.assign(document.createElement("li"), { textContent: texto })));
    $("ejercicio-atencion").textContent = atencion;
    $("ejercicio-tiempo").hidden = !segundos;
    $("ejercicio-tiempo").disabled = false;
    $("ejercicio-tiempo").textContent = `Empezar ${segundos} s`;
    $("ejercicio-anterior").disabled = indice === 0;
    $("ejercicio-siguiente").textContent = indice === this.#pasos.length - 1 ? "Terminar" : "Siguiente";
    this.#pintarMedida();
  }

  #cronometrar() {
    let quedan = this.#paso.segundos;
    const boton = $("ejercicio-tiempo");
    boton.disabled = true;
    boton.textContent = `${quedan} s`;
    this.#reloj = setInterval(() => {
      boton.textContent = --quedan > 0 ? `${quedan} s` : "Listo. Suelta.";
      if (quedan <= 0) clearInterval(this.#reloj);
    }, 1000);
  }

  #activo() { return this.#paso.medir && !this.#medido && !$("suelta").hidden && !$("ejercicio").hidden; }

  #pulsar({ nota, fuerza, tiempo }) {
    if (!this.#activo()) return;
    const { medir, cantidad } = this.#paso;
    if (medir === "parejo" && this.#notas.length >= cantidad) return;
    this.#notas.push({ nota, fuerza, inicio: tiempo, fin: null });
    this.#pintarMedida();
  }

  #soltar({ nota, tiempo }) {
    if (!this.#activo()) return;
    const abierta = this.#notas.findLast((n) => n.nota === nota && n.fin === null);
    if (!abierta) return;
    abierta.fin = tiempo;
    // Evalúa al soltar la última: hasta entonces no se sabe cuánto duró.
    const { medir, cantidad } = this.#paso;
    const hechos = medir === "caidas" ? gestos(this.#notas) : this.#notas;
    if (hechos.length >= cantidad && this.#notas.every((n) => n.fin !== null)) this.#medido = true;
    this.#pintarMedida();
  }

  #pintarMedida() {
    const { medir, cantidad } = this.#paso;
    const salida = $("ejercicio-medida");
    salida.hidden = !medir;
    if (!medir) return;
    const hechos = medir === "caidas" ? gestos(this.#notas) : this.#notas;
    if (this.#medido) salida.textContent = medir === "caidas" ? evaluarCaidas(hechos) : evaluarParejo(hechos);
    else if (!this.#conectado) salida.textContent = "Sin piano conectado también puedes hacerlo, pero no podré darte pistas.";
    else salida.textContent = `${medir === "caidas" ? "Caídas" : "Notas"}: ${Math.min(hechos.length, cantidad)} de ${cantidad}`;
  }

  #terminar() {
    $("ejercicio").hidden = true;
    this.#chequeo.preguntar({
      bien: "Conserva esa sensación. Si la pierdes más tarde, vuelve aquí.",
      alResponder: (sensacion) => {
        guardarChequeo({ actividad: "calentamiento", sensacion });
        if (sensacion === "suelto" || sensacion === "algo")
          try { localStorage.setItem(CLAVE, hoy()); } catch { /* sin espacio */ }
      },
      acciones: (sensacion) => {
        const ir = (texto, pantalla) => ({ texto, hacer: () => { this.#ir(0); location.hash = pantalla; } });
        const tecnica = ir("Reto de técnica", "tecnica"), vals = ir("Ir al Vals", "vals");
        const repetir = { texto: "Repetir los ejercicios", hacer: () => this.#ir(0) };
        if (sensacion === "suelto") return [tecnica, vals, repetir];
        if (sensacion === "algo") return [repetir, tecnica];
        return sensacion === "tenso" ? [repetir] : [{ texto: "Terminar por hoy", hacer: () => this.#ir(0) }];
      },
    });
  }
}
