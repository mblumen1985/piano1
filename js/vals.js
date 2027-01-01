// Pantalla del Vals: elige fragmento, mano y tamaño.
import { Practica } from "./practica.js";
import { siguienteTempo, vaBien } from "./ritmo.js";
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
  #practica;
  #dia;
  #cargando = null;

  constructor(piano, dia) {
    this.#dia = dia;
    this.#practica = new Practica($("practica-vals"), piano, {
      pieza: "Fragmento",
      animo: (resumen) => (resumen.modo !== "metronomo" ? "Así se graba el movimiento bueno. Sigue con esa sensación."
        : vaBien(resumen) ? "Suelto y a tempo: puedes subir un poco."
        : "La mano va bien. Repite a este tempo hasta que las notas y el pulso salgan solos."),
      guardar: (sensacion, { compas, ...datos }) => {
        const { desde, hasta, mano } = this.#vista;
        dia.registrar({ actividad: "vals", sensacion, desde: compas ?? desde, hasta: compas ?? hasta, mano, ...datos });
      },
      acciones: (sensacion, resumen, opciones) => dia.conPlan(
        resumen.modo === "metronomo" ? this.#proponerTempo(sensacion, resumen, opciones)
        : resumen.compas ? this.#proponerEnCompas(sensacion, resumen.compas)
        : this.#proponer(sensacion), sensacion),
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
    for (const opcion of document.getElementsByName("modo"))
      opcion.addEventListener("change", () => this.#cambiar({ modo: opcion.value }));
    $("compases").addEventListener("submit", (e) => {
      e.preventDefault();
      this.#cambiar(normalizar($("desde").valueAsNumber, $("hasta").valueAsNumber));
    });
    for (const id of ["desde", "hasta"]) $(id).max = ULTIMO_COMPAS;
  }

  /** Al salir de la pantalla no debe seguir sonando el metrónomo. */
  cerrar() { this.#practica.detener(); }

  /** Abre un fragmento concreto, por ejemplo desde Hoy o Progreso. */
  elegir({ desde, hasta, mano, modo }) { this.#cambiar({ desde, hasta, mano, modo }); }

  /** Carga la partitura la primera vez que se abre la pantalla. */
  abrir() {
    this.#cargando ??= this.#cargar();
    return this.#cargando;
  }

  async #cargar() {
    this.#practica.avisar("Cargando la partitura…");
    try {
      const respuesta = await fetch($("practica-vals").dataset.obra);
      if (!respuesta.ok) throw new Error(`Error ${respuesta.status}`);
      await this.#practica.cargar(await respuesta.text());
      this.#practica.avisar("");
      this.#dibujar();
    } catch (e) {
      console.warn(e);
      this.#cargando = null; // permite reintentar al volver a entrar
      this.#practica.avisar("No pude cargar la partitura. Revisa la conexión a internet y recarga la página.");
    }
  }

  #cambiar({ desde, hasta, mano, zoom, modo }) {
    const v = this.#vista;
    this.#vista = { desde: desde ?? v.desde, hasta: hasta ?? v.hasta, mano: mano ?? v.mano, zoom: zoom ?? v.zoom, modo: modo ?? v.modo };
    if (zoom === undefined) this.#practica.cerrarChequeo();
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

  #proponerEnCompas(sensacion, compas) {
    const volver = { texto: "Volver al fragmento", hacer: () => this.#practica.espera.volverAlFragmento() };
    const otra = (texto) => ({ texto, hacer: () => this.#practica.espera.repetir(compas) });
    const calentar = { texto: "Volver a mano suelta", hacer: () => { this.#practica.espera.volverAlFragmento(); location.hash = "suelta"; } };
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
    const repetir = { texto: "Repetir", hacer: () => this.#practica.espera.reiniciar() };
    const conMetronomo = { texto: "Probar con metrónomo", hacer: () => this.#cambiar({ modo: "metronomo" }) };
    const calentar = { texto: "Volver a mano suelta", hacer: () => { location.hash = "suelta"; } };
    if (sensacion === "dolor") return [{ texto: "Terminar por hoy", hacer: () => this.#practica.espera.reiniciar() }];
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

  /** Solo se propone subir el tempo con la mano suelta. */
  #proponerTempo(sensacion, resumen, opciones) {
    const { tempo } = resumen, nuevo = siguienteTempo(tempo, sensacion, vaBien(resumen));
    const tocarA = (valor, texto) => ({
      texto: `${texto} a ${valor}`,
      hacer: () => { this.#practica.pulso.tempo = valor; this.#practica.pulso.empezar(opciones); },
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
    this.#dia.situar("vals", { desde, hasta });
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
    this.#practica.ver({ ...this.#vista, clave: `${desde}-${hasta}-${mano}` });
  }
}
