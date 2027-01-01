// Pantalla de técnica: reto del día, tres caminos por niveles y práctica de cada nivel.
import { CAMINOS, camino } from "./tecnica.js";
import { crearMusicXml, leer } from "./musicxml.js";
import { estadoNivel, estadoMano, nivelQueToca, retoDelDia } from "./caminos.js";
import { siguienteTempo, vaBien } from "./ritmo.js";
import { Practica } from "./practica.js";
import { Animacion } from "./figuras.js";

const $ = (id) => document.getElementById(id);
const ZOOM = { min: 0.8, max: 2, paso: 0.15 };
const CLAVE_ZOOM = "tecnica-zoom";
const ESTADOS = { nuevo: "", empezado: "En curso", casi: "Falta otro día", listo: "Listo ✓" };

const crear = (etiqueta, propiedades = {}, ...hijos) => {
  const e = Object.assign(document.createElement(etiqueta), propiedades);
  e.append(...hijos);
  return e;
};

export class PantallaTecnica {
  #dia;
  #reto = null;
  #abierto = null; // { camino, nivel }
  #vista = { mano: "izquierda", modo: "espera", zoom: 1.4 };
  #practica;
  #animacion = new Animacion($("nivel-figura"), $("nivel-leyenda"));

  constructor(piano, dia) {
    this.#dia = dia;
    try { this.#vista.zoom = Number(localStorage.getItem(CLAVE_ZOOM)) || 1.4; } catch { /* sin acceso */ }
    this.#practica = new Practica($("practica-tecnica"), piano, {
      pieza: "Ejercicio",
      animo: (resumen) => this.#animo(resumen),
      guardar: (sensacion, resumen, opciones) => this.#guardar(sensacion, resumen, opciones),
      acciones: (sensacion, resumen, opciones) => dia.conPlan(this.#acciones(sensacion, resumen, opciones), sensacion),
    });
    $("reto-empezar").addEventListener("click", () => this.#abrirNivel(this.#reto));
    $("nivel-volver").addEventListener("click", () => this.#inicio());
    $("nivel-tocar").addEventListener("click", () => this.#explicar(false));
    $("nivel-movimiento").addEventListener("click", () => this.#explicar(true));
    $("nivel-zoom-menos").addEventListener("click", () => this.#ampliar(-ZOOM.paso));
    $("nivel-zoom-mas").addEventListener("click", () => this.#ampliar(ZOOM.paso));
    for (const o of document.getElementsByName("mano-tecnica")) o.addEventListener("change", () => this.#cambiar({ mano: o.value }));
    for (const o of document.getElementsByName("modo-tecnica")) o.addEventListener("change", () => this.#cambiar({ modo: o.value }));
  }

  abrir() {
    if (!this.#abierto) this.#inicio();
  }

  /** Abre un nivel concreto, por ejemplo desde Hoy. */
  elegir({ camino: c, nivel }) {
    const destino = camino(c);
    this.#abrirNivel({ camino: destino, nivel: destino.niveles.find((n) => n.id === nivel) });
  }

  cerrar() { this.#practica.detener(); }

  get #chequeos() { return this.#dia.chequeos; }

  #inicio() {
    this.cerrar();
    this.#practica.cerrarChequeo();
    this.#abierto = null;
    $("tecnica-nivel").hidden = true;
    $("tecnica-inicio").hidden = false;
    this.#dia.situar("tecnica", null);
    this.#reto = this.#retoDeHoy();
    const { camino, nivel } = this.#reto;
    $("reto-camino").textContent = `Reto de hoy · ${camino.nombre} · nivel ${camino.niveles.indexOf(nivel) + 1} de ${camino.niveles.length}`;
    $("reto-titulo").textContent = nivel.titulo;
    $("reto-idea").textContent = nivel.idea;
    $("caminos").replaceChildren(...CAMINOS.map((c) => this.#tarjeta(c)));
  }

  /** El mismo del plan del día, que puede haberse cambiado a mano. */
  #retoDeHoy() {
    const b = this.#dia.plan?.bloques.find((x) => x.id === "tecnica");
    if (!b) return retoDelDia(this.#chequeos);
    return { camino: camino(b.camino), nivel: camino(b.camino).niveles.find((n) => n.id === b.nivel) };
  }

  #tarjeta(camino) {
    const toca = nivelQueToca(this.#chequeos, camino);
    return crear("section", {}, crear("h2", { textContent: camino.nombre }), crear("p", { textContent: camino.descripcion }),
      crear("ol", {}, ...camino.niveles.map((nivel, i) => {
        const estado = estadoNivel(this.#chequeos, nivel);
        const boton = crear("button", { type: "button", className: `nivel ${estado}${nivel === toca ? " toca" : ""}` },
          crear("span", { textContent: i + 1 }), crear("span", { textContent: nivel.titulo }), crear("small", { textContent: ESTADOS[estado] }));
        boton.addEventListener("click", () => this.#abrirNivel({ camino, nivel }));
        return crear("li", {}, boton);
      })));
  }

  async #abrirNivel({ camino, nivel }, mano) {
    this.cerrar();
    this.#practica.cerrarChequeo();
    this.#abierto = { camino, nivel };
    this.#dia.situar("tecnica", { camino: camino.id, nivel: nivel.id });
    // La izquierda primero; si ya está lista, la derecha.
    this.#vista.mano = mano ?? (estadoMano(this.#chequeos, nivel, "izquierda") === "listo"
      && estadoMano(this.#chequeos, nivel, "derecha") !== "listo" ? "derecha" : "izquierda");
    this.#vista.modo = "espera";
    $("tecnica-inicio").hidden = true;
    $("tecnica-nivel").hidden = false;
    $("nivel-nombre").textContent = `${camino.nombre} · nivel ${camino.niveles.indexOf(nivel) + 1} de ${camino.niveles.length} · ${nivel.titulo}`;
    $("nivel-titulo").textContent = nivel.titulo;
    $("nivel-idea").textContent = nivel.idea;
    $("nivel-pasos").replaceChildren(...nivel.pasos.map((textContent) => crear("li", { textContent })));
    $("nivel-atencion").textContent = nivel.atencion;
    $("nivel-meta").textContent = `Primero sin metrónomo. La meta es tocarlo suelto a ${nivel.tempo[1]}.`;
    this.#explicar(true);
    try {
      await this.#practica.cargar(crearMusicXml(nivel));
    } catch (e) {
      console.warn(e);
      this.#practica.avisar("No pude dibujar este ejercicio. Vuelve a los caminos e inténtalo otra vez.");
      return;
    }
    this.#pintar();
  }

  /** Alterna la explicación con dibujo y la partitura. */
  #explicar(ver) {
    this.cerrar();
    $("nivel-explicacion").hidden = !ver;
    $("nivel-nombre").hidden = ver;
    $("practica-tecnica").hidden = ver;
    $("nivel-movimiento").hidden = ver;
    this.#pintar();
    if (ver) scrollTo({ top: 0 });
  }

  #cambiar(cambio) {
    Object.assign(this.#vista, cambio);
    if (cambio.zoom === undefined) this.#practica.cerrarChequeo();
    this.#pintar();
  }

  #ampliar(paso) {
    const zoom = Math.round(Math.min(ZOOM.max, Math.max(ZOOM.min, this.#vista.zoom + paso)) * 100) / 100;
    try { localStorage.setItem(CLAVE_ZOOM, zoom); } catch { /* sin espacio */ }
    this.#cambiar({ zoom });
  }

  #pintar() {
    if (!this.#abierto) return;
    const { camino, nivel } = this.#abierto, { mano, modo, zoom } = this.#vista;
    for (const o of document.getElementsByName("mano-tecnica")) o.checked = o.value === mano;
    for (const o of document.getElementsByName("modo-tecnica")) o.checked = o.value === modo;
    $("nivel-zoom-menos").disabled = zoom <= ZOOM.min;
    $("nivel-zoom-mas").disabled = zoom >= ZOOM.max;
    if (!$("nivel-explicacion").hidden) return this.#animacion.mostrar(camino.figura, mano === "izquierda");
    this.#animacion.pausar();
    this.#practica.ver({
      desde: 1, hasta: leer(nivel.izquierda).length, mano, modo, zoom, clave: `tecnica-${nivel.id}-${mano}`,
      porCompas: nivel.porCompas, tempoInicial: nivel.tempo[0], medirSuelta: Boolean(camino.medirSuelta),
    });
  }

  #guardar(sensacion, { compas, ...datos }, opciones) {
    const { camino, nivel } = this.#abierto;
    this.#dia.registrar({
      actividad: "tecnica", camino: camino.id, nivel: nivel.id, mano: this.#vista.mano, sensacion,
      ...datos, ...((compas || opciones?.repetir || opciones?.desde) && { parcial: true }),
    });
  }

  #animo(resumen) {
    if (resumen.modo !== "metronomo") return "Así. Ahora con pulso, sin perder esa sensación.";
    if (!vaBien(resumen)) return "La mano va bien. Repite a este tempo hasta que salga solo.";
    return resumen.tempo >= this.#abierto.nivel.tempo[1] ? "Suelto y al tempo del nivel. Muy bien." : "Suelto y a tempo: puedes subir un poco.";
  }

  /** Orden: primero lo que cuida la mano, después lo que hace avanzar. */
  #acciones(sensacion, resumen, opciones) {
    const { camino, nivel } = this.#abierto, { mano } = this.#vista, meta = nivel.tempo[1];
    const { espera, pulso } = this.#practica;
    const conMetronomo = resumen.modo === "metronomo";
    const accion = (texto, hacer) => ({ texto, hacer });
    const calentar = accion("Volver a mano suelta", () => { location.hash = "suelta"; });
    const caminos = accion("Ver los caminos", () => this.#inicio());
    const tocarA = (texto, tempo) => accion(`${texto} a ${tempo}`, () => { pulso.tempo = tempo; pulso.empezar(opciones); });
    const sinMetronomo = accion("Sin metrónomo", () => this.#cambiar({ modo: "espera" }));
    const anterior = camino.niveles[camino.niveles.indexOf(nivel) - 1];
    const bajarNivel = anterior ? [accion("Volver al nivel anterior", () => this.#abrirNivel({ camino, nivel: anterior }))] : [];

    if (sensacion === "dolor") return [accion("Terminar por hoy", () => this.#inicio())];
    if (sensacion === "tenso") return [...bajarNivel, calentar, ...(conMetronomo ? [sinMetronomo] : [])];

    if (sensacion === "algo") {
      const masLento = conMetronomo ? tocarA("Bajar", siguienteTempo(resumen.tempo, "algo", false))
        : accion("Repetir más lento", () => (resumen.compas ? espera.repetir(resumen.compas) : espera.reiniciar()));
      return [masLento, ...(conMetronomo ? [sinMetronomo] : []), ...bajarNivel];
    }
    if (resumen.compas) return [accion("Volver al ejercicio", () => espera.volverAlFragmento()), accion("Repetirlo más", () => espera.repetir(resumen.compas))];
    if (!conMetronomo) return [accion("Con metrónomo", () => this.#cambiar({ modo: "metronomo" })), accion("Repetir", () => espera.reiniciar())];
    if (opciones?.repetir || opciones?.desde) return [accion("Todo el ejercicio", () => pulso.empezar()), tocarA("Repetir", resumen.tempo)];
    if (!vaBien(resumen)) return [tocarA("Repetir", resumen.tempo), sinMetronomo];
    if (resumen.tempo < meta)
      return [tocarA("Subir", Math.min(meta, siguienteTempo(resumen.tempo, "suelto", true))), tocarA("Repetir", resumen.tempo)];

    // Meta alcanzada con esta mano.
    const otra = mano === "izquierda" ? "derecha" : "izquierda";
    if (!["listo", "casi"].includes(estadoMano(this.#chequeos, nivel, otra)))
      return [accion(`Ahora la ${otra}`, () => this.#abrirNivel({ camino, nivel }, otra)), caminos];
    const siguiente = camino.niveles[camino.niveles.indexOf(nivel) + 1];
    const seguir = siguiente ? [accion("Siguiente nivel", () => this.#abrirNivel({ camino, nivel: siguiente }))] : [];
    return estadoNivel(this.#chequeos, nivel) === "listo" ? [...seguir, caminos] : [caminos, ...seguir];
  }
}
