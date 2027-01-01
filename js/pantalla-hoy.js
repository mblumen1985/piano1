// Pantalla Hoy: qué toca, qué falta, qué está hecho y qué más se puede hacer por gusto.
import { tituloDe } from "./dia.js";
import { camino } from "./tecnica.js";

const $ = (id) => document.getElementById(id);
const minutos = (s) => Math.floor(s / 60);
const MANO = { izquierda: "mano izquierda", derecha: "mano derecha", juntas: "manos juntas" };
const TIPO = { nuevo: "Lo nuevo", repaso: "Repaso", extra: "Avanzar" };

const crear = (etiqueta, propiedades = {}, ...hijos) => {
  const e = Object.assign(document.createElement(etiqueta), propiedades);
  e.append(...hijos);
  return e;
};
const boton = (texto, clase, hacer) => crear("button", { type: "button", className: clase, textContent: texto, onclick: hacer });

/** Segunda línea de un bloque: en qué consiste. */
export function detalleDe(b) {
  if (b.actividad === "suelta") return "Calentar y encontrar la mano blanda";
  if (b.actividad === "tecnica") {
    const c = camino(b.camino);
    return `${c.nombre}, nivel ${c.niveles.findIndex((n) => n.id === b.nivel) + 1}`;
  }
  return `${TIPO[b.tipo]} · ${MANO[b.mano]} · ${b.nombre}`;
}

export class PantallaHoy {
  #dia;

  constructor(dia) {
    this.#dia = dia;
    $("dia-corto").addEventListener("click", () => { dia.breve = !dia.plan.breve; });
    dia.addEventListener("cambio", () => {
      this.#franja();
      if (!$("hoy").hidden) this.#pintar();
    });
  }

  #pintar() {
    const { plan, bloques, siguiente, cumplido, segundos } = this.#dia;
    if (!plan) return;
    const base = bloques.filter((b) => !b.extra), total = base.reduce((s, b) => s + b.minutos, 0);
    $("hoy-fecha").textContent = new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });
    $("hoy-titulo").textContent = plan.dolor ? "Hoy toca descansar"
      : cumplido ? "Ya cumpliste por hoy"
      : base.some((b) => b.hecho) ? `Te ${base.filter((b) => !b.hecho).length === 1 ? "falta 1 bloque" : `faltan ${base.filter((b) => !b.hecho).length} bloques`}`
      : "Esto toca hoy";
    $("hoy-resumen").textContent = plan.dolor
      ? "Notaste dolor, así que el día queda cerrado. Si sigue o vuelve, consúltalo con un profesional de salud."
      : `Llevas ${minutos(segundos)} min. El plan de hoy es de ${total}.`;
    $("hoy-avance").max = base.length;
    $("hoy-avance").value = base.filter((b) => b.hecho).length;
    $("dia-corto").textContent = plan.breve ? "Volver al plan de 30 minutos" : "Hoy solo tengo 15 minutos";
    $("dia-corto").hidden = cumplido || plan.dolor;
    $("hoy-bloques").replaceChildren(...bloques.map((b) => this.#bloque(b, b.id === siguiente?.id && !plan.dolor)));
    this.#extras();
    this.#manana();
  }

  #bloque(b, toca) {
    const dia = this.#dia, { dolor } = dia.plan;
    const acciones = crear("div", { className: "opciones" });
    if (!b.hecho && !dolor) {
      acciones.append(boton(b.segundos ? "Seguir" : "Empezar", toca ? "" : "ligero", () => dia.abrir(b)));
      if (b.actividad !== "suelta") acciones.append(boton("Cambiar", "enlace", (e) => { if (!dia.cambiar(b.id)) e.target.textContent = "No hay otra opción"; }));
      acciones.append(b.extra ? boton("Quitar", "enlace", () => dia.quitar(b.id)) : boton("Ya lo hice", "enlace", () => dia.marcar(b.id, true)));
    } else if (b.hecho && !dolor) acciones.append(boton("Otra vez", "enlace", () => dia.abrir(b)));
    const tiempo = b.segundos ? `${minutos(b.segundos)} de ${b.minutos} min` : `${b.minutos} min`;
    return crear("li", { className: `bloque${b.hecho ? " hecho" : ""}${toca ? " toca" : ""}` },
      crear("span", { className: "senal", textContent: b.hecho ? "✓" : toca ? "▶" : "○" }),
      crear("div", {}, crear("h3", { textContent: tituloDe(b) }),
        crear("p", { textContent: `${detalleDe(b)} · ${b.hecho ? "hecho" : tiempo}${b.extra ? " · por gusto" : ""}` })),
      acciones);
  }

  #extras() {
    const dia = this.#dia, { plan, ultimo, cumplido } = dia;
    $("hoy-extras").hidden = plan.dolor;
    if (plan.dolor) return;
    $("extras-nota").textContent = ultimo?.sensacion === "tenso"
      ? "Tu último chequeo fue tenso. Hoy conviene parar o hacer solo mano suelta."
      : dia.segundos >= 3600 ? "Ya llevas una hora. Si sigues, haz antes una pausa larga."
      : cumplido ? "Lo de hoy ya está. Esto es solo si tienes tiempo y ganas."
      : "Puedes añadir lo que quieras, también antes de terminar el plan. No es obligatorio.";
    const { tecnica, vals, suelta } = dia.extras;
    const opciones = [...vals, ...tecnica, ...suelta];
    $("extras-opciones").replaceChildren(...opciones.map((b) => {
      const e = crear("button", { type: "button", className: "extra" }, crear("strong", { textContent: tituloDe(b) }), crear("span", { textContent: detalleDe(b) }));
      e.addEventListener("click", () => dia.anadir(b));
      return e;
    }));
  }

  #manana() {
    const [, tecnica, nuevo] = this.#dia.manana.bloques;
    $("hoy-manana").textContent = `Mañana toca «${tecnica.nombre}» en técnica y ${tituloDe(nuevo)}, con la ${MANO[nuevo.mano]}.`.replace("con la manos juntas", "con las manos juntas");
  }

  /** Línea de las pantallas de práctica: en qué bloque estás y qué sigue. */
  #franja() {
    const { plan, actual, siguiente, bloques } = this.#dia;
    $("franja").hidden = actual === undefined || !plan;
    if (actual === undefined || !plan) return;
    const base = bloques.filter((b) => !b.extra);
    const puesto = actual && !actual.extra ? `Bloque ${base.findIndex((b) => b.id === actual.id) + 1} de ${base.length}` : "Por gusto";
    $("franja-texto").textContent = plan.dolor ? "Hoy toca descansar"
      : !actual ? "Práctica libre: también suma tiempo"
      : actual.hecho ? `✓ ${puesto}, hecho`
      : `${puesto} · ${minutos(actual.segundos)} de ${actual.minutos} min`;
    // Tras un chequeo tenso no empuja a continuar.
    const seguir = !plan.dolor && this.#dia.ultimo?.sensacion !== "tenso" && siguiente && (!actual || actual.hecho);
    $("franja-boton").textContent = seguir ? `Sigue: ${tituloDe(siguiente)}` : "Ver mi día";
    $("franja-boton").onclick = () => (seguir ? this.#dia.abrir(siguiente) : this.#dia.verHoy());
  }
}
