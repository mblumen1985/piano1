// Pantalla de progreso: soltura primero, después tempos y compases por repasar. Copia de respaldo.
import { leerChequeos, leerDias, importar } from "./registro.js";
import { resumirDias, tablaVals, porRepasar, crearCopia, leerCopia, novedades, diaDe, MANOS } from "./progreso.js";
import { CAMINOS } from "./tecnica.js";
import { estadoNivel } from "./caminos.js";
import { SENSACIONES } from "./chequeo.js";

const $ = (id) => document.getElementById(id);
const CLAVE_COPIA = "ultima-copia";

const crear = (etiqueta, propiedades = {}, ...hijos) => {
  const e = Object.assign(document.createElement(etiqueta), propiedades);
  e.append(...hijos);
  return e;
};
const fechaCorta = (dia) =>
  new Date(`${dia}T12:00`).toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" });
const minutos = (segundos) => (segundos >= 60 ? `${Math.round(segundos / 60)} min` : segundos ? "menos de 1 min" : "—");

export class PantallaProgreso {
  #elegir;

  /** elegir({ desde, hasta, mano }): abre ese fragmento en el Vals. */
  constructor(elegir) {
    this.#elegir = elegir;
    $("exportar").addEventListener("click", () => this.#exportar());
    $("importar").addEventListener("change", (e) => this.#importar(e.target));
  }

  async abrir() {
    try {
      const [chequeos, dias] = await Promise.all([leerChequeos(), leerDias()]);
      this.#hoy(chequeos, dias);
      this.#dias(chequeos, dias);
      this.#vals(chequeos);
      this.#tecnica(chequeos);
      this.#repasar(chequeos);
      this.#copia(chequeos.length);
    } catch (e) {
      console.warn(e);
      $("resumen-hoy").textContent = "No pude leer tu historial. Cierra otras pestañas de la app y recarga la página.";
    }
  }

  #hoy(chequeos, dias) {
    const hoy = diaDe(Date.now());
    const suyos = chequeos.filter((c) => diaDe(c.fecha) === hoy);
    const segundos = dias.find((d) => d.dia === hoy)?.segundos ?? 0;
    const sueltos = suyos.filter((c) => c.sensacion === "suelto").length;
    $("resumen-hoy").textContent = suyos.length
      ? `Suelto en ${sueltos} de ${suyos.length} ${suyos.length === 1 ? "chequeo" : "chequeos"}.${segundos ? ` Tiempo practicando: ${minutos(segundos)}.` : ""}`
      : segundos ? `Tiempo practicando: ${minutos(segundos)}. Aún no hay chequeos de tensión.` : "Todavía no has practicado hoy.";
  }

  #dias(chequeos, dias) {
    const filas = resumirDias(chequeos, dias);
    $("tabla-dias").hidden = !filas.length;
    $("filas-dias").replaceChildren(...filas.map((f) =>
      crear("tr", {}, crear("th", { scope: "row", textContent: fechaCorta(f.dia) }),
        ...[minutos(f.segundos), f.suelto, f.algo, f.tenso, f.dolor].map((v) => crear("td", { textContent: v || "—" })))));
  }

  #vals(chequeos) {
    $("filas-vals").replaceChildren(...tablaVals(chequeos).map((f) =>
      crear("tr", {}, crear("th", { scope: "row", textContent: `${f.desde}–${f.hasta} · ${f.nombre}` }),
        ...f.manos.map((celda, i) => {
          const texto = !celda ? "—" : celda.tempo ? `${SENSACIONES[celda.ultima].texto} · ${celda.tempo}` : SENSACIONES[celda.ultima].texto;
          const boton = crear("button", { type: "button", className: `celda ${celda?.ultima ?? ""}`, textContent: texto });
          boton.setAttribute("aria-label", `Practicar ${f.desde}–${f.hasta}, ${MANOS[i]}: ${celda ? texto : "sin tocar"}`);
          boton.addEventListener("click", () => this.#elegir({ desde: f.desde, hasta: f.hasta, mano: MANOS[i] }));
          return crear("td", {}, boton);
        }))));
  }

  #tecnica(chequeos) {
    $("progreso-tecnica").replaceChildren(...CAMINOS.map(({ nombre, niveles }) => {
      const listos = niveles.filter((n) => estadoNivel(chequeos, n) === "listo").length;
      return crear("li", { textContent: `${nombre}: ${listos} de ${niveles.length} niveles listos` });
    }));
  }

  #repasar(chequeos) {
    const lista = porRepasar(chequeos);
    $("repasar").replaceChildren(...lista.map(({ compas, veces }) => {
      const boton = crear("button", { type: "button", className: "ligero", textContent: `Compás ${compas} · ${veces} veces` });
      boton.addEventListener("click", () => this.#elegir({ desde: compas, hasta: compas }));
      return boton;
    }));
    $("sin-repasar").hidden = lista.length > 0;
  }

  #copia(cuantos) {
    let ultima = null;
    try { ultima = localStorage.getItem(CLAVE_COPIA); } catch { /* sin acceso */ }
    $("exportar").disabled = !cuantos;
    $("ultima-copia").textContent = ultima ? `Última copia: ${fechaCorta(ultima)}.` : "Aún no has hecho ninguna copia.";
  }

  async #exportar() {
    const [chequeos, dias] = await Promise.all([leerChequeos(), leerDias()]);
    const hoy = diaDe(Date.now());
    const url = URL.createObjectURL(new Blob([crearCopia(chequeos, dias)], { type: "application/json" }));
    crear("a", { href: url, download: `piano-suelto-${hoy}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    try { localStorage.setItem(CLAVE_COPIA, hoy); } catch { /* sin espacio */ }
    this.#copia(chequeos.length);
    $("aviso-copia").textContent = "Copia guardada en las descargas de la tablet.";
  }

  async #importar(campo) {
    const [archivo] = campo.files;
    if (!archivo) return;
    try {
      const copia = leerCopia(await archivo.text());
      const [chequeos, dias] = await Promise.all([leerChequeos(), leerDias()]);
      const nuevos = novedades({ chequeos, dias }, copia);
      await importar(nuevos);
      await this.abrir();
      $("aviso-copia").textContent = nuevos.chequeos.length || nuevos.dias.length
        ? `Copia recuperada: ${nuevos.chequeos.length} chequeos añadidos.` : "Ya tenías todo lo de esa copia.";
    } catch (e) {
      $("aviso-copia").textContent = e.message;
    }
    campo.value = "";
  }
}
