// Chequeo de tensión: una pregunta de un toque y, si hace falta, una pausa para soltar.

export const SENSACIONES = {
  suelto: { texto: "Suelto" },
  algo: {
    texto: "Algo tenso", pausa: 20,
    consejo: "Deja colgar los brazos y respira. Después repite más lento, solo con el peso del brazo.",
  },
  tenso: {
    texto: "Tenso", pausa: 40,
    consejo: "No sigas así: las notas pueden esperar. Deja colgar los brazos, sacude suave las manos y baja los hombros. Al volver, haz menos compases o una sola mano.",
  },
  dolor: {
    texto: "Me duele",
    consejo: "Para por hoy y deja descansar las manos. Si el dolor, el hormigueo o el adormecimiento sigue o vuelve, consúltalo con un profesional de salud.",
  },
};

const crear = (etiqueta, propiedades = {}, ...hijos) => {
  const el = Object.assign(document.createElement(etiqueta), propiedades);
  el.append(...hijos);
  return el;
};

export class Chequeo {
  #caja;
  #reloj = null;

  constructor(caja) {
    this.#caja = caja;
    caja.classList.add("chequeo");
    this.cerrar();
  }

  cerrar() {
    clearInterval(this.#reloj);
    this.#caja.hidden = true;
    this.#caja.replaceChildren();
  }

  /**
   * alResponder(sensacion): guarda la respuesta.
   * acciones(sensacion): [{ texto, hacer }] que se ofrecen después; la primera es la recomendada.
   */
  preguntar({ alResponder, acciones, bien }) {
    clearInterval(this.#reloj);
    const botones = Object.entries(SENSACIONES).map(([id, { texto }]) =>
      crear("button", {
        type: "button", className: "ligero", textContent: texto,
        onclick: () => {
          alResponder(id);
          this.#responder(id, acciones(id), bien);
        },
      }));
    this.#caja.replaceChildren(
      crear("h2", { textContent: "Baja los brazos un momento. ¿Cómo están tus manos?" }),
      crear("div", { className: "opciones" }, ...botones),
    );
    this.#caja.hidden = false;
    this.#caja.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  #responder(id, acciones, bien) {
    const { consejo = bien, pausa = 0 } = SENSACIONES[id];
    const cuenta = crear("p", { className: "cuenta" });
    const botones = acciones.map(({ texto, hacer }, i) =>
      crear("button", {
        type: "button", className: i ? "ligero" : "", textContent: texto,
        onclick: () => { this.cerrar(); hacer(); },
      }));
    this.#caja.replaceChildren(
      crear("h2", { textContent: SENSACIONES[id].texto }), crear("p", { textContent: consejo }), cuenta,
      crear("div", { className: "opciones" }, ...botones),
    );
    if (!pausa) return cuenta.remove();
    let quedan = pausa;
    const pintar = () => { cuenta.textContent = quedan > 0 ? `Suelta: ${quedan} s` : "Cuando quieras, sigue."; };
    pintar();
    this.#reloj = setInterval(() => {
      quedan--;
      pintar();
      if (quedan <= 0) clearInterval(this.#reloj);
    }, 1000);
  }
}
