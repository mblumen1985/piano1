// Dibujos animados de los ejercicios. Cada figura es una función del tiempo (0 a 1), sin imágenes externas.

import { el, poner, manoDesdeArriba, manoDesdeDetras, manoDePerfil, personaSentada, tramo, union } from "./manos.js";

const C = { brazo: "#1f6b64", piano: "#22302f", tecla: "#ffffff", borde: "#6d8582", activa: "#7fd0c5", texto: "#17302e", mal: "#9a6200" };

const trazo = (puntos, grosor, color) =>
  el("polyline", { points: puntos.join(" "), fill: "none", stroke: color, "stroke-width": grosor, "stroke-linecap": "round", "stroke-linejoin": "round" });
const rect = (x, y, width, height, fill, extra = {}) => el("rect", { x, y, width, height, fill, ...extra });
const texto = (x, y, contenido, extra = {}) => {
  const t = el("text", { x, y, "text-anchor": "middle", "font-size": 17, fill: C.texto, ...extra });
  t.textContent = contenido;
  return t;
};

/** Valor entre fotogramas clave [[tiempo, valor], ...], con arranque y llegada suaves. */
export function interpolar(t, claves) {
  if (t <= claves[0][0]) return claves[0][1];
  for (let i = 1; i < claves.length; i++) {
    const [t1, v1] = claves[i], [t0, v0] = claves[i - 1];
    if (t <= t1) {
      const x = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * x * x * (3 - 2 * x);
    }
  }
  return claves.at(-1)[1];
}
const frase = (t, frases) => frases.findLast(([desde]) => t >= desde)[1];

function brazosColgando() {
  const raiz = el("g"), { piernas, torso } = personaSentada();
  const superior = tramo(9, 7.5), manga = tramo(11.5, 11, { ropa: true, grosor: 1.6 }), antebrazo = tramo(7.2, 4.6, { grosor: 1.6, bulto: 0.8 });
  const pielCodo = union(6, 6.2, 5.6), pielMuneca = union(3.6, 3.4, 3.4), mano = manoDePerfil("natural", { escala: 1.12 }), flecha = texto(84, 122, "↕", { "font-size": 30, fill: C.mal });
  raiz.append(
    rect(66, 238, 92, 11, C.piano, { rx: 4 }), rect(76, 249, 7, 58, C.piano), rect(141, 249, 7, 58, C.piano),
    rect(218, 195, 118, 9, C.tecla, { stroke: C.borde }), rect(218, 204, 118, 12, C.piano), rect(330, 120, 54, 187, C.piano, { rx: 4 }),
    trazo([[342, 116], [356, 66]], 7, C.borde), texto(362, 54, "tablet", { "font-size": 14 }),
    piernas, torso, superior.grupo, mano, antebrazo.grupo, pielCodo.grupo, pielMuneca.grupo, manga.grupo, flecha,
  );
  return {
    raiz, duracion: 12,
    cuadro(t) {
      const sube = interpolar(t, [[0.04, 0], [0.12, 9], [0.17, 9], [0.2, 0]]), hombro = [119, 134 - sube];
      const balanceo = t > 0.78 && t < 0.98 ? 7 * Math.sin((t - 0.78) * 95) * Math.exp(-(t - 0.78) * 16) : 0;
      const a = (interpolar(t, [[0.4, 0], [0.52, 17], [0.7, 17], [0.77, 0]]) + balanceo) * Math.PI / 180;
      const b = (interpolar(t, [[0.4, 5], [0.54, 92], [0.7, 92], [0.77, 5]]) + balanceo) * Math.PI / 180;
      const codo = [hombro[0] + 54 * Math.sin(a), hombro[1] + 54 * Math.cos(a)];
      const muneca = [codo[0] + 54 * Math.sin(b), codo[1] + 54 * Math.cos(b)];
      superior.entre(hombro, codo);
      manga.entre(hombro, [hombro[0] + 26 * Math.sin(a), hombro[1] + 26 * Math.cos(a)]);
      antebrazo.entre(codo, muneca);
      const por = (p, angulo, d) => [p[0] + d * Math.sin(angulo), p[1] + d * Math.cos(angulo)];
      pielCodo.por(por(codo, a, -9), codo, por(codo, b, 10));
      pielMuneca.por(por(muneca, b, -8), muneca, por(muneca, b, 6));
      poner(mano, { transform: `translate(${muneca}) rotate(${90 - b * 180 / Math.PI}) scale(1.12)` });
      poner(flecha, { opacity: t > 0.04 && t < 0.24 ? 1 : 0 });
      return frase(t, [[0, "Sube los hombros y suéltalos"], [0.24, "Los brazos cuelgan y pesan"], [0.42, "Lleva la mano a las teclas, igual de suelta"], [0.7, "Déjala caer otra vez"]]);
    },
  };
}

function caida() {
  const codo = [44, 150], largo = 165;
  const tecla = el("g", {}, rect(286, 226, 120, 16, C.tecla, { stroke: C.borde, rx: 2 }));
  const antebrazo = tramo(23, 11.5, { bulto: 2 }), manga = tramo(33, 29, { ropa: true }), piel = union(11, 10.3, 9.5), mano = el("g", {}, manoDePerfil("natural", { escala: 2.9 }));
  const nota = texto(384, 190, "♪", { "font-size": 44, fill: C.brazo });
  const abajo = texto(326, 90, "", { "font-size": 40, fill: C.mal });
  const raiz = el("g", {}, rect(278, 243, 136, 34, C.piano, { rx: 3 }), tecla, mano, antebrazo.grupo, piel.grupo, manga.grupo, nota, abajo);
  return {
    raiz, duracion: 6,
    cuadro(t) {
      const g = interpolar(t, [[0, 13], [0.12, 13], [0.36, -9], [0.48, -9], [0.55, 16.5], [0.6, 16.5], [0.7, 4], [0.85, 13], [1, 13]]);
      const caidaMano = interpolar(t, [[0.12, 0], [0.36, 26], [0.48, 24], [0.55, -4], [0.6, -4], [0.7, 14], [0.85, 0]]);
      const a = g * Math.PI / 180;
      const muneca = [codo[0] + largo * Math.cos(a), codo[1] + largo * Math.sin(a)];
      antebrazo.entre(codo, muneca);
      const d = caidaMano * Math.PI / 180;
      piel.por([muneca[0] - 24 * Math.cos(a), muneca[1] - 24 * Math.sin(a)], muneca, [muneca[0] + 17 * Math.cos(d), muneca[1] + 17 * Math.sin(d)]);
      manga.entre([26, -30], [codo[0] - 2, codo[1] - 6]);
      poner(mano, { transform: `translate(${muneca}) rotate(${caidaMano})` });
      const hundida = interpolar(t, [[0.52, 0], [0.55, 9], [0.61, 9], [0.66, 0]]);
      poner(tecla, { transform: `translate(0 ${hundida})` });
      poner(tecla.firstChild, { fill: hundida > 4 ? C.activa : C.tecla });
      poner(nota, { opacity: interpolar(t, [[0.53, 0], [0.56, 1], [0.7, 1], [0.8, 0]]) });
      abajo.textContent = t > 0.14 && t < 0.4 ? "↑" : t >= 0.46 && t < 0.58 ? "↓" : t >= 0.6 && t < 0.72 ? "↑" : "";
      return frase(t, [[0, "Reposo"], [0.12, "Sube el antebrazo, mano colgando"], [0.47, "Déjalo caer"], [0.6, "Rebota y suelta"], [0.82, "Reposo"]]);
    },
  };
}

// Siete teclas blancas, de Si a La; las cinco centrales son Do–Sol.
const NOMBRES = ["Do", "Re", "Mi", "Fa", "Sol"];
const centro = (i) => 122 + 44 * i;

function tecladoDesdeArriba() {
  const blancas = [-1, 0, 1, 2, 3, 4, 5].map((i) => rect(centro(i) - 22, 26, 44, 150, C.tecla, { stroke: C.borde, rx: 2 }));
  const negras = [0.5, 1.5, 3.5, 4.5].map((i) => rect(centro(i) - 13, 26, 26, 62, C.piano, { rx: 2 }));
  return { grupo: el("g", {}, ...blancas, ...negras, ...NOMBRES.map((n, i) => texto(centro(i), 18, n))), activar: (i) =>
    blancas.forEach((b, j) => poner(b, { fill: j - 1 === i ? C.activa : C.tecla })) };
}

function pulgar(izquierda) {
  const teclas = tecladoDesdeArriba(), mano = manoDesdeArriba(izquierda);
  teclas.activar(2);
  const puntas = [[166, 117], [210, 105], [254, 113], [298, 141]];
  const arco = el("path", { d: "M92 172 Q102 148 126 140", fill: "none", stroke: C.mal, "stroke-width": 4, "stroke-dasharray": "2 8", "stroke-linecap": "round" });
  mano.grupo.append(arco);
  return {
    raiz: el("g", {}, teclas.grupo, mano.grupo), duracion: 5,
    cuadro(t) {
      const g = (12 * Math.sin(t * 4 * Math.PI) - 6) * Math.PI / 180, x = -28, y = -72; // de la base a la punta del pulgar
      mano.posar({ puntas: [[150 + x * Math.cos(g) - y * Math.sin(g), 236 + x * Math.sin(g) + y * Math.cos(g)], ...puntas] });
      return "El dedo del medio sostiene; el pulgar se mueve en el aire";
    },
  };
}

function giro(izquierda) {
  const teclas = [-1, 0, 1, 2, 3, 4, 5].map((i) => rect(centro(i) - 22, 232, 44, 48, C.tecla, { stroke: C.borde, rx: 2 }));
  const { grupo, mano } = manoDesdeDetras(), brazo = el("g", { transform: `translate(210 146)${izquierda ? " scale(-1 1)" : ""}` }, grupo);
  const flechas = [texto(96, 120, "↺", { "font-size": 44, fill: C.mal }), texto(324, 120, "↻", { "font-size": 44, fill: C.mal })];
  const pulgarEn = izquierda ? 4 : 0;
  const raiz = el("g", {}, ...teclas, brazo, ...flechas, texto(centro(pulgarEn), 302, "pulgar"), texto(centro(4 - pulgarEn), 302, "meñique"));
  return {
    raiz, duracion: 4,
    cuadro(t) {
      const angulo = interpolar(t, [[0, -11], [0.2, -11], [0.5, 11], [0.7, 11], [1, -11]]);
      poner(mano, { transform: `rotate(${izquierda ? -angulo : angulo} 0 8)` });
      teclas.forEach((k, j) => {
        const baja = (j === 1 && angulo < -7) || (j === 5 && angulo > 7);
        poner(k, { y: baja ? 240 : 232, fill: baja ? C.activa : C.tecla });
      });
      poner(flechas[0], { opacity: t > 0.7 ? 1 : 0.15 });
      poner(flechas[1], { opacity: t > 0.2 && t < 0.5 ? 1 : 0.15 });
      return "Gira el antebrazo, como una perilla";
    },
  };
}

function cincoDedos(izquierda) {
  const teclas = tecladoDesdeArriba(), mano = manoDesdeArriba(izquierda);
  const orden = [0, 1, 2, 3, 4, 3, 2, 1, 0];
  return {
    raiz: el("g", {}, teclas.grupo, mano.grupo), duracion: 11,
    cuadro(t) {
      const i = orden[Math.min(orden.length - 1, Math.floor(t * 10))], sonando = t < 0.9;
      teclas.activar(sonando ? i : -9);
      const activo = izquierda ? 4 - i : i;
      mano.marcar(sonando ? activo : null);
      poner(mano.grupo, { style: `translate: ${interpolar(t, [[0, -4], [0.45, 4], [0.9, -4]])}px 0` });
      return sonando ? NOMBRES[i] : "Descansa";
    },
  };
}

/** Octava vista desde arriba: se abre al tocar y se cierra enseguida. */
function octava(izquierda) {
  const x = (i) => 56 + 44 * i;
  const blancas = Array.from({ length: 8 }, (_, i) => rect(x(i) - 22, 26, 44, 150, C.tecla, { stroke: C.borde, rx: 2 }));
  const negras = [0.5, 1.5, 3.5, 4.5, 5.5].map((i) => rect(x(i) - 13, 26, 26, 62, C.piano, { rx: 2 }));
  const mano = manoDesdeArriba(false), marco = el("g", {}, mano.grupo);
  return {
    raiz: el("g", {}, ...blancas, ...negras, texto(x(0), 18, "Do"), texto(x(7), 18, "Do"), marco), duracion: 4,
    cuadro(t) {
      const abierta = interpolar(t, [[0, 0], [0.2, 0], [0.38, 1], [0.46, 1], [0.62, 0]]);
      const y = interpolar(t, [[0, 26], [0.2, 26], [0.38, 0], [0.46, 0], [0.62, 26]]);
      const entre = (a, b) => a.map((v, i) => v + (b[i] - v) * abierta);
      mano.posar({
        bases: [entre([152, 240], [132, 240]), entre([172, 200], [166, 204]), entre([204, 190], [203, 194]), entre([236, 194], [240, 197]), entre([265, 210], [272, 213])],
        puntas: [entre([134, 168], [56, 158]), entre([172, 126], [148, 126]), entre([208, 114], [208, 112]), entre([243, 122], [264, 116]), entre([278, 148], [362, 150])],
      });
      poner(marco, { transform: `${izquierda ? "translate(420 0) scale(-1 1) " : ""}translate(0 ${y})` });
      const suena = t > 0.36 && t < 0.5;
      [0, 7].forEach((i) => poner(blancas[i], { fill: suena ? C.activa : C.tecla }));
      return frase(t, [[0, "Mano cerrada y blanda"], [0.22, "Se abre justo al tocar"], [0.48, "Suelta: se cierra sola"], [0.68, "Mano cerrada y blanda"]]);
    },
  };
}

/** Escala de Do: el brazo desplaza la mano y el pulgar cae donde toca. */
function paso(izquierda) {
  const x = (i) => 56 + 44 * i, digitos = izquierda ? [5, 4, 3, 2, 1, 3, 2, 1] : [1, 2, 3, 1, 2, 3, 4, 5];
  const blancas = digitos.map((_, i) => rect(x(i) - 22, 26, 44, 150, C.tecla, { stroke: C.borde, rx: 2 }));
  const negras = [0.5, 1.5, 3.5, 4.5, 5.5].map((i) => rect(x(i) - 13, 26, 26, 62, C.piano, { rx: 2 }));
  const nombres = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si", "Do"].map((n, i) => texto(x(i), 18, n));
  const mano = manoDesdeArriba(izquierda), marco = el("g", {}, mano.grupo);
  const orden = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0];
  const lugar = (i) => 44 * (i + (izquierda ? digitos[i] - 5 : 1 - digitos[i])) - 66;
  return {
    raiz: el("g", {}, ...blancas, ...negras, ...nombres, marco), duracion: 13,
    cuadro(t) {
      const p = Math.min(t * 16, orden.length - 0.001), k = Math.floor(p), i = orden[k], j = orden[Math.min(k + 1, orden.length - 1)];
      poner(marco, { transform: `translate(${interpolar(p - k, [[0.35, lugar(i)], [1, lugar(j)]])} 0)` });
      blancas.forEach((b, n) => poner(b, { fill: n === i ? C.activa : C.tecla }));
      mano.marcar(digitos[i] - 1);
      return lugar(i) !== lugar(j) ? "El brazo lleva la mano entera" : `Dedo ${digitos[i]}`;
    },
  };
}

/** Salto de vals visto de frente: tocar, viajar, llegar antes, apoyar y tocar. */
function salto(izquierda) {
  const teclas = Array.from({ length: 13 }, (_, i) => rect(15 + 30 * i, 236, 30, 44, C.tecla, { stroke: C.borde, rx: 2 }));
  const mano = el("g", {}, el("g", { transform: `scale(${izquierda ? -0.66 : 0.66} 0.66)` }, manoDesdeDetras(2.6).grupo));
  const arco = el("path", { d: "M106 150 Q210 30 314 150", fill: "none", stroke: C.mal, "stroke-width": 3, "stroke-dasharray": "2 9", "stroke-linecap": "round" });
  const raiz = el("g", {}, ...teclas, arco, mano);
  const nombres = [texto(izquierda ? 66 : 354, 96, "nota sola"), texto(izquierda ? 350 : 70, 96, "acorde")];
  raiz.append(...nombres);
  const espejo = (i) => (izquierda ? i : 12 - i);
  return {
    raiz, duracion: 6,
    cuadro(t) {
      const viaje = interpolar(t, [[0.1, 0], [0.32, 1], [0.72, 1], [0.95, 0]]);
      const baja = interpolar(t, [[0, 6], [0.06, 6], [0.1, 0], [0.52, 0], [0.57, 6], [0.63, 6], [0.68, 0], [0.97, 0], [1, 6]]);
      const cx = 106 + 208 * viaje, cy = 184 - 74 * Math.sin(Math.PI * viaje) + baja;
      poner(mano, { transform: `translate(${izquierda ? cx : 420 - cx} ${cy})` });
      const nota = t < 0.08 || t > 0.98, acorde = t > 0.55 && t < 0.65;
      teclas.forEach((k, i) => poner(k, { fill: (nota && i === espejo(1)) || (acorde && [8, 10, 11].includes(espejo(i))) ? C.activa : C.tecla }));
      return frase(t, [[0, "Toca la nota sola"], [0.09, "Viaja enseguida, en arco"], [0.32, "Llega antes y apóyate, sin hundir"], [0.53, "Toca el acorde"], [0.68, "Vuelve suelto"]]);
    },
  };
}

const FIGURAS = {
  octava, paso, salto, brazos: brazosColgando, caida, pulgar, giro, dedos: cincoDedos };

/** Las tres formas de la mano, para comparar con la propia. */
export function formasDeMano() {
  const caso = (x, forma, nombre, bien) => el("g", {},
    el("g", { transform: `translate(${x - 26} 42)`, opacity: bien ? 1 : 0.8 }, manoDePerfil(forma, { escala: 1.55, manga: true })),
    texto(x, 98, nombre, { fill: bien ? C.brazo : C.mal, "font-weight": bien ? 700 : 400 }));
  return el("svg", { viewBox: "-10 0 430 108", role: "img", "aria-label": "Mano en garra, no; mano tiesa, no; mano natural, sí" },
    caso(72, "garra", "✗ Garra", false), caso(206, "tiesa", "✗ Tiesa", false), caso(348, "natural", "✓ Natural", true));
}

/** Muestra una figura en bucle dentro de un botón; al tocarlo se pausa. */
export class Animacion {
  #boton; #leyenda; #figura = null; #t = 0; #previo = null; #marcha = false; #id = 0;

  constructor(boton, leyenda) {
    this.#boton = boton;
    this.#leyenda = leyenda;
    boton.addEventListener("click", () => this.#alternar(!this.#marcha));
  }

  mostrar(nombre, izquierda) {
    this.#figura = FIGURAS[nombre](izquierda);
    this.#boton.replaceChildren(el("svg", { viewBox: "0 0 420 312", "aria-hidden": "true" }, this.#figura.raiz));
    this.fijar(0);
    this.#alternar(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  /** Coloca la figura en un instante, de 0 a 1. */
  fijar(t) {
    this.#t = t;
    const frase = this.#figura.cuadro(t);
    if (this.#leyenda.textContent !== frase) this.#leyenda.textContent = frase;
  }

  pausar() { if (this.#figura) this.#alternar(false); }

  #alternar(marcha) {
    this.#marcha = marcha;
    this.#boton.setAttribute("aria-label", marcha ? "Pausar el dibujo" : "Reproducir el dibujo");
    this.#boton.classList.toggle("pausado", !marcha);
    cancelAnimationFrame(this.#id);
    this.#previo = null;
    if (marcha) this.#id = requestAnimationFrame((ahora) => this.#avanzar(ahora));
  }

  #avanzar(ahora) {
    const pasado = this.#previo === null ? 0 : ahora - this.#previo;
    this.#previo = ahora;
    this.fijar((this.#t + pasado / 1000 / this.#figura.duracion) % 1);
    this.#id = requestAnimationFrame((t) => this.#avanzar(t));
  }
}
