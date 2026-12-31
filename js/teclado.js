// Teclado de 88 teclas dibujado en SVG.
import { PRIMERA_TECLA, ULTIMA_TECLA, esNegra, nombreNota } from "./notas.js";

const SVG = "http://www.w3.org/2000/svg";
const ANCHO = 20, ALTO = 120, ANCHO_NEGRA = 12, ALTO_NEGRA = 76;

const crear = (nombre, atributos) => {
  const el = document.createElementNS(SVG, nombre);
  for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, v);
  return el;
};

export class Teclado {
  #teclas = new Map();

  constructor(contenedor) {
    const blancas = [], negras = [], textos = [];
    let x = 0;
    for (let nota = PRIMERA_TECLA; nota <= ULTIMA_TECLA; nota++) {
      const negra = esNegra(nota);
      const tecla = crear("rect", {
        x: negra ? x - ANCHO_NEGRA / 2 : x, y: 0, rx: 2,
        width: negra ? ANCHO_NEGRA : ANCHO, height: negra ? ALTO_NEGRA : ALTO,
        class: negra ? "tecla negra" : "tecla blanca", "data-nota": nota,
      });
      this.#teclas.set(nota, tecla);
      (negra ? negras : blancas).push(tecla);
      if (nota % 12 === 0) {
        const texto = crear("text", { x: x + ANCHO / 2, y: ALTO - 8, class: "octava" });
        texto.textContent = nombreNota(nota);
        textos.push(texto);
      }
      if (!negra) x += ANCHO;
    }
    const svg = crear("svg", { viewBox: `-1 -1 ${x + 2} ${ALTO + 2}`, role: "img", "aria-label": "Teclado de 88 teclas" });
    svg.append(...blancas, ...textos, ...negras);
    contenedor.replaceChildren(svg);
  }

  pulsar(nota) { this.#teclas.get(nota)?.classList.add("pulsada"); }
  soltar(nota) { this.#teclas.get(nota)?.classList.remove("pulsada"); }
  soltarTodo() { for (const t of this.#teclas.values()) t.classList.remove("pulsada"); }
}
