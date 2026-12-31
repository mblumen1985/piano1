// Pantalla del Vals: elige fragmento, mano y tamaño.
import { Partitura } from "./partitura.js";
import { Espera } from "./espera.js";
import { Chequeo } from "./chequeo.js";
import { guardarChequeo } from "./registro.js";
import { FRAGMENTOS, ULTIMO_COMPAS, normalizar, indiceDe } from "./fragmentos.js";

const $ = (id) => document.getElementById(id);
const CLAVE = "vals";
const ZOOM = { min: 0.7, max: 2.2, paso: 0.15 };
const MANOS = ["izquierda", "derecha", "juntas"];

/** La mano izquierda va primero: es la que más tensión acumula. */
function leerVista() {
  let guardada = {};
  try { guardada = JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { /* datos dañados */ }
  return {
    ...normalizar(guardada.desde ?? FRAGMENTOS[1].desde, guardada.hasta ?? FRAGMENTOS[1].hasta),
    mano: MANOS.includes(guardada.mano) ? guardada.mano : "izquierda",
    zoom: guardada.zoom >= ZOOM.min && guardada.zoom <= ZOOM.max ? guardada.zoom : 1.3,
  };
}

export class PantallaVals {
  #vista = leerVista();
  #partitura = null;
  #cargando = null;
  #chequeo = new Chequeo($("chequeo-vals"));
  #espera = new Espera({
    alEmpezar: () => this.#chequeo.cerrar(),
    alTerminar: (resumen) => this.#preguntar(resumen),
  });

  constructor(piano) {
    piano.addEventListener("conexion", ({ detail }) => { this.#espera.conectado = detail.estado === "conectado"; });
    piano.addEventListener("pulsar", ({ detail }) => {
      if (this.#partitura && !$("vals").hidden) this.#espera.pulsar(detail.nota, detail.fuerza);
    });

    for (const [i, f] of FRAGMENTOS.entries())
      $("fragmento").append(new Option(`${f.desde}–${f.hasta} · ${f.nombre}`, i));
    $("fragmento").append(new Option("Otros compases", "otro"));

    $("fragmento").addEventListener("change", (e) => {
      if (e.target.value === "otro") return this.#abrirCompases();
      this.#cambiar(FRAGMENTOS[e.target.value]);
    });
    $("anterior").addEventListener("click", () => this.#saltar(-1));
    $("siguiente").addEventListener("click", () => this.#saltar(1));
    $("zoom-menos").addEventListener("click", () => this.#ampliar(-ZOOM.paso));
    $("zoom-mas").addEventListener("click", () => this.#ampliar(ZOOM.paso));
    for (const opcion of document.getElementsByName("mano"))
      opcion.addEventListener("change", () => this.#cambiar({ mano: opcion.value }));
    $("compases").addEventListener("submit", (e) => {
      e.preventDefault();
      this.#cambiar(normalizar($("desde").valueAsNumber, $("hasta").valueAsNumber));
    });
    for (const id of ["desde", "hasta"]) $(id).max = ULTIMO_COMPAS;

    // Redibuja al girar la tablet, cuando cambia el ancho disponible.
    let ancho = 0, espera;
    new ResizeObserver(([{ contentRect }]) => {
      if (!contentRect.width || contentRect.width === ancho) return;
      ancho = contentRect.width;
      clearTimeout(espera);
      espera = setTimeout(() => this.#mostrar(), 150);
    }).observe($("partitura"));
  }

  /** Carga la partitura la primera vez que se abre la pantalla. */
  abrir() {
    this.#cargando ??= this.#cargar();
    return this.#cargando;
  }

  async #cargar() {
    $("aviso-partitura").textContent = "Cargando la partitura…";
    try {
      const partitura = new Partitura($("partitura"));
      await partitura.cargar($("partitura").dataset.obra);
      this.#partitura = partitura;
      this.#dibujar();
      $("aviso-partitura").textContent = "";
    } catch (e) {
      console.warn(e);
      this.#cargando = null; // permite reintentar al volver a entrar
      $("aviso-partitura").textContent = "No pude cargar la partitura. Revisa la conexión a internet y recarga la página.";
    }
  }

  #cambiar({ desde, hasta, mano, zoom }) {
    const v = this.#vista;
    this.#vista = { desde: desde ?? v.desde, hasta: hasta ?? v.hasta, mano: mano ?? v.mano, zoom: zoom ?? v.zoom };
    try { localStorage.setItem(CLAVE, JSON.stringify(this.#vista)); } catch { /* sin espacio */ }
    this.#dibujar();
  }

  #saltar(direccion) {
    const actual = indiceDe(this.#vista);
    // Desde un tramo propio, salta al fragmento vecino más cercano.
    const destino = actual >= 0
      ? FRAGMENTOS[actual + direccion]
      : direccion > 0
        ? FRAGMENTOS.find((f) => f.desde > this.#vista.desde)
        : FRAGMENTOS.findLast((f) => f.desde < this.#vista.desde);
    if (destino) this.#cambiar(destino);
  }

  #ampliar(paso) {
    const zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, this.#vista.zoom + paso));
    this.#cambiar({ zoom: Math.round(zoom * 100) / 100 });
  }

  #preguntar(resumen) {
    const { mano } = this.#vista;
    const { compas, ...datos } = resumen;
    const { desde, hasta } = compas ? { desde: compas, hasta: compas } : this.#vista;
    this.#chequeo.preguntar({
      bien: "Así se graba el movimiento bueno. Sigue con esa sensación.",
      alResponder: (sensacion) => {
        guardarChequeo({ actividad: "vals", sensacion, desde, hasta, mano, ...datos });
        this.#espera.mostrarResumen();
      },
      acciones: (sensacion) => (compas ? this.#proponerEnCompas(sensacion, compas) : this.#proponer(sensacion)),
    });
  }

  #proponerEnCompas(sensacion, compas) {
    const volver = { texto: "Volver al fragmento", hacer: () => this.#espera.volverAlFragmento() };
    const otra = (texto) => ({ texto, hacer: () => this.#espera.otraTanda() });
    const calentar = { texto: "Volver a mano suelta", hacer: () => { this.#espera.volverAlFragmento(); location.hash = "suelta"; } };
    if (sensacion === "suelto") return [volver, otra("Repetirlo más")];
    if (sensacion === "algo") return [otra("Repetir más lento"), volver, calentar];
    if (sensacion === "dolor") return [{ ...volver, texto: "Terminar por hoy" }];
    if (this.#vista.mano !== "juntas") return [calentar, volver];
    const izquierda = () => this.#cambiar({ desde: compas, hasta: compas, mano: "izquierda" });
    return [{ texto: "Solo la mano izquierda", hacer: izquierda }, calentar];
  }

  /** La tensión decide qué sigue, no los aciertos. */
  #proponer(sensacion) {
    const { desde, hasta, mano } = this.#vista;
    const repetir = { texto: "Repetir", hacer: () => this.#espera.reiniciar() };
    const calentar = { texto: "Volver a mano suelta", hacer: () => { location.hash = "suelta"; } };
    if (sensacion === "dolor") return [{ texto: "Terminar por hoy", hacer: () => this.#espera.reiniciar() }];
    if (sensacion === "algo") return [{ ...repetir, texto: "Repetir más lento" }, calentar];
    if (sensacion === "tenso") {
      const opciones = [];
      if (mano === "juntas")
        opciones.push({ texto: "Solo la mano izquierda", hacer: () => this.#cambiar({ mano: "izquierda" }) });
      if (hasta > desde) {
        const mitad = desde + Math.floor((hasta - desde) / 2);
        opciones.push({ texto: `Solo compases ${desde}–${mitad}`, hacer: () => this.#cambiar({ desde, hasta: mitad }) });
      }
      return [...opciones, calentar];
    }
    if (mano === "izquierda") return [{ texto: "Ahora la derecha", hacer: () => this.#cambiar({ mano: "derecha" }) }, repetir];
    if (mano === "derecha") return [{ texto: "Ahora juntas", hacer: () => this.#cambiar({ mano: "juntas" }) }, repetir];
    const siguiente = FRAGMENTOS.find((f) => f.desde > desde);
    if (!siguiente) return [repetir];
    return [{
      texto: "Siguiente fragmento",
      hacer: () => this.#cambiar({ desde: siguiente.desde, hasta: siguiente.hasta, mano: "izquierda" }),
    }, repetir];
  }

  #abrirCompases() {
    $("compases").hidden = false;
    $("desde").focus();
  }

  #dibujar() {
    const { desde, hasta, mano, zoom } = this.#vista;
    const indice = indiceDe(this.#vista);
    $("fragmento").value = indice >= 0 ? indice : "otro";
    $("compases").hidden = indice >= 0;
    $("desde").value = desde;
    $("hasta").value = hasta;
    $("anterior").disabled = desde <= FRAGMENTOS[0].desde;
    $("siguiente").disabled = desde >= FRAGMENTOS.at(-1).desde;
    $("zoom-menos").disabled = zoom <= ZOOM.min;
    $("zoom-mas").disabled = zoom >= ZOOM.max;
    for (const opcion of document.getElementsByName("mano")) opcion.checked = opcion.value === mano;
    this.#mostrar();
  }

  #mostrar() {
    if (!this.#partitura) return;
    const { desde, hasta, mano } = this.#vista;
    this.#partitura.mostrar(this.#vista);
    this.#espera.preparar(this.#partitura.notas(this.#vista), this.#partitura.compases(this.#vista), `${desde}-${hasta}-${mano}`);
  }
}
