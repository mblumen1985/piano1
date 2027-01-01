// Arranque: navegación entre pantallas, piano y plan del día compartidos, y pantalla encendida.
import { Piano } from "./midi.js";
import { iniciarConexion } from "./conexion.js";
import { iniciarPrueba } from "./prueba.js";
import { Dia } from "./dia.js";
import { PantallaHoy } from "./pantalla-hoy.js";
import { PantallaSuelta } from "./suelta.js";
import { PantallaTecnica } from "./pantalla-tecnica.js";
import { PantallaVals } from "./vals.js";
import { PantallaProgreso } from "./pantalla-progreso.js";

const PANTALLAS = ["hoy", "suelta", "tecnica", "vals", "progreso", "conexion", "prueba"];
const ir = (pantalla) => { location.hash = pantalla; };

const piano = new Piano();
iniciarConexion(piano);
iniciarPrueba(piano);
const dia = new Dia(piano, {
  hoy: () => ir("hoy"),
  suelta: () => ir("suelta"),
  tecnica: (bloque) => { tecnica.elegir(bloque); ir("tecnica"); },
  vals: (bloque) => { vals.elegir({ modo: "espera", ...bloque }); ir("vals"); },
});
new PantallaHoy(dia);
await dia.preparar();
new PantallaSuelta(piano, dia);
const vals = new PantallaVals(piano, dia);
const tecnica = new PantallaTecnica(piano, dia);
const progreso = new PantallaProgreso((fragmento) => { vals.elegir(fragmento); ir("vals"); });

function navegar() {
  const pedida = location.hash.slice(1);
  const actual = PANTALLAS.includes(pedida) ? pedida : PANTALLAS[0];
  for (const id of PANTALLAS) document.getElementById(id).hidden = id !== actual;
  for (const enlace of document.querySelectorAll("nav a"))
    enlace.toggleAttribute("aria-current", enlace.hash === `#${actual}`);
  if (actual === "vals") vals.abrir();
  else vals.cerrar();
  if (actual === "tecnica") tecnica.abrir();
  else tecnica.cerrar();
  if (actual === "progreso") progreso.abrir();
  dia.enPantalla(actual);
  scrollTo({ top: 0 });
}
addEventListener("hashchange", navegar);
navegar();

// Evita que la tablet apague la pantalla durante la práctica.
async function mantenerEncendida() {
  if (document.visibilityState !== "visible") return;
  try { await navigator.wakeLock?.request("screen"); } catch { /* batería baja u otra restricción */ }
}
document.addEventListener("visibilitychange", mantenerEncendida);
mantenerEncendida();

// Si el permiso ya se dio en otra visita, conecta sin pedir nada.
try {
  const permiso = await navigator.permissions.query({ name: "midi" });
  if (permiso.state === "granted") piano.conectar();
} catch { /* El navegador no permite consultarlo: queda el botón. */ }
