// Guía de prueba en la tablet: comprueba lo que puede y anota la fuerza de tus notas.
import { PRIMERA_TECLA, ULTIMA_TECLA } from "./notas.js";

const $ = (id) => document.getElementById(id);
const CLAVE = "prueba";
const NOTAS_POR_TOMA = 5;
const TOMAS = { suave: "Suave", fuerte: "Fuerte", caida: "Caída del brazo" };
const COMPROBACIONES = {
  grave: "Tecla más grave", aguda: "Tecla más aguda", acorde: "Acorde de tres notas",
  pedal: "Pedal", reconexion: "Reconexión del cable",
};

export function iniciarPrueba(piano) {
  let datos = { dispositivo: "", tomas: {}, hechas: {} };
  try { datos = { ...datos, ...JSON.parse(localStorage.getItem(CLAVE)) }; } catch { /* datos dañados */ }
  let grabando = null, desconectado = false;
  const pulsadas = new Set();

  const visible = () => !$("prueba").hidden;

  function mostrar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* sin espacio */ }
    for (const id of Object.keys(COMPROBACIONES)) $(`ok-${id}`).textContent = datos.hechas[id] ? "✓" : "○";
    for (const id of Object.keys(TOMAS)) {
      const valores = datos.tomas[id] ?? [];
      const boton = $(`toma-${id}`);
      boton.textContent = grabando === id ? "Toca ahora…" : valores.length ? "Repetir" : "Empezar";
      boton.setAttribute("aria-pressed", grabando === id);
      $(`valores-${id}`).textContent = valores.join("  ") || "—";
    }
    $("resultados").textContent = [
      `Piano: ${datos.dispositivo || "sin conectar"}`,
      ...Object.entries(TOMAS).map(([id, n]) => `${n}: ${datos.tomas[id]?.join(", ") || "sin probar"}`),
      ...Object.entries(COMPROBACIONES).map(([id, n]) => `${n}: ${datos.hechas[id] ? "sí" : "sin comprobar"}`),
    ].join("\n");
  }

  function marcar(id) {
    if (!datos.hechas[id]) { datos.hechas[id] = true; mostrar(); }
  }

  piano.addEventListener("conexion", ({ detail: { estado, nombres } }) => {
    const conectado = estado === "conectado";
    $("prueba-estado").textContent = conectado ? `Conectado: ${nombres.join(", ")}` : $("estado-titulo").textContent;
    $("prueba-conectar").hidden = conectado;
    if (conectado) {
      datos.dispositivo = nombres.join(", ");
      if (desconectado) marcar("reconexion");
    } else {
      if (datos.dispositivo && estado === "sin-piano" && visible()) desconectado = true;
      pulsadas.clear();
    }
    mostrar();
  });

  piano.addEventListener("pulsar", ({ detail: { nota, fuerza } }) => {
    pulsadas.add(nota);
    if (!visible()) return;
    if (nota === PRIMERA_TECLA) marcar("grave");
    if (nota === ULTIMA_TECLA) marcar("aguda");
    if (pulsadas.size >= 3) marcar("acorde");
    if (grabando) {
      datos.tomas[grabando].push(fuerza);
      if (datos.tomas[grabando].length >= NOTAS_POR_TOMA) grabando = null;
      mostrar();
    }
  });
  piano.addEventListener("soltar", ({ detail: { nota } }) => pulsadas.delete(nota));
  piano.addEventListener("pedal", ({ detail: { pisado } }) => { if (pisado && visible()) marcar("pedal"); });

  $("prueba-conectar").addEventListener("click", () => piano.conectar());
  for (const id of Object.keys(TOMAS))
    $(`toma-${id}`).addEventListener("click", () => {
      grabando = id;
      datos.tomas[id] = [];
      mostrar();
    });
  $("copiar").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("resultados").textContent);
      $("copiar").textContent = "Copiado";
    } catch {
      $("copiar").textContent = "No se pudo copiar";
    }
    setTimeout(() => { $("copiar").textContent = "Copiar resultados"; }, 2000);
  });
  mostrar();
}
