// Dibujos animados de los ejercicios. Cada figura es una función del tiempo (0 a 1), sin imágenes externas.

const SVG = "http://www.w3.org/2000/svg";
const C = { cuerpo: "#9fb4b0", brazo: "#1f6b64", mano: "#2f8a80", piano: "#22302f", tecla: "#ffffff", borde: "#6d8582", activa: "#7fd0c5", texto: "#17302e", mal: "#9a6200" };

const el = (nombre, atributos = {}, ...hijos) => {
  const e = document.createElementNS(SVG, nombre);
  poner(e, atributos);
  e.append(...hijos);
  return e;
};
const poner = (e, atributos) => { for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v); };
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

/** Mano de perfil: muñeca en (0,0), dedos hacia +x. */
function manoDePerfil(forma = "natural", color = C.mano) {
  const dedos = {
    natural: [[0, 0], [20, -3], [34, 3], [39, 15]],
    garra: [[0, 0], [17, -11], [32, -8], [33, 6], [24, 12]],
    tiesa: [[0, 0], [20, -1], [36, -2], [52, -3]],
  }[forma];
  const pulgar = { natural: [[4, 3], [14, 9], [23, 13]], garra: [[4, 2], [14, 5], [22, 3]], tiesa: [[4, 3], [14, 9], [22, 14]] }[forma];
  return el("g", {}, trazo(pulgar, 6, color), trazo(dedos, 7, color), trazo(dedos.slice(0, 2), 10, color));
}

function brazosColgando() {
  const raiz = el("g"), persona = el("g");
  raiz.append(
    rect(66, 236, 92, 11, C.piano, { rx: 4 }), rect(76, 247, 7, 60, C.piano), rect(141, 247, 7, 60, C.piano),
    rect(218, 195, 118, 9, C.tecla, { stroke: C.borde }), rect(218, 204, 118, 12, C.piano), rect(330, 120, 54, 187, C.piano, { rx: 4 }),
    trazo([[342, 116], [356, 66]], 7, C.borde), texto(362, 54, "tablet", { "font-size": 14 }),
  );
  const tronco = trazo([[114, 222], [122, 130]], 34, C.cuerpo);
  persona.append(trazo([[116, 224], [196, 232], [192, 300], [214, 303]], 20, C.cuerpo), tronco,
    el("circle", { cx: 132, cy: 78, r: 23, fill: C.cuerpo }), trazo([[124, 122], [129, 95]], 13, C.cuerpo));
  const superior = trazo([], 15, C.brazo), antebrazo = trazo([], 12, C.brazo), mano = manoDePerfil();
  const flecha = texto(92, 118, "↕", { "font-size": 30, fill: C.mal });
  raiz.append(persona, superior, antebrazo, mano, flecha);
  return {
    raiz, duracion: 12,
    cuadro(t) {
      const hombro = [122, 128 - interpolar(t, [[0.04, 0], [0.12, 11], [0.17, 11], [0.2, 0]])];
      const balanceo = t > 0.78 && t < 0.98 ? 7 * Math.sin((t - 0.78) * 95) * Math.exp(-(t - 0.78) * 16) : 0;
      const a = (interpolar(t, [[0.4, 0], [0.52, 17], [0.7, 17], [0.77, 0]]) + balanceo) * Math.PI / 180;
      const b = (interpolar(t, [[0.4, 3], [0.54, 90], [0.7, 90], [0.77, 3]]) + balanceo) * Math.PI / 180;
      const codo = [hombro[0] + 58 * Math.sin(a), hombro[1] + 58 * Math.cos(a)];
      const muneca = [codo[0] + 62 * Math.sin(b), codo[1] + 62 * Math.cos(b)];
      muneca[1] = Math.min(muneca[1], 252);
      poner(superior, { points: `${hombro} ${codo}` });
      poner(antebrazo, { points: `${codo} ${muneca}` });
      poner(mano, { transform: `translate(${muneca}) rotate(${90 - b * 180 / Math.PI})` });
      poner(flecha, { opacity: t > 0.04 && t < 0.24 ? 1 : 0 });
      return frase(t, [[0, "Sube los hombros y suéltalos"], [0.24, "Los brazos cuelgan y pesan"], [0.42, "Lleva la mano a las teclas, igual de suelta"], [0.7, "Déjala caer otra vez"]]);
    },
  };
}

function caida() {
  const codo = [44, 150], largo = 165;
  const tecla = el("g", {}, rect(286, 226, 120, 16, C.tecla, { stroke: C.borde, rx: 2 }));
  const antebrazo = trazo([], 30, C.brazo), mano = manoDePerfil(), nota = texto(372, 190, "♪", { "font-size": 44, fill: C.mano });
  const abajo = texto(326, 90, "", { "font-size": 40, fill: C.mal });
  const raiz = el("g", {}, rect(278, 243, 136, 34, C.piano, { rx: 3 }), tecla, antebrazo, mano, nota, abajo);
  return {
    raiz, duracion: 6,
    cuadro(t) {
      const g = interpolar(t, [[0, 13], [0.12, 13], [0.36, -9], [0.48, -9], [0.55, 16.5], [0.6, 16.5], [0.7, 4], [0.85, 13], [1, 13]]);
      const caidaMano = interpolar(t, [[0.12, 0], [0.36, 26], [0.48, 24], [0.55, -4], [0.6, -4], [0.7, 14], [0.85, 0]]);
      const a = g * Math.PI / 180;
      const muneca = [codo[0] + largo * Math.cos(a), codo[1] + largo * Math.sin(a)];
      poner(antebrazo, { points: `${codo} ${muneca}` });
      poner(mano, { transform: `translate(${muneca}) rotate(${caidaMano}) scale(2.7)` });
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

/** Mano derecha vista desde arriba; la izquierda es su espejo. */
function manoDesdeArriba(izquierda) {
  const dedos = [
    [[168, 246], [140, 208], [122, 158]], [[178, 206], [170, 160], [166, 120]], [[207, 200], [209, 150], [210, 108]],
    [[236, 204], [248, 160], [254, 120]], [[260, 218], [284, 178], [298, 146]],
  ].map((p, i) => trazo(p, i ? 21 : 24, C.mano));
  const palma = el("path", { d: "M166 208 Q210 186 266 210 Q274 250 246 282 L246 330 L184 330 L184 282 Q160 260 166 208Z", fill: C.brazo });
  return { grupo: el("g", izquierda ? { transform: "translate(420 0) scale(-1 1)" } : {}, ...dedos, palma), dedos };
}

function pulgar(izquierda) {
  const teclas = tecladoDesdeArriba(), mano = manoDesdeArriba(izquierda);
  teclas.activar(2);
  const arco = el("path", { d: "M88 176 Q96 146 122 134", fill: "none", stroke: C.mal, "stroke-width": 4, "stroke-dasharray": "2 8", "stroke-linecap": "round" });
  mano.grupo.append(arco);
  return {
    raiz: el("g", {}, teclas.grupo, mano.grupo), duracion: 5,
    cuadro(t) {
      poner(mano.dedos[0], { transform: `rotate(${11 * Math.sin(t * 4 * Math.PI) - 4} 168 246)` });
      return "El dedo del medio sostiene; el pulgar se mueve en el aire";
    },
  };
}

function giro(izquierda) {
  const teclas = [-1, 0, 1, 2, 3, 4, 5].map((i) => rect(centro(i) - 22, 232, 44, 48, C.tecla, { stroke: C.borde, rx: 2 }));
  const dedo = (x, xb, y, g) => trazo([[xb, 150], [x, y - 28], [x, y]], g, C.mano);
  const mano = el("g", {}, dedo(166, 176, 208, 19), dedo(210, 210, 203, 19), dedo(254, 244, 208, 19), dedo(298, 270, 221, 18), dedo(122, 150, 221, 23),
    el("ellipse", { cx: 210, cy: 145, rx: 72, ry: 29, fill: C.brazo }));
  const flechas = [texto(96, 120, "↺", { "font-size": 44, fill: C.mal }), texto(324, 120, "↻", { "font-size": 44, fill: C.mal })];
  const pulgarEn = izquierda ? 4 : 0;
  const raiz = el("g", {}, ...teclas, mano, ...flechas, texto(centro(pulgarEn), 302, "pulgar"), texto(centro(4 - pulgarEn), 302, "meñique"));
  return {
    raiz, duracion: 4,
    cuadro(t) {
      const angulo = interpolar(t, [[0, -11], [0.2, -11], [0.5, 11], [0.7, 11], [1, -11]]);
      poner(mano, { transform: `rotate(${angulo} 210 140)${izquierda ? " translate(420 0) scale(-1 1)" : ""}` });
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
      mano.dedos.forEach((d, j) => poner(d, { stroke: sonando && j === activo ? C.mal : C.mano }));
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
  const dedos = [24, 21, 21, 21, 21].map((g) => trazo([], g, C.mano));
  const palma = el("path", { d: "M160 226 Q210 200 268 226 Q276 262 246 290 L246 330 L184 330 L184 290 Q154 268 160 226Z", fill: C.brazo });
  const mano = el("g", {}, ...dedos, palma);
  return {
    raiz: el("g", {}, ...blancas, ...negras, texto(x(0), 18, "Do"), texto(x(7), 18, "Do"), mano), duracion: 4,
    cuadro(t) {
      const abierta = interpolar(t, [[0, 0], [0.2, 0], [0.38, 1], [0.46, 1], [0.62, 0]]);
      const y = interpolar(t, [[0, 26], [0.2, 26], [0.38, 0], [0.46, 0], [0.62, 26]]);
      const medio = 80 + 74 * abierta, puntas = [[210 - medio, 150], [178 - 14 * abierta, 142], [210, 134], [240 + 12 * abierta, 140], [210 + medio, 142]];
      const bases = [[172, 258], [184, 226], [207, 218], [231, 222], [254, 234]];
      dedos.forEach((d, i) => {
        const [bx, by] = bases[i], [px, py] = puntas[i];
        const codo = i % 4 ? [(bx + px) / 2, (by + py) / 2] : [(bx + px) / 2 + (i ? 14 : -14), (by + py) / 2 + 16];
        poner(d, { points: [bases[i], codo, puntas[i]].join(" ") });
      });
      poner(mano, { transform: `${izquierda ? "translate(420 0) scale(-1 1) " : ""}translate(0 ${y})` });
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
      mano.dedos.forEach((d, n) => poner(d, { stroke: n === digitos[i] - 1 ? C.mal : C.mano }));
      return lugar(i) !== lugar(j) ? "El brazo lleva la mano entera" : `Dedo ${digitos[i]}`;
    },
  };
}

/** Salto de vals visto de frente: tocar, viajar, llegar antes, apoyar y tocar. */
function salto(izquierda) {
  const teclas = Array.from({ length: 13 }, (_, i) => rect(15 + 30 * i, 236, 30, 44, C.tecla, { stroke: C.borde, rx: 2 }));
  const dedo = (px, bx) => trazo([[bx, 0], [px, 24], [px, 48]], 11, C.mano);
  const mano = el("g", {}, dedo(-46, -34), dedo(-22, -18), dedo(0, 0), dedo(22, 18), dedo(46, 34), el("ellipse", { cx: 0, cy: -2, rx: 44, ry: 17, fill: C.brazo }));
  const arco = el("path", { d: "M106 150 Q210 30 314 150", fill: "none", stroke: C.mal, "stroke-width": 3, "stroke-dasharray": "2 9", "stroke-linecap": "round" });
  const raiz = el("g", {}, ...teclas, arco, mano);
  const nombres = [texto(izquierda ? 60 : 360, 302, "nota sola"), texto(izquierda ? 314 : 106, 302, "acorde")];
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
    el("g", { transform: `translate(${x - 40} 42) scale(1.7)` }, trazo([[-16, 0], [0, 0]], 10, bien ? C.brazo : C.cuerpo), manoDePerfil(forma, bien ? C.mano : C.cuerpo)),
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
