// Pantalla del Vals: elige fragmento, mano y tamaño.
import { Partitura } from "./partitura.js";
import { Lienzo } from "./lienzo.js";
import { Espera } from "./espera.js";
import { Pulso } from "./pulso.js";
import { agrupar } from "./seguidor.js";
import { siguienteTempo, vaBien } from "./ritmo.js";
import { Chequeo } from "./chequeo.js";
import { guardarChequeo } from "./registro.js";
import { FRAGMENTOS, ULTIMO_COMPAS, normalizar, indiceDe } from "./fragmentos.js";

const $ = (id) => document.getElementById(id);
const CLAVE = "vals";
const ZOOM = { min: 0.7, max: 2.2, paso: 0.15 };
const MANOS = ["izquierda", "derecha", "juntas"];
const MODOS = ["espera", "metronomo"];

/** La mano izquierda va primero: es la que más tensión acumula. */
function leerVista() {
  let guardada = {};
  try { guardada = JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { /* datos dañados */ }
  return {
    ...normalizar(guardada.desde ?? FRAGMENTOS[1].desde, guardada.hasta ?? FRAGMENTOS[1].hasta),
    mano: MANOS.includes(guardada.mano) ? guardada.mano : "izquierda",
    modo: MODOS.includes(guardada.modo) ? guardada.modo : "espera",
    zoom: guardada.zoom >= ZOOM.min && guardada.zoom <= ZOOM.max ? guardada.zoom : 1.3,
  };
}

export class PantallaVals {
  #vista = leerVista();
  #partitura = null;
  #cargando = null;
  #chequeo = new Chequeo($("chequeo-vals"));
  #pasos = [];
  #lienzo = new Lienzo({
    hayNotas: (compas) => this.#pasos.some((p) => p.compas === compas),
    repetir: (compas) => (this.#conMetronomo ? this.#pulso.empezar({ repetir: compas }) : this.#espera.repetir(compas)),
    seguir: (compas) => (this.#conMetronomo ? this.#pulso.empezar({ desde: compas }) : this.#espera.seguirDesde(compas)),
  });
  #espera = new Espera(this.#lienzo, {
    alEmpezar: () => this.#chequeo.cerrar(),
    alTerminar: (resumen) => this.#preguntar(resumen),
  });
  #pulso = new Pulso(this.#lienzo, {
    alEmpezar: () => this.#chequeo.cerrar(),
    alTerminar: (resumen, opciones) => this.#preguntarPulso(resumen, opciones),
  });

  get #conMetronomo() { return this.#vista.modo === "metronomo"; }

  constructor(piano) {
    piano.addEventListener("conexion", ({ detail }) => {
      const conectado = detail.estado === "conectado";
      this.#espera.conectado = conectado;
      $("conecta").hidden = conectado;
    });
    piano.addEventListener("pulsar", ({ detail: { nota, fuerza, tiempo } }) => {
      if (!this.#partitura || $("vals").hidden) return;
      if (this.#conMetronomo) this.#pulso.pulsar(nota, fuerza, tiempo);
      else this.#espera.pulsar(nota, fuerza);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.cerrar(); });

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
    for (const opcion of document.getElementsByName("modo"))
      opcion.addEventListener("change", () => this.#cambiar({ modo: opcion.value }));
    $("compases").addEventListener("submit", (e) => {
      e.preventDefault();
      this.#cambiar(normalizar($("desde").valueAsNumber, $("hasta").valueAsNumber));
    });
    for (const id of ["desde", "hasta"]) $(id).max = ULTIMO_COMPAS;

    // Redibuja al girar la tablet y al volver a esta pantalla (oculta mide 0).
    let ancho = 0, espera;
    new ResizeObserver(([{ contentRect }]) => {
      if (contentRect.width === ancho) return;
      ancho = contentRect.width;
      if (!ancho) return;
      clearTimeout(espera);
      espera = setTimeout(() => this.#mostrar(), 150);
    }).observe($("partitura"));
  }

  /** Al salir de la pantalla no debe seguir sonando el metrónomo. */
  cerrar() { this.#pulso.detener(); }

  /** Abre un fragmento concreto, por ejemplo desde la pantalla de progreso. */
  elegir({ desde, hasta, mano }) { this.#cambiar({ desde, hasta, mano }); }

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

  #cambiar({ desde, hasta, mano, zoom, modo }) {
    const v = this.#vista;
    this.#vista = { desde: desde ?? v.desde, hasta: hasta ?? v.hasta, mano: mano ?? v.mano, zoom: zoom ?? v.zoom, modo: modo ?? v.modo };
    if (zoom === undefined) this.#chequeo.cerrar();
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
    const otra = (texto) => ({ texto, hacer: () => this.#espera.repetir(compas) });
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
    const conMetronomo = { texto: "Probar con metrónomo", hacer: () => this.#cambiar({ modo: "metronomo" }) };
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
    if (mano === "izquierda") return [{ texto: "Ahora la derecha", hacer: () => this.#cambiar({ mano: "derecha" }) }, repetir, conMetronomo];
    if (mano === "derecha") return [{ texto: "Ahora juntas", hacer: () => this.#cambiar({ mano: "juntas" }) }, repetir, conMetronomo];
    const siguiente = FRAGMENTOS.find((f) => f.desde > desde);
    if (!siguiente) return [conMetronomo, repetir];
    return [{
      texto: "Siguiente fragmento",
      hacer: () => this.#cambiar({ desde: siguiente.desde, hasta: siguiente.hasta, mano: "izquierda" }),
    }, repetir, conMetronomo];
  }

  #preguntarPulso(resumen, opciones) {
    this.#chequeo.preguntar({
      bien: vaBien(resumen) ? "Suelto y a tempo: puedes subir un poco." : "La mano va bien. Repite a este tempo hasta que las notas y el pulso salgan solos.",
      alResponder: (sensacion) => {
        guardarChequeo({ actividad: "vals", sensacion, mano: this.#vista.mano, ...resumen });
        this.#pulso.mostrarResumen(resumen);
      },
      acciones: (sensacion) => this.#proponerTempo(sensacion, resumen, opciones),
    });
  }

  /** Solo se propone subir el tempo con la mano suelta. */
  #proponerTempo(sensacion, resumen, opciones) {
    const { tempo } = resumen, nuevo = siguienteTempo(tempo, sensacion, vaBien(resumen));
    const tocarA = (valor, texto) => ({
      texto: `${texto} a ${valor}`,
      hacer: () => { this.#pulso.tempo = valor; this.#pulso.empezar(opciones); },
    });
    const sinMetronomo = { texto: "Seguir sin metrónomo", hacer: () => this.#cambiar({ modo: "espera" }) };
    const calentar = { texto: "Volver a mano suelta", hacer: () => { location.hash = "suelta"; } };
    if (sensacion === "dolor") return [{ texto: "Terminar por hoy", hacer: () => {} }];
    const cambio = nuevo > tempo ? "Subir" : nuevo < tempo ? "Bajar" : "Repetir";
    if (sensacion === "tenso") return [sinMetronomo, tocarA(nuevo, cambio), calentar];
    if (sensacion === "algo") return [tocarA(nuevo, cambio), sinMetronomo, calentar];
    return cambio === "Subir" ? [tocarA(nuevo, cambio), tocarA(tempo, "Repetir"), sinMetronomo] : [tocarA(tempo, "Repetir"), sinMetronomo];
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
    for (const opcion of document.getElementsByName("modo")) opcion.checked = opcion.value === this.#vista.modo;
    this.#mostrar();
  }

  #mostrar() {
    if (!this.#partitura || $("vals").hidden) return;
    const { desde, hasta, mano } = this.#vista, clave = `${desde}-${hasta}-${mano}`;
    this.#partitura.mostrar(this.#vista);
    const compases = this.#partitura.compases(this.#vista);
    this.#pasos = agrupar(this.#partitura.notas(this.#vista));
    this.#lienzo.preparar(compases, this.#pasos);
    if (this.#conMetronomo) {
      this.#espera.desactivar();
      this.#pulso.activar(this.#pasos, compases.map((c) => c.compas), clave);
    } else {
      this.#pulso.desactivar();
      this.#espera.activar(this.#pasos, clave);
    }
  }
}
