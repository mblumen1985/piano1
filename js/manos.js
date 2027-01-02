// Manos y persona de los dibujos: siluetas de piel con contorno, hechas de curvas. Proporciones tomadas de una mano adulta.

const SVG = "http://www.w3.org/2000/svg";
export const PIEL = { base: "#edb996", sombra: "#d99a75", linea: "#8f5a3d", una: "#fbe3d6" };
const ROPA = { base: "#2f8a80", linea: "#174f4a" };

export const poner = (e, atributos) => { for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v); };
export const el = (nombre, atributos = {}, ...hijos) => {
  const e = document.createElementNS(SVG, nombre);
  poner(e, atributos);
  e.append(...hijos);
  return e;
};
const n = (x) => x.toFixed(1);
const mezcla = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Puntos de una curva suave que pasa por todos los dados; con radios, los interpola. */
function curva(puntos, cerrada = false, pasos = 6) {
  const total = puntos.length, en = (i) => (cerrada ? puntos[(i + total) % total] : puntos[Math.min(total - 1, Math.max(0, i))]);
  const salida = [];
  for (let i = 0; i < (cerrada ? total : total - 1); i++) {
    const [a, b, c, d] = [en(i - 1), en(i), en(i + 1), en(i + 2)];
    for (let k = 0; k < pasos; k++) {
      const t = k / pasos;
      salida.push(b.map((_, e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3)));
    }
  }
  if (!cerrada) salida.push(puntos.at(-1));
  return salida;
}
export const suave = (puntos) => `M${curva(puntos, true).map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** Dedo o brazo: articulaciones [x, y, radio] unidas por una silueta que se afina y termina redonda. */
export function tubo(articulaciones) {
  const eje = curva(articulaciones), lados = [[], []];
  eje.forEach(([x, y, r], i) => {
    const [ax, ay] = eje[Math.max(0, i - 1)], [bx, by] = eje[Math.min(eje.length - 1, i + 1)], largo = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / largo * r, ny = (bx - ax) / largo * r;
    lados[0].push(`${n(x + nx)} ${n(y + ny)}`);
    lados[1].unshift(`${n(x - nx)} ${n(y - ny)}`);
  });
  const fin = n(eje.at(-1)[2]), base = n(eje[0][2]);
  return `M${lados[0].join("L")}A${fin} ${fin} 0 0 0 ${lados[1][0]}L${lados[1].join("L")}A${base} ${base} 0 0 0 ${lados[0][0]}Z`;
}

/**
 * Varias formas que se ven como una sola: primero todos los contornos y encima todos los rellenos.
 * Con sombra, deja además una copia tenue debajo.
 */
class Silueta {
  constructor(cuantas, { grosor = 2, color = PIEL.base, linea = PIEL.linea, sombra = null } = {}) {
    const capa = (atributos) => el("g", atributos, ...Array.from({ length: cuantas }, () => el("path")));
    this.capas = [
      ...(sombra ? [capa({ fill: "#17302e", opacity: 0.13, transform: `translate(${sombra})` })] : []),
      capa({ fill: linea, stroke: linea, "stroke-width": grosor * 2, "stroke-linejoin": "round" }), capa({ fill: color }),
    ];
    this.grupo = el("g", {}, ...this.capas);
  }
  dibujar(i, d) { for (const c of this.capas) c.children[i].setAttribute("d", d); }
  tenir(i, color) { this.capas.at(-1).children[i].setAttribute("fill", color); }
}

const raya = (ancho = 1.5, color = PIEL.sombra) => el("path", { fill: "none", stroke: color, "stroke-width": ancho, "stroke-linecap": "round" });
const angulo = ([ax, ay], [bx, by]) => Math.atan2(by - ay, bx - ax) * 180 / Math.PI;

// ——— Desde arriba ———

/** Nudillos y puntas de la mano derecha en posición de cinco dedos, del pulgar al meñique. */
const BASES = [[150, 236], [171, 197], [204, 187], [237, 191], [266, 207]];
const PUNTAS = [[122, 161], [166, 117], [210, 105], [254, 113], [298, 141]];
const ANCHOS = [[15, 12.5, 12, 10], [14, 12.5, 11, 9.5], [14, 12.5, 11.2, 9.7], [13.5, 12, 10.8, 9.3], [12, 10.5, 9.5, 8.2]];

/**
 * Mano derecha vista desde arriba; la izquierda es su espejo.
 * posar({ bases, puntas }) la mueve; marcar(i) señala un dedo con su número (null: ninguno).
 */
export function manoDesdeArriba(izquierda) {
  const silueta = new Silueta(7, { sombra: "5 7" });
  const unas = PUNTAS.map(() => el("ellipse", { fill: PIEL.una, stroke: PIEL.sombra, "stroke-width": 1 }));
  const pliegues = PUNTAS.map(() => raya()), nudillos = PUNTAS.map(() => raya(2)), tendones = [raya(1.3), raya(1.3), raya(1.3)];
  const numero = el("text", { "text-anchor": "middle", y: 5.5, "font-size": 15, "font-weight": 700, fill: "#fff", ...(izquierda && { transform: "scale(-1 1)" }) });
  const ficha = el("g", { visibility: "hidden" }, el("circle", { r: 10, fill: "#1f6b64" }), numero);
  const grupo = el("g", izquierda ? { transform: "translate(420 0) scale(-1 1)" } : {}, silueta.grupo, ...tendones, ...nudillos, ...pliegues, ...unas, ficha);
  let medios = [];

  const posar = ({ bases = BASES, puntas = PUNTAS } = {}) => {
    medios = [];
    puntas.forEach((punta, i) => {
      const base = bases[i], giro = angulo(base, punta), largo = Math.hypot(punta[0] - base[0], punta[1] - base[1]);
      // Cada dedo se curva un poco hacia el del medio; el pulgar, hacia la palma.
      const comba = [-7, -3, 0, 3, 6][i] * Math.min(1.3, largo / 80);
      const nx = -(punta[1] - base[1]) / largo, ny = (punta[0] - base[0]) / largo;
      const hacia = (t, c) => [base[0] + (punta[0] - base[0]) * t + nx * comba * c, base[1] + (punta[1] - base[1]) * t + ny * comba * c];
      const [r0, r1, r2, r3] = ANCHOS[i], medio = hacia(0.45, 1), lejos = hacia(0.76, 0.7);
      silueta.dibujar(i, tubo([[...base, r0], [...medio, r1], [...lejos, r2], [...punta, r3]]));
      medios[i] = hacia(i ? 0.3 : 0.28, 0.8);
      const final = angulo(lejos, punta), [ux, uy] = mezcla(lejos, punta, i ? 1 : 0.95);
      poner(unas[i], { rx: i ? r3 * 0.85 : 9, ry: i ? r3 * 0.66 : 6, transform: `translate(${n(ux)} ${n(uy)}) rotate(${n(final)})${i ? "" : " translate(0 2)"}` });
      const w = r1 * 0.5;
      poner(pliegues[i], { d: `M0 ${-w}Q3 0 0 ${w}M-4 ${-w * 0.7}Q-1.5 0 -4 ${w * 0.7}`, transform: `translate(${medio.map(n)}) rotate(${n(giro)})` });
      poner(nudillos[i], { d: i ? "M-3 -7Q5 0 -3 7" : "", transform: `translate(${base.map(n)}) rotate(${n(giro)})` });
    });
    const [pulgar, indice, medio, anular, menique] = bases;
    silueta.dibujar(5, suave([
      [indice[0] - 13, indice[1] + 4], [indice[0] + 6, indice[1] - 10], [medio[0], medio[1] - 8], [anular[0], anular[1] - 7], [menique[0] + 4, menique[1] - 6],
      [menique[0] + 13, menique[1] + 12], [menique[0] + 12, menique[1] + 52], [258, 300], [254, 340], [256, 400], [182, 400], [184, 340], [177, 308], [pulgar[0] + 9, pulgar[1] + 38], [pulgar[0] - 11, pulgar[1] + 10], [pulgar[0] - 4, pulgar[1] - 6],
    ]));
    // Piel entre el pulgar y el índice.
    const [px, py] = mezcla(pulgar, puntas[0], 0.3);
    silueta.dibujar(6, `M${n(indice[0] - 13)} ${n(indice[1] + 2)}Q${n((indice[0] + px) / 2 - 2)} ${n(Math.max(indice[1], py) + 14)} ${n(px + 9)} ${n(py)}L${pulgar.map(n)}L178 300L${n(indice[0] + 10)} ${n(indice[1] + 20)}Z`);
    [indice, medio, anular].forEach(([x, y], i) => poner(tendones[i], { d: `M${n(x + 1)} ${n(y + 20)}L${n(x + (214 - x) * 0.35)} ${n(y + 58)}` }));
  };
  posar();
  return {
    grupo, posar,
    marcar(i) {
      silueta.capas.at(-1).childNodes.forEach((d, j) => d.setAttribute("fill", j === i ? "#f6cda9" : PIEL.base));
      poner(ficha, { visibility: i === null ? "hidden" : "visible", ...(i !== null && { transform: `translate(${medios[i].map(n)})` }) });
      if (i !== null) numero.textContent = i + 1;
    },
  };
}

// ——— Desde detrás, a la altura de las teclas ———

/**
 * Mano derecha sobre las teclas, como la ve quien toca: el antebrazo viene hacia el que mira.
 * Origen en el centro del dorso; del pulgar al meñique hay unos 176. Devuelve { grupo, mano }: al girar se mueve solo la mano.
 */
export function manoDesdeDetras(grosor = 2) {
  const silueta = new Silueta(6, { grosor });
  const puntas = [[-84, 70, 10.5], [-44, 64, 8.5], [0, 61, 8.7], [44, 64, 8.4], [87, 71, 7.5]];
  const medias = [[-73, 42, 12.5], [-47, 30, 11], [0, 26, 11.3], [46, 30, 10.8], [79, 38, 9.5]];
  const bases = [[-44, 18, 16], [-37, -2, 13], [-2, -7, 13], [33, -3, 12.5], [58, 8, 12]];
  puntas.forEach((p, i) => silueta.dibujar(i, tubo([bases[i], medias[i], p])));
  silueta.dibujar(5, suave([[-64, 20], [-54, -8], [-38, -20], [-20, -21], [-2, -26], [16, -22], [34, -21], [52, -10], [68, 2], [70, 18], [48, 34], [0, 38], [-46, 38]]));
  const nudillos = [[-36, -13], [-2, -18], [33, -14], [58, -2]].map(([x, y]) => {
    const r = raya(2);
    poner(r, { d: `M${x - 8} ${y + 6}Q${x} ${y - 3} ${x + 8} ${y + 6}` });
    return r;
  });
  const mano = el("g", {}, silueta.grupo, ...nudillos);
  const muneca = tramo(33, 38, { grosor }), union = el("path", { d: suave([[-42, 8], [-24, -6], [0, -9], [24, -6], [42, 8], [34, 36], [0, 46], [-34, 36]]), fill: PIEL.base });
  muneca.entre([0, 34], [0, 84]);
  return { grupo: el("g", {}, mano, muneca.grupo, union, puno([0, 260], [0, 84], 56, 42, grosor)), mano };
}

// ——— De perfil ———

const PERFIL = {
  natural: { dedo: [[21, -2.4, 3.9], [32.5, 0.6, 2.7], [37.8, 7, 2.3], [39.2, 13, 1.9]], pulgar: [[6, 2.5, 3.2], [14, 6.4, 2.6], [21, 9.4, 2.3], [26.5, 11.6, 1.8]] },
  garra: { dedo: [[20, -5.5, 3.9], [30.5, -9.5, 2.8], [35.4, -2.8, 2.4], [31, 2.6, 1.9]], pulgar: [[6, 2, 3.2], [14, 4.4, 2.6], [20, 2.4, 2.3], [25.5, 4.4, 1.8]] },
  tiesa: { dedo: [[22, -2, 3.9], [34, -3.4, 2.6], [42, -4.4, 2.3], [49, -5.4, 1.8]], pulgar: [[6, 2.5, 3.2], [13.5, 7.6, 2.6], [19.5, 12, 2.3], [24.5, 15.6, 1.8]] },
};

/** Mano de perfil: muñeca en (0,0), dedos hacia +x. Otros dos dedos asoman detrás. manga: con el comienzo del antebrazo y la manga. */
export function manoDePerfil(forma = "natural", { escala = 1, manga = false } = {}) {
  const { dedo, pulgar } = PERFIL[forma], grosor = 1.9 / escala;
  const atras = (dx, dy) => {
    const s = new Silueta(1, { grosor, color: PIEL.sombra });
    s.dibujar(0, tubo([[14, -1, 3.5], ...dedo.map(([x, y, r]) => [x + dx, y + dy, r])]));
    return s.grupo;
  };
  const mano = new Silueta(2, { grosor }), gordo = new Silueta(1, { grosor });
  mano.dibujar(0, tubo([...(manga ? [[-20, 0, 5], [-9, 0, 4.2]] : []), [0, 0, 3.9], [9, -0.6, 4.6], [17, -1.4, 4.9], dedo[0], ...dedo.slice(1)]));
  mano.dibujar(1, suave([[-1, 3.2], [6, -3], [15, -4], [20, 0], [15, 4.6], [7, 5.2]])); // base del pulgar
  gordo.dibujar(0, tubo(pulgar));
  // La base del pulgar se funde con la palma.
  const union = el("path", { d: tubo([[2, 0.6, 2.6], [7, 2, 3.1], [11.5, 4.4, 2.5]]), fill: PIEL.base });
  const una = ([ax, ay], [bx, by, r], lado) => {
    const g = angulo([ax, ay], [bx, by]);
    return el("path", { d: `M-2.4 ${-r * 0.98}Q0.4 ${-r * 1.15} ${r * 0.8} ${-r * 0.35}L-1.9 ${-r * 0.3}Z`, fill: PIEL.una, stroke: PIEL.sombra, "stroke-width": 0.35, transform: `translate(${bx} ${by}) rotate(${g}) scale(1 ${lado})` });
  };
  const [, medio] = dedo, pliegue = raya(0.55);
  poner(pliegue, { d: `M${medio[0] - 0.9} ${medio[1] - 1.7}q1 .8 .9 2M${medio[0] + 0.5} ${medio[1] - 1.5}q.9 .8 .7 1.9` });
  return el("g", escala === 1 ? {} : { transform: `scale(${escala})` }, atras(1.2, 0.2), atras(2.6, -0.5),
    mano.grupo, pliegue, una(dedo[2], dedo[3], 1), gordo.grupo, union, una(pulgar[2], pulgar[3], 1), ...(manga ? [puno([-27, 0], [-13, 0], 7, 6.3, grosor)] : []));
}

/** Manga recta entre dos puntos, con el puño apenas curvo y su costura en b. */
function puno([ax, ay], [bx, by], r0, r1, grosor) {
  const largo = Math.hypot(bx - ax, by - ay), c = r1 * 0.22, costura = Math.min(largo * 0.3, r1 * 0.35);
  return el("g", { transform: `translate(${ax} ${ay}) rotate(${n(angulo([ax, ay], [bx, by]))})`, stroke: ROPA.linea, "stroke-width": grosor, "stroke-linejoin": "round" },
    el("path", { d: `M0 ${-r0}L${largo} ${-r1}Q${largo + c} 0 ${largo} ${r1}L0 ${r0}Q${c} 0 0 ${-r0}Z`, fill: ROPA.base }),
    el("path", { d: `M${largo - costura} ${-r1}Q${largo - costura + c} 0 ${largo - costura} ${r1}`, fill: "none", "stroke-width": grosor * 0.7, opacity: 0.7 }));
}

/** Piel sin contorno que borra la línea entre dos partes de un mismo brazo. */
export function union(r0, r1, r2) {
  const grupo = el("path", { fill: PIEL.base });
  return { grupo, por: (a, b, c) => poner(grupo, { d: tubo([[...a, r0], [...b, r1], [...c, r2]]) }) };
}

/** Tramo de brazo que se coloca entre dos puntos. ropa: lleva manga. */
export function tramo(r0, r1, { ropa = false, grosor = 2, bulto = 0 } = {}) {
  const s = new Silueta(1, { grosor, ...(ropa && { color: ROPA.base, linea: ROPA.linea }) });
  return {
    grupo: s.grupo,
    entre([ax, ay], [bx, by]) {
      s.dibujar(0, tubo([[ax, ay, r0], [ax + (bx - ax) * 0.3, ay + (by - ay) * 0.3, r0 + bulto], [ax + (bx - ax) * 0.7, ay + (by - ay) * 0.7, (r0 + 2 * r1) / 3], [bx, by, r1]]));
    },
  };
}

/** Persona sentada de perfil, mirando a la derecha, sin el brazo cercano. Devuelve { piernas, torso }: el torso sube con los hombros. */
export function personaSentada() {
  const forma = (d, color, linea) => el("path", { d, fill: color, stroke: linea, "stroke-width": 1.6, "stroke-linejoin": "round" });
  const pantalon = new Silueta(2, { grosor: 1.6, color: "#51697a", linea: "#2c3f4c" });
  pantalon.dibujar(0, tubo([[112, 222, 15], [150, 223, 14], [190, 226, 11]]));
  pantalon.dibujar(1, tubo([[189, 227, 11], [193, 258, 9.5], [192, 292, 7]]));
  const piernas = el("g", {},
    forma("M184 307L184 296Q192 291 200 296Q214 299 218 307Z", "#3a3f45", "#22302f"), pantalon.grupo);
  const cabeza = el("g", {},
    forma(tubo([[121, 126, 9], [125, 108, 8], [128, 92, 8]]), PIEL.base, PIEL.linea),
    forma("M111 84Q105 58 124 52Q144 48 150 62Q152 69 151 73L157 82Q158 85 152 86L152 90L150 92L151 96Q150 103 142 103Q134 103 129 98Q116 98 111 84Z", PIEL.base, PIEL.linea),
    forma("M113 92Q100 78 106 61Q114 44 134 46Q150 48 151 62Q140 66 133 64Q133 74 128 76Q125 70 122 74Q121 80 124 84Q121 93 113 92Z", "#4a3428", "#33231b"),
    forma("M122 76Q127 72 129 78Q129 84 124 85Z", PIEL.base, PIEL.linea));
  const ojo = el("path", { d: "M143.500 74v3.500M140.500 69.500q3-2 6-.5M145 95q3 .8 5-.6", fill: "none", stroke: "#4a3428", "stroke-width": 1.6, "stroke-linecap": "round" });
  const camisa = forma(suave([[116, 118], [128, 117], [137, 128], [141, 152], [137, 184], [136, 214], [128, 226], [106, 227], [98, 216], [100, 184], [101, 150], [106, 126]]), "#3b9a90", ROPA.linea);
  return { piernas, torso: el("g", {}, cabeza, ojo, camisa) };
}
