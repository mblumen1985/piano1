// Arranque: navegación entre pantallas, piano compartido y pantalla encendida.
import { Piano } from "./midi.js";
import { iniciarConexion } from "./conexion.js";
import { iniciarPrueba } from "./prueba.js";
import { PantallaSuelta, calentamientoHecho } from "./suelta.js";
import { PantallaProgreso } from "./pantalla-progreso.js";
import { PantallaTecnica } from "./pantalla-tecnica.js";
import { contarTiempo } from "./registro.js";
import { PantallaVals } from "./vals.js";

const PANTALLAS = ["suelta", "tecnica", "vals", "progreso", "conexion", "prueba"];

const piano = new Piano();
iniciarConexion(piano);
iniciarPrueba(piano);
new PantallaSuelta(piano);
const vals = new PantallaVals(piano);
const tecnica = new PantallaTecnica(piano);
const progreso = new PantallaProgreso((fragmento) => {
  vals.elegir(fragmento);
  location.hash = "vals";
});
contarTiempo(piano);

function navegar() {
  const pedida = location.hash.slice(1);
  const actual = PANTALLAS.includes(pedida) ? pedida : calentamientoHecho() ? "vals" : "suelta";
  for (const id of PANTALLAS) document.getElementById(id).hidden = id !== actual;
  for (const enlace of document.querySelectorAll("nav a"))
    enlace.toggleAttribute("aria-current", enlace.hash === `#${actual}`);
  if (actual === "vals") vals.abrir();
  else vals.cerrar();
  if (actual === "tecnica") tecnica.abrir();
  else tecnica.cerrar();
  if (actual === "progreso") progreso.abrir();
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
