// Pantalla de piezas: biblioteca y estudio por fragmentos, manos o voces.
import { Practica } from "./practica.js";
import { siguienteTempo, vaBien } from "./ritmo.js";
import { aprendidos } from "./plan.js";
import { leerObra } from "./registro.js";
import { anadirPropia, eliminarPropia } from "./propias.js";
import { PIEZAS, MANOS, VOCES, NOMBRE_MANO, pieza, partesDe, ordenDe, normalizar, indiceDe, ultimoCompas } from "./piezas.js";

const $ = (id) => document.getElementById(id);
const CLAVE = "vals"; // vista del Vals en versiones anteriores
const CLAVE_VISTAS = "piezas-vistas";
const ZOOM = { min: 0.6, max: 2.2, paso: 0.15 };
const MODOS = ["espera", "metronomo"];
const ARCHIVOS = JSON.parse($("archivos").textContent); // id de pieza → dirección con su huella

const leer = (clave) => {
  try { return JSON.parse(localStorage.getItem(clave)) ?? {}; } catch { return {}; }
};
const crear = (etiqueta, propiedades = {}, ...hijos) => {
  const e = Object.assign(document.createElement(etiqueta), propiedades);
  e.append(...hijos);
  return e;
};

export class PantallaPiezas {
  #pieza = null;
  #vista = null;
  #vistas = { ...("desde" in leer(CLAVE) && { vals: leer(CLAVE) }), ...leer(CLAVE_VISTAS) };
  #practica;
  #dia;
  #cargada = null; // pieza cuya partitura está lista
  #turno = 0;
  #tema = false;

  constructor(piano, dia) {
    this.#dia = dia;
    this.#practica = new Practica($("practica-pieza"), piano, {
      pieza: "Fragmento",
      animo: (resumen) => (resumen.modo !== "metronomo" ? "Así se graba el movimiento bueno. Sigue con esa sensación."
        : vaBien(resumen) ? "Suelto y a tempo: puedes subir un poco."
        : "La mano va bien. Repite a este tempo hasta que las notas y el pulso salgan solos."),
      guardar: (sensacion, { compas, ...datos }) => {
        const { desde, hasta, mano } = this.#vista;
        dia.registrar({ actividad: "pieza", pieza: this.#pieza.id, sensacion, desde: compas ?? desde, hasta: compas ?? hasta, mano, ...datos });
      },
      acciones: (sensacion, resumen, opciones) => dia.conPlan(
        resumen.modo === "metronomo" ? this.#proponerTempo(sensacion, resumen, opciones)
        : resumen.compas ? this.#proponerEnCompas(sensacion, resumen.compas)
        : this.#proponer(sensacion), sensacion),
    });

    $("biblioteca-volver").addEventListener("click", () => this.#biblioteca());
    $("anadir-partitura").addEventListener("change", async ({ target }) => {
      const [archivo] = target.files;
      if (!archivo) return;
      const { titulo, error } = await anadirPropia(archivo);
      target.value = "";
      this.#cargada = null; // puede haber reemplazado a la que estaba abierta
      this.#pintarBiblioteca();
      $("aviso-partituras").textContent = error ?? `«${titulo}» ya está en Mis partituras, al final de la lista.`;
    });
    $("fragmento").addEventListener("change", (e) => {
      if (e.target.value === "otro") return this.#abrirCompases();
      this.#cambiar(this.#pieza.fragmentos[e.target.value]);
    });
    $("anterior").addEventListener("click", () => this.#saltar(-1));
    $("siguiente").addEventListener("click", () => this.#saltar(1));
    $("zoom-menos").addEventListener("click", () => this.#ampliar(-ZOOM.paso));
    $("zoom-mas").addEventListener("click", () => this.#ampliar(ZOOM.paso));
    $("voz").addEventListener("change", (e) => this.#cambiar({ mano: e.target.value || "juntas" }));
    $("tema").addEventListener("click", () => {
      this.#tema = !this.#tema;
      this.#dibujar();
    });
    for (const opcion of document.getElementsByName("mano"))
      opcion.addEventListener("change", () => this.#cambiar({ mano: opcion.value }));
    for (const opcion of document.getElementsByName("modo"))
      opcion.addEventListener("change", () => this.#cambiar({ modo: opcion.value }));
    $("compases").addEventListener("submit", (e) => {
      e.preventDefault();
      this.#cambiar(normalizar(this.#pieza, $("desde").valueAsNumber, $("hasta").valueAsNumber));
    });
    dia.addEventListener("cambio", () => { if (!$("piezas").hidden && !this.#pieza) this.#pintarBiblioteca(); });
  }

  /** Al salir de la pantalla no debe seguir sonando el metrónomo. */
  cerrar() { this.#practica.detener(); }

  /** Al entrar: la pieza que estaba abierta o la biblioteca. */
  abrir() {
    if (this.#pieza) this.#cargar();
    else this.#biblioteca();
  }

  /** Deja abierta una pieza, donde se quedó la última vez. */
  mostrar(id) { this.#abrirPieza(pieza(id)); }

  /** Abre un fragmento concreto, por ejemplo desde Hoy o Progreso. */
  elegir({ pieza: id, desde, hasta, mano, modo }) {
    this.#abrirPieza(pieza(id));
    this.#cambiar({ desde, hasta, mano, modo });
  }

  #biblioteca() {
    this.cerrar();
    this.#pieza = null;
    this.#dia.situar("piezas", null);
    $("estudio").hidden = true;
    $("biblioteca").hidden = false;
    this.#pintarBiblioteca();
  }

  #pintarBiblioteca() {
    const epocas = [...new Set(PIEZAS.map((p) => p.epoca))];
    $("biblioteca-lista").replaceChildren(...epocas.map((epoca) =>
      crear("section", {}, crear("h2", { textContent: epoca }), ...PIEZAS.filter((p) => p.epoca === epoca).map((p) => this.#ficha(p)))));
  }

  #ficha(p) {
    const activa = this.#dia.activas.includes(p.id), listos = aprendidos(this.#dia.chequeos, p);
    const plan = crear("button", {
      type: "button", className: `ligero${activa ? " puesta" : ""}`, textContent: activa ? "✓ En mi plan" : "Añadir a mi plan",
      onclick: () => { if (!this.#dia.alternarPieza(p.id)) plan.textContent = "Deja al menos una"; },
    });
    plan.setAttribute("aria-pressed", activa);
    return crear("article", { className: "obra" },
      crear("div", {}, crear("h3", { textContent: `${p.titulo}` }), crear("p", { textContent: `${p.autor}, ${p.obra}. ${p.nota}` }),
        crear("p", { className: "avance", textContent: `${listos} de ${p.fragmentos.length} fragmentos aprendidos` })),
      crear("div", { className: "opciones" }, crear("button", { type: "button", textContent: "Estudiar", onclick: () => { this.#abrirPieza(p); this.#cargar(); } }), plan,
        ...(p.propia ? [this.#eliminar(p)] : [])));
  }

  /** Pide confirmación en el mismo botón. */
  #eliminar(p) {
    const boton = crear("button", { type: "button", className: "enlace", textContent: "Eliminar" });
    boton.addEventListener("click", async () => {
      if (!boton.dataset.seguro) {
        boton.dataset.seguro = "1";
        boton.textContent = "¿Eliminar la partitura?";
        return;
      }
      await eliminarPropia(p.id);
      this.#dia.olvidarPieza(p.id);
      this.#pintarBiblioteca();
    });
    return boton;
  }

  #abrirPieza(p) {
    if (this.#pieza === p) return;
    this.cerrar();
    this.#practica.cerrarChequeo();
    this.#pieza = p;
    const guardada = this.#vistas[p.id] ?? {}, primero = ordenDe(p)[0];
    const partes = [...MANOS, ...(p.voces ? VOCES : [])];
    this.#vista = {
      ...normalizar(p, guardada.desde ?? primero.desde, guardada.hasta ?? primero.hasta),
      mano: partes.includes(guardada.mano) ? guardada.mano : partesDe(primero)[0],
      modo: MODOS.includes(guardada.modo) ? guardada.modo : "espera",
      zoom: guardada.zoom >= ZOOM.min && guardada.zoom <= ZOOM.max ? guardada.zoom : p.zoom ?? 1.3,
    };
    $("biblioteca").hidden = true;
    $("estudio").hidden = false;
    $("pieza-titulo").textContent = `${p.autor}: ${p.titulo}`;
    if (p.propia) $("pieza-creditos").textContent = p.creditos;
    else $("pieza-creditos").innerHTML = `${p.titulo}, ${p.obra}, de ${p.autor}. ${p.creditos}`; // texto del catálogo, con enlaces
    $("fragmento").replaceChildren(...p.fragmentos.map((f, i) => new Option(`${f.desde}–${f.hasta} · ${f.nombre}`, i)), new Option("Otros compases", "otro"));
    for (const id of ["desde", "hasta"]) $(id).max = ultimoCompas(p);
    $("voz").hidden = $("tema").hidden = !p.voces;
  }

  async #cargar() {
    const p = this.#pieza, turno = ++this.#turno;
    if (this.#cargada === p) return this.#dibujar();
    this.#cargada = null;
    this.#practica.vaciar();
    this.#practica.avisar("Cargando la partitura…");
    try {
      const musicxml = p.propia ? (await leerObra(p.id)).musicxml : await this.#descargar(p);
      if (turno !== this.#turno) return; // se abrió otra pieza mientras tanto
      await this.#practica.cargar(musicxml);
      if (turno !== this.#turno) return;
      this.#cargada = p;
      this.#practica.avisar("");
      this.#dibujar();
    } catch (e) {
      if (turno !== this.#turno) return;
      console.warn(e);
      this.#practica.avisar("No pude cargar la partitura. Revisa la conexión a internet y recarga la página.");
    }
  }

  async #descargar(p) {
    const respuesta = await fetch(ARCHIVOS[p.id]);
    if (!respuesta.ok) throw new Error(`Error ${respuesta.status}`);
    return respuesta.text();
  }

  #cambiar({ desde, hasta, mano, zoom, modo }) {
    const v = this.#vista;
    this.#vista = { desde: desde ?? v.desde, hasta: hasta ?? v.hasta, mano: mano ?? v.mano, zoom: zoom ?? v.zoom, modo: modo ?? v.modo };
    if (zoom === undefined) this.#practica.cerrarChequeo();
    this.#vistas[this.#pieza.id] = this.#vista;
    try { localStorage.setItem(CLAVE_VISTAS, JSON.stringify(this.#vistas)); } catch { /* sin espacio */ }
    this.#dibujar();
  }

  #saltar(direccion) {
    const { fragmentos } = this.#pieza, actual = indiceDe(this.#pieza, this.#vista);
    // Desde un tramo propio, salta al fragmento vecino más cercano.
    const destino = actual >= 0
      ? fragmentos[actual + direccion]
      : direccion > 0
        ? fragmentos.find((f) => f.desde > this.#vista.desde)
        : fragmentos.findLast((f) => f.desde < this.#vista.desde);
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
    return [{ texto: "Solo la mano izquierda", hacer: () => this.#cambiar({ desde: compas, hasta: compas, mano: "izquierda" }) }, calentar];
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
    const partes = partesDe({ pieza: this.#pieza.id, desde, hasta }), sigue = partes[partes.indexOf(mano) + 1];
    if (partes.includes(mano) && sigue)
      return [{ texto: `Ahora, ${NOMBRE_MANO[sigue]}`, hacer: () => this.#cambiar({ mano: sigue }) }, repetir, conMetronomo];
    const siguiente = this.#pieza.fragmentos.find((f) => f.desde > desde);
    if (!siguiente) return [conMetronomo, repetir];
    return [{
      texto: "Siguiente fragmento",
      hacer: () => this.#cambiar({ desde: siguiente.desde, hasta: siguiente.hasta, mano: partesDe(siguiente)[0] }),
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
    const p = this.#pieza, { desde, hasta, mano, zoom, modo } = this.#vista;
    this.#dia.situar("piezas", { pieza: p.id, desde, hasta });
    const indice = indiceDe(p, this.#vista);
    $("fragmento").value = indice >= 0 ? indice : "otro";
    $("compases").hidden = indice >= 0;
    $("desde").value = desde;
    $("hasta").value = hasta;
    $("anterior").disabled = desde <= p.fragmentos[0].desde;
    $("siguiente").disabled = desde >= p.fragmentos.at(-1).desde;
    $("zoom-menos").disabled = zoom <= ZOOM.min;
    $("zoom-mas").disabled = zoom >= ZOOM.max;
    for (const opcion of document.getElementsByName("mano")) opcion.checked = opcion.value === mano;
    for (const opcion of document.getElementsByName("modo")) opcion.checked = opcion.value === modo;
    $("tema").setAttribute("aria-pressed", this.#tema);
    $("tema").classList.toggle("puesta", this.#tema);
    $("voz").value = VOCES.includes(mano) ? mano : "";
    if (this.#cargada !== p) return;
    // La clave del Vals se conserva para no perder los tempos guardados.
    const clave = `${p.id === "vals" ? "" : `${p.id}-`}${desde}-${hasta}-${mano}`;
    this.#practica.ver({ ...this.#vista, clave, casillas: p.casillas, tempoInicial: p.tempo, tempoReal: p.tempoReal, tema: this.#tema });
  }
}
