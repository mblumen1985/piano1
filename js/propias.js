// Partituras del usuario: se leen de un archivo y se guardan solo en este navegador.
import { guardarObra, leerObras, borrarObra } from "./registro.js";
import { registrarPieza, quitarPieza } from "./piezas.js";

const MAXIMO = 15 * 1024 * 1024;

/** Error con un texto pensado para mostrarse. */
class Aviso extends Error {}

/** Extrae un archivo de un .mxl (un zip) usando su directorio central. */
async function descomprimir(bytes, elegir) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fin = bytes.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Aviso("El archivo .mxl está dañado.");
  const entradas = new Map();
  for (let i = v.getUint16(fin + 10, true), p = v.getUint32(fin + 16, true); i > 0; i--) {
    const largo = v.getUint16(p + 28, true);
    entradas.set(new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + largo)),
      { metodo: v.getUint16(p + 10, true), tamano: v.getUint32(p + 20, true), inicio: v.getUint32(p + 42, true) });
    p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  const leer = async (nombre) => {
    const e = entradas.get(nombre);
    if (!e) throw new Aviso("El archivo .mxl está incompleto.");
    const desde = e.inicio + 30 + v.getUint16(e.inicio + 26, true) + v.getUint16(e.inicio + 28, true);
    const datos = bytes.slice(desde, desde + e.tamano);
    if (e.metodo === 0) return datos;
    return new Uint8Array(await new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
  };
  return leer(elegir(new TextDecoder().decode(await leer("META-INF/container.xml"))));
}

/** UTF-8 o UTF-16, según la marca del comienzo. */
function decodificar(bytes) {
  const [a, b] = bytes;
  return new TextDecoder(a === 0xff && b === 0xfe ? "utf-16le" : a === 0xfe && b === 0xff ? "utf-16be" : "utf-8").decode(bytes);
}

const pentagramas = (parte) => Math.max(1, ...[...parte.querySelectorAll("attributes > staves")].map((e) => Number(e.textContent)));

/** Fragmentos de 8 compases; si al final sobran menos de 4, se suman al último. */
export function dividir(compases) {
  const salida = [];
  for (let desde = 1; desde <= compases; desde += 8) {
    const hasta = compases - (desde + 7) < 4 ? compases : desde + 7;
    salida.push([desde, hasta, `Fragmento ${salida.length + 1}`]);
    if (hasta === compases) break;
  }
  return salida;
}

const sinTildes = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Comprueba el archivo y lo deja listo para la app. */
export async function leerPartitura(archivo) {
  const extension = archivo.name.split(".").pop().toLowerCase();
  if (extension === "pdf") throw new Aviso("Un PDF es solo la imagen de la partitura: la app no puede leer las notas. Conviértelo antes a MusicXML.");
  if (extension === "mid" || extension === "midi") throw new Aviso("Un MIDI no trae la partitura escrita. Ábrelo en MuseScore, revísalo y expórtalo como MusicXML.");
  if (extension === "mscz" || extension === "mscx") throw new Aviso("Es un archivo de MuseScore. Ábrelo allí y expórtalo como MusicXML.");
  if (archivo.size > MAXIMO) throw new Aviso("El archivo es demasiado grande.");
  let bytes = new Uint8Array(await archivo.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b)
    bytes = await descomprimir(bytes, (indice) => new DOMParser().parseFromString(indice, "text/xml").querySelector("rootfile")?.getAttribute("full-path"));
  const xml = new DOMParser().parseFromString(decodificar(bytes), "text/xml");
  if (xml.querySelector("parsererror") || xml.documentElement.nodeName !== "score-partwise")
    throw new Aviso("No es un archivo MusicXML que pueda leer.");

  // De una partitura con voz u otros instrumentos se queda con el piano.
  const partes = [...xml.querySelectorAll("score-partwise > part")];
  const piano = partes.find((p) => pentagramas(p) === 2);
  const quedan = piano ? [piano] : partes.length === 2 ? partes : null;
  if (!quedan) throw new Aviso("Necesito una partitura de piano con dos pentagramas.");
  for (const p of partes) if (!quedan.includes(p)) {
    xml.querySelector(`score-part[id="${CSS.escape(p.id)}"]`)?.remove();
    p.remove();
  }
  for (const e of xml.querySelectorAll("credit, defaults, print, metronome")) e.remove();
  const compases = quedan[0].querySelectorAll(":scope > measure").length;
  for (const p of quedan) [...p.querySelectorAll(":scope > measure")].forEach((c, i) => {
    c.setAttribute("number", i + 1);
    c.removeAttribute("implicit");
  });
  if (!quedan.some((p) => p.querySelector("pitch"))) throw new Aviso("La partitura no tiene notas.");

  const texto = (selector) => xml.querySelector(selector)?.textContent.trim();
  const titulo = texto("work-title") || texto("movement-title") || archivo.name.replace(/\.[^.]+$/, "");
  return {
    id: `mia-${sinTildes(titulo) || "partitura"}`, titulo: titulo.slice(0, 80), autor: (texto('creator[type="composer"]') || "Mi partitura").slice(0, 60),
    compases, musicxml: new XMLSerializer().serializeToString(xml),
  };
}

const definir = ({ id, titulo, autor, compases }) => registrarPieza({
  id, titulo, autor, epoca: "Mis partituras", obra: "solo en esta tablet", tempo: 50, zoom: 1.1, propia: true,
  nota: `${compases} compases.`, fragmentos: dividir(compases),
  creditos: "Partitura añadida por ti. Está guardada solo en este navegador y no se envía a ningún sitio.",
});

export async function cargarPropias() {
  try {
    for (const obra of await leerObras()) definir(obra);
  } catch (e) {
    console.warn("No se pudieron leer tus partituras", e);
  }
}

/** Devuelve { titulo } o { error } con un texto para mostrar. Con el mismo título, reemplaza a la anterior. */
export async function anadirPropia(archivo) {
  try {
    const obra = await leerPartitura(archivo);
    await guardarObra(obra);
    quitarPieza(obra.id);
    definir(obra);
    navigator.storage?.persist?.();
    return { id: obra.id, titulo: obra.titulo };
  } catch (e) {
    if (!(e instanceof Aviso)) console.warn(e);
    return { error: e instanceof Aviso ? e.message : "No pude leer ese archivo. Prueba a exportarlo otra vez como MusicXML." };
  }
}

export async function eliminarPropia(id) {
  await borrarObra(id);
  quitarPieza(id);
}
