// Pantalla de progreso: soltura primero, después tempos y compases por repasar. Copia de respaldo.
import { leerChequeos, leerDias, importar } from "./registro.js";
import { resumirDias, tablaPieza, porRepasar, crearCopia, leerCopia, novedades, diaDe } from "./progreso.js";
import { CAMINOS } from "./tecnica.js";
import { estadoNivel } from "./caminos.js";
import { PIEZAS, MANOS, VOCES, NOMBRE_MANO, pieza, piezaDe } from "./piezas.js";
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

  /** elegir({ pieza, desde, hasta, mano }): abre ese fragmento para estudiarlo. */
  constructor(elegir) {
    this.#elegir = elegir;
    $("progreso-pieza").addEventListener("change", async () => this.#pieza(await leerChequeos()));
    $("exportar").addEventListener("click", () => this.#exportar());
    $("importar").addEventListener("change", (e) => this.#importar(e.target));
  }

  async abrir() {
    $("progreso-pieza").replaceChildren(...PIEZAS.map((p) => new Option(`${p.autor}: ${p.titulo}`, p.id)));
    try {
      const [chequeos, dias] = await Promise.all([leerChequeos(), leerDias()]);
      this.#hoy(chequeos, dias);
      this.#dias(chequeos, dias);
      // Al entrar, la pieza que se tocó por última vez.
      const reciente = chequeos.map(piezaDe).findLast(pieza);
      if (reciente) $("progreso-pieza").value = reciente;
      this.#pieza(chequeos);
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

  #pieza(chequeos) {
    const p = pieza($("progreso-pieza").value), partes = p.voces ? [...VOCES, "juntas"] : MANOS;
    $("cabecera-pieza").replaceChildren(...["compases", ...partes.map((m) => NOMBRE_MANO[m])].map((t) => crear("th", { scope: "col", textContent: t[0].toUpperCase() + t.slice(1) })));
    $("filas-pieza").replaceChildren(...tablaPieza(chequeos, p, partes).map((f) =>
      crear("tr", {}, crear("th", { scope: "row", textContent: `${f.desde}–${f.hasta} · ${f.nombre}` }),
        ...f.partes.map((celda, i) => {
          const texto = !celda ? "—" : celda.tempo ? `${SENSACIONES[celda.ultima].texto} · ${celda.tempo}` : SENSACIONES[celda.ultima].texto;
          const boton = crear("button", { type: "button", className: `celda ${celda?.ultima ?? ""}`, textContent: texto });
          boton.setAttribute("aria-label", `Practicar ${f.desde}–${f.hasta}, ${NOMBRE_MANO[partes[i]]}: ${celda ? texto : "sin tocar"}`);
          boton.addEventListener("click", () => this.#elegir({ pieza: p.id, desde: f.desde, hasta: f.hasta, mano: partes[i] }));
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
    const lista = porRepasar(chequeos.filter((c) => pieza(piezaDe(c))));
    $("repasar").replaceChildren(...lista.map(({ pieza: id, compas, veces }) => {
      const boton = crear("button", { type: "button", className: "ligero", textContent: `${pieza(id).titulo}, compás ${compas} · ${veces} veces` });
      boton.addEventListener("click", () => this.#elegir({ pieza: id, desde: compas, hasta: compas }));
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
