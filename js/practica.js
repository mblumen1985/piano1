// Zona de práctica: partitura con modo espera, metrónomo, menú de compás y chequeo de tensión.
// La usan el Vals y la Técnica, cada uno con su copia de la plantilla.
import { Partitura } from "./partitura.js";
import { Lienzo } from "./lienzo.js";
import { Espera } from "./espera.js";
import { Pulso } from "./pulso.js";
import { Chequeo } from "./chequeo.js";
import { agrupar } from "./seguidor.js";

export class Practica {
  #zona;
  #ui = (nombre) => this.#zona.querySelector(`.p-${nombre}`);
  #respuestas;
  #vista = null;
  #cargada = false;
  #pasos = [];
  #partitura;
  #chequeo;

  /**
   * pieza: "Fragmento" | "Ejercicio".
   * animo(resumen): texto cuando la mano está suelta. guardar(sensacion, resumen).
   * acciones(sensacion, resumen, opciones): qué se ofrece después; opciones repite la misma toma.
   */
  constructor(zona, piano, { pieza, ...respuestas }) {
    this.#zona = zona;
    this.#respuestas = respuestas;
    zona.classList.add("practica");
    zona.append(document.getElementById("plantilla-practica").content.cloneNode(true));
    this.#ui("salir-compas").textContent = `Volver al ${pieza.toLowerCase()}`;
    this.#partitura = new Partitura(this.#ui("partitura"));
    this.#chequeo = new Chequeo(this.#ui("chequeo"));
    const lienzo = new Lienzo(this.#ui, {
      hayNotas: (compas) => this.#pasos.some((p) => p.compas === compas),
      repetir: (compas) => (this.#conMetronomo ? this.pulso.empezar({ repetir: compas }) : this.espera.repetir(compas)),
      seguir: (compas) => (this.#conMetronomo ? this.pulso.empezar({ desde: compas }) : this.espera.seguirDesde(compas)),
    });
    const avisos = {
      pieza,
      alEmpezar: () => this.#chequeo.cerrar(),
      alTerminar: (resumen, opciones) => this.#preguntar(resumen, opciones),
    };
    this.lienzo = lienzo;
    this.espera = new Espera(this.#ui, lienzo, avisos);
    this.pulso = new Pulso(this.#ui, lienzo, avisos);

    piano.addEventListener("conexion", ({ detail }) => {
      const conectado = detail.estado === "conectado";
      this.espera.conectado = conectado;
      this.#ui("conecta").hidden = conectado;
    });
    piano.addEventListener("pulsar", ({ detail: { nota, fuerza, tiempo } }) => {
      if (!this.#cargada || !this.#visible) return;
      if (this.#conMetronomo) this.pulso.pulsar(nota, fuerza, tiempo);
      else this.espera.pulsar(nota, fuerza);
    });
    piano.addEventListener("soltar", ({ detail: { nota, tiempo } }) => {
      if (this.#conMetronomo) this.pulso.soltar(nota, tiempo);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.detener(); });

    // Redibuja al girar la tablet y al volver a esta pantalla (oculta mide 0).
    let ancho = 0, espera;
    new ResizeObserver(([{ contentRect }]) => {
      if (contentRect.width === ancho) return;
      ancho = contentRect.width;
      if (!ancho) return;
      clearTimeout(espera);
      espera = setTimeout(() => this.#mostrar(), 150);
    }).observe(this.#ui("partitura"));
  }

  get #visible() { return this.#zona.offsetParent !== null; }
  get #conMetronomo() { return this.#vista?.modo === "metronomo"; }

  avisar(texto) { this.#ui("aviso-partitura").textContent = texto; }
  cerrarChequeo() { this.#chequeo.cerrar(); }

  /** Al salir de la pantalla no debe seguir sonando el metrónomo. */
  detener() { this.pulso.detener(); }

  /** Quita la partitura mientras llega otra. */
  vaciar() {
    this.detener();
    this.#cargada = false;
    this.#ui("partitura").querySelector("svg")?.remove();
    this.lienzo.preparar([], []);
    this.lienzo.marcar(null);
  }

  async cargar(musicxml) {
    this.detener();
    this.#cargada = false;
    this.espera.olvidar();
    this.pulso.olvidar();
    await this.#partitura.cargar(musicxml);
    this.#cargada = true;
  }

  /** vista: { desde, hasta, mano, zoom, modo, clave, casillas, tempoInicial, medirSuelta, tema } */
  ver(vista) {
    this.#vista = vista;
    this.#mostrar();
  }

  #mostrar() {
    if (!this.#cargada || !this.#vista || !this.#visible) return;
    const vista = this.#vista;
    this.#partitura.mostrar(vista);
    const compases = this.#partitura.compases(vista);
    this.#pasos = agrupar(this.#partitura.notas(vista), vista.casillas);
    this.#partitura.destacar(vista, vista);
    this.lienzo.preparar(compases, this.#pasos);
    if (this.#conMetronomo) {
      this.espera.desactivar();
      this.pulso.activar(this.#pasos, compases, vista.clave, vista);
    } else {
      this.pulso.desactivar();
      this.espera.activar(this.#pasos, vista.clave);
    }
  }

  #preguntar(resumen, opciones) {
    this.#chequeo.preguntar({
      bien: this.#respuestas.animo(resumen),
      alResponder: (sensacion) => {
        this.#respuestas.guardar(sensacion, resumen, opciones);
        if (resumen.modo === "metronomo") this.pulso.mostrarResumen(resumen);
        else this.espera.mostrarResumen();
      },
      acciones: (sensacion) => this.#respuestas.acciones(sensacion, resumen, opciones),
    });
  }
}
