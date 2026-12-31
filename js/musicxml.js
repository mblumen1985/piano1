// Escribe ejercicios como MusicXML a partir de una notación corta.
//
// Compases separados por "|", tiempos por espacios. Un tiempo es:
//   C3          negra              C3+C4(51)  acorde con digitación, de grave a agudo
//   C3:.5       corchea (duración en negras)   r:2  silencio
//   "texto"     indicación sobre el tiempo siguiente

const SEMITONOS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ALTERACION = { "": 0, b: -1, "#": 1 };
const FIGURAS = { 0.5: ["eighth"], 1: ["quarter"], 1.5: ["quarter", 1], 2: ["half"], 3: ["half", 1], 4: ["whole"] };
const DIVISIONES = 2; // por negra

function leerNota(texto) {
  const m = /^([A-G])([b#]?)(\d)$/.exec(texto);
  if (!m) throw new Error(`Nota no válida: ${texto}`);
  const [, paso, signo, octava] = m, alteracion = ALTERACION[signo];
  return { paso, alteracion, octava: Number(octava), midi: 12 * (Number(octava) + 1) + SEMITONOS[paso] + alteracion };
}

/** Devuelve compases: [[{ notas, duracion, dedos, texto }]]. */
export function leer(linea) {
  return linea.split("|").map((compas) => {
    let texto = null;
    const tiempos = [];
    for (const [token] of compas.matchAll(/"[^"]*"|\S+/g)) {
      if (token.startsWith('"')) { texto = token.slice(1, -1); continue; }
      const m = /^([^:(]+)(?::([\d.]+))?(?:\((\d+)\))?$/.exec(token);
      if (!m) throw new Error(`No entiendo: ${token}`);
      const notas = m[1] === "r" ? [] : m[1].split("+").map(leerNota);
      const dedos = [...(m[3] ?? "")].map(Number);
      if (dedos.length && dedos.length !== notas.length) throw new Error(`Digitación incompleta: ${token}`);
      tiempos.push({ notas, duracion: Number(m[2] ?? 1), dedos, texto });
      texto = null;
    }
    return tiempos;
  });
}

/** Une corcheas seguidas dentro de cada grupo (mitad del compás de 4; compás entero de 3). */
function barras(tiempos, porCompas) {
  const grupo = porCompas === 4 ? 2 : porCompas;
  const salida = tiempos.map(() => null);
  let abiertas = [], pos = 0;
  const cerrar = () => {
    if (abiertas.length > 1) abiertas.forEach((i, k) => { salida[i] = k === 0 ? "begin" : k === abiertas.length - 1 ? "end" : "continue"; });
    abiertas = [];
  };
  tiempos.forEach((t, i) => {
    if (pos % grupo === 0 || t.duracion !== 0.5 || !t.notas.length) cerrar();
    if (t.duracion === 0.5 && t.notas.length) abiertas.push(i);
    pos += t.duracion;
  });
  cerrar();
  return salida;
}

const escapar = (t) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

function compasXml(tiempos, numero, { porCompas, armadura, clave, ultimo }) {
  const haz = barras(tiempos, porCompas);
  const atributos = numero > 1 ? "" : `<attributes><divisions>${DIVISIONES}</divisions><key><fifths>${armadura}</fifths></key>`
    + `<time><beats>${porCompas}</beats><beat-type>4</beat-type></time>`
    + `<clef><sign>${clave === "F" ? "F" : "G"}</sign><line>${clave === "F" ? 4 : 2}</line></clef></attributes>`;
  const cuerpo = tiempos.map(({ notas, duracion, dedos, texto }, i) => {
    const [figura, puntos = 0] = FIGURAS[duracion];
    const ritmo = `<duration>${duracion * DIVISIONES}</duration>`;
    const tipo = `<type>${figura}</type>${"<dot/>".repeat(puntos)}`;
    // OSMD dibuja también los textos de la mano oculta: van solo en una parte para no repetirse.
    const aviso = texto && clave === "G" ? `<direction placement="above"><direction-type><words>${escapar(texto)}</words></direction-type></direction>` : "";
    if (!notas.length) return `${aviso}<note><rest${duracion === porCompas ? ' measure="yes"' : ""}/>${ritmo}${tipo}</note>`;
    return aviso + notas.map((n, k) =>
      `<note>${k ? "<chord/>" : ""}<pitch><step>${n.paso}</step>${n.alteracion ? `<alter>${n.alteracion}</alter>` : ""}<octave>${n.octava}</octave></pitch>`
      + `${ritmo}${tipo}${!k && haz[i] ? `<beam number="1">${haz[i]}</beam>` : ""}`
      + `${dedos.length ? `<notations><technical><fingering>${dedos[k]}</fingering></technical></notations>` : ""}</note>`).join("");
  }).join("");
  return `<measure number="${numero}">${atributos}${cuerpo}${ultimo ? '<barline location="right"><bar-style>light-heavy</bar-style></barline>' : ""}</measure>`;
}

/** Dos partes, como el Vals: primero la derecha y luego la izquierda. */
export function crearMusicXml({ porCompas, armadura = 0, izquierda, derecha }) {
  const partes = [["P1", "G", leer(derecha)], ["P2", "F", leer(izquierda)]];
  return '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list>'
    + partes.map(([id]) => `<score-part id="${id}"><part-name/></score-part>`).join("") + "</part-list>"
    + partes.map(([id, clave, compases]) => `<part id="${id}">${compases.map((c, i) =>
      compasXml(c, i + 1, { porCompas, armadura, clave, ultimo: i === compases.length - 1 })).join("")}</part>`).join("")
    + "</score-partwise>";
}
