// Catálogo de piezas: fragmentos, orden de estudio y créditos. Compases escritos, sin contar repeticiones.

export const MANOS = ["izquierda", "derecha", "juntas"];
export const VOCES = ["baja", "media", "alta"];
export const NOMBRE_MANO = {
  izquierda: "mano izquierda", derecha: "mano derecha", juntas: "manos juntas",
  baja: "voz baja", media: "voz media", alta: "voz alta",
};

const PDMX = 'De la colección <a href="https://zenodo.org/records/15571083">PDMX</a>, dominio público.';

/**
 * casillas: primeras casillas [desde, hasta]; al tocar de corrido se salta a la segunda.
 * soloDerecha: primer compás de los fragmentos en que la izquierda descansa.
 * tempo: pulso inicial del metrónomo. tempoReal: velocidad aproximada de concierto, para escuchar. empezar: índice del fragmento por el que conviene empezar.
 * voces: se puede estudiar voz por voz; indica en qué fragmentos descansa cada una.
 */
export const PIEZAS = [
  {
    id: "vals", titulo: "Vals del Minuto", autor: "Chopin", epoca: "Romántico", obra: "Op. 64 n.º 1", tempo: 50, tempoReal: 210, empezar: [1, 2, 0],
    casillas: [[36, 36]], soloDerecha: [1, 70],
    nota: "Mano ligera en la figura que gira y vals en la izquierda.",
    fragmentos: [
      [1, 4, "La figura que gira"], [5, 12, "Tema"], [13, 20, "Tema, segunda vez"], [21, 28, "Segunda idea"],
      [29, 37, "Segunda idea, cierre"], [38, 45, "Parte cantada"], [46, 53, "Parte cantada, respuesta"],
      [54, 61, "Parte cantada, con adornos"], [62, 69, "Parte cantada, final"], [70, 77, "Trino y regreso"],
      [78, 85, "Vuelve el tema"], [86, 93, "Vuelve el tema, segunda vez"], [94, 101, "Vuelve la segunda idea"],
      [102, 109, "Vuelve la segunda idea, cierre"], [110, 117, "Última vuelta"], [118, 125, "Final y escala"],
    ],
    creditos: 'Partitura digital de <a href="https://chopinscores.org">The Fryderyk Chopin Institute</a>, a partir de la primera edición de París, con licencia <a href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</a>. Adaptada: convertida a MusicXML, con La bemol en el compás 34 y los acordes de la mano izquierda en su pentagrama. Aún no incluye digitación ni ligaduras de fraseo.',
  },
  {
    id: "fuga", titulo: "Fuga en do menor", autor: "Bach", epoca: "Barroco", obra: "BWV 847, El clave bien temperado I", tempo: 46, tempoReal: 76,
    voces: { baja: [1] }, zoom: 1.2,
    nota: "Tres voces y un tema que pasa de una a otra ocho veces. Se estudia voz por voz.",
    fragmentos: [
      [1, 4, "Tema y respuesta"], [5, 8, "Entra la voz baja"], [9, 12, "El tema en mayor"], [13, 16, "Vuelve a la voz media"],
      [17, 19, "Juego entre voces"], [20, 22, "El tema arriba"], [23, 25, "Último descanso"], [26, 28, "El tema en el bajo"], [29, 31, "Final"],
    ],
    creditos: `Edición <a href="https://welltemperedclavier.org">Open Well-Tempered Clavier</a>, de MuseScore. ${PDMX} El reparto en voces y las entradas del tema se añadieron para esta app.`,
  },
  {
    id: "k545", titulo: "Sonata fácil, primer movimiento", autor: "Mozart", epoca: "Clásico", obra: "K. 545", tempo: 54, tempoReal: 126,
    nota: "Escalas parejas y un acompañamiento que no debe pesar.",
    fragmentos: [
      [1, 4, "Primer tema"], [5, 8, "Escalas que bajan"], [9, 13, "Puente"], [14, 17, "Segundo tema"], [18, 21, "Arpegios entre manos"],
      [22, 25, "Hacia el trino"], [26, 28, "Cierre"], [29, 32, "Desarrollo"], [33, 36, "Desarrollo, diálogo"], [37, 41, "Camino de vuelta"],
      [42, 45, "Vuelve el tema, en Fa"], [46, 49, "Escalas"], [50, 53, "Escalas y puente"], [54, 58, "Puente"], [59, 62, "Segundo tema, en Do"],
      [63, 66, "Arpegios"], [67, 70, "Hacia el trino"], [71, 73, "Final"],
    ],
    creditos: `Transcripción publicada en MuseScore. ${PDMX} Corregida con la edición impresa de 1878.`,
  },
  {
    id: "liebestraum", titulo: "Liebestraum n.º 3", autor: "Liszt", epoca: "Romántico", obra: "S. 541", tempo: 60, tempoReal: 112, zoom: 1,
    nota: "La melodía canta en el centro y las dos manos la comparten.",
    fragmentos: [
      [1, 7, "El canto"], [8, 13, "El canto, otra vez"], [14, 19, "Empieza a moverse"], [20, 25, "Hacia la cadencia"], [26, 27, "Primera cadencia"],
      [28, 33, "El canto arriba"], [34, 38, "Crece"], [39, 44, "Con pasión"], [45, 51, "El punto más alto"], [52, 57, "Apasionado"], [58, 60, "Hacia la cadencia"],
      [61, 63, "Segunda cadencia"], [64, 69, "Vuelve en calma"], [70, 76, "Se aleja"], [77, 82, "Despedida"], [83, 88, "Acordes finales"],
    ],
    creditos: `Transcripción publicada en MuseScore. ${PDMX} Corregida tras compararla con otras dos ediciones.`,
  },
  {
    id: "clair", titulo: "Claro de luna", autor: "Debussy", epoca: "Impresionista", obra: "Suite bergamasque, 3", tempo: 36, tempoReal: 48, zoom: 1,
    nota: "Sonido suave y controlado, sin apretar para tocar piano.",
    fragmentos: [
      [1, 8, "Comienzo"], [9, 14, "Se abre"], [15, 18, "Tempo rubato"], [19, 22, "Acordes"], [23, 26, "Acordes, hacia abajo"], [27, 30, "Un poco mosso"],
      [31, 36, "Arpegios que crecen"], [37, 42, "En animant"], [43, 50, "Calmato"], [51, 54, "Vuelve el comienzo"], [55, 58, "Con arpegios"], [59, 65, "Se apaga"], [66, 72, "Final"],
    ],
    creditos: `Transcripción publicada en MuseScore. ${PDMX} Corregida tras compararla con otras tres ediciones.`,
  },
  {
    id: "arabesque", titulo: "Arabesque n.º 1", autor: "Debussy", epoca: "Impresionista", obra: "L. 66", tempo: 50, tempoReal: 92, zoom: 1,
    nota: "Tres notas contra dos, con las manos flotando.",
    fragmentos: [
      [1, 5, "Introducción"], [6, 12, "Tema"], [13, 18, "Crece"], [19, 25, "Responde"], [26, 32, "Ondas"], [33, 38, "Hacia el centro"],
      [39, 46, "Parte central"], [47, 54, "Mosso"], [55, 62, "Parte central, otra vez"], [63, 70, "Risoluto"], [71, 75, "Vuelve la introducción"],
      [76, 82, "Vuelve el tema"], [83, 88, "Crece"], [89, 94, "Empieza el final"], [95, 98, "Se calma"], [99, 107, "Final"],
    ],
    creditos: `Transcripción publicada en MuseScore. ${PDMX} Corregida tras compararla con otras tres ediciones.`,
  },
].map(completar);

function completar(p) {
  return { casillas: [], soloDerecha: [], empezar: [0], ...p, fragmentos: p.fragmentos.map(([desde, hasta, nombre]) => ({ pieza: p.id, desde, hasta, nombre })) };
}

/** Partituras del usuario, además del catálogo. */
export const registrarPieza = (p) => { PIEZAS.push(completar(p)); };
export function quitarPieza(id) {
  const i = PIEZAS.findIndex((p) => p.id === id);
  if (i >= 0) PIEZAS.splice(i, 1);
}

export const pieza = (id) => PIEZAS.find((p) => p.id === id);
export const ultimoCompas = (p) => p.fragmentos.at(-1).hasta;

/** Pieza de un registro; los primeros del Vals se guardaron con otra forma. null si no es de una pieza. */
export const piezaDe = (c) => (c.actividad === "vals" ? "vals" : c.actividad === "pieza" ? c.pieza : null);
export const mismo = (a, b) => a.pieza === b.pieza && a.desde === b.desde && a.hasta === b.hasta;
/** Registro o bloque de ese tramo exacto. */
export const esDe = (c, f) => piezaDe(c) === f.pieza && c.desde === f.desde && c.hasta === f.hasta;

/** Lo que se estudia de un fragmento, en orden: voces en una fuga, manos en lo demás. */
export function partesDe(f) {
  const p = pieza(f.pieza);
  if (p.voces) return [...VOCES.filter((v) => !(p.voces[v] ?? []).includes(f.desde)), "juntas"];
  return p.soloDerecha.includes(f.desde) ? ["derecha"] : MANOS;
}

/** Fragmentos en el orden en que conviene aprenderlos. */
export const ordenDe = (p) => [...new Set([...p.empezar, ...p.fragmentos.keys()])].map((i) => p.fragmentos[i]);

/** Ordena los extremos y los limita a los compases que existen. */
export function normalizar(p, desde, hasta) {
  const ultimo = ultimoCompas(p);
  const limitar = (n, defecto) => (Number.isFinite(n) ? Math.min(ultimo, Math.max(1, Math.round(n))) : defecto);
  const a = limitar(desde, 1), b = limitar(hasta, a);
  return { desde: Math.min(a, b), hasta: Math.max(a, b) };
}

export const indiceDe = (p, { desde, hasta }) => p.fragmentos.findIndex((f) => f.desde === desde && f.hasta === hasta);
