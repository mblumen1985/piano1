// Pantalla de conexión: estado del piano, teclado en vivo y fuerza.
import { Teclado } from "./teclado.js";
import { nombreNota } from "./notas.js";

const $ = (id) => document.getElementById(id);
const MAX_RECIENTES = 12;

const MENSAJES = {
  "conectado": () => ["Piano conectado", "Toca cualquier tecla, con la mano suelta."],
  "sin-piano": () => ["No encuentro el piano", "Enciéndelo y revisa el cable USB. Aparecerá aquí en cuanto lo detecte."],
  "sin-permiso": () => ["Falta tu permiso", "En Chrome, toca el icono a la izquierda de la dirección, entra en Permisos, permite los dispositivos MIDI y recarga la página."],
  "no-compatible": () => ["Este navegador no lee el piano", "Abre esta página en Chrome."],
  "inseguro": () => ["Conexión no segura", "Abre la página con una dirección que empiece por https://."],
  "error": (detalle) => ["No pude conectar con el piano", `Desconecta el cable, vuelve a conectarlo y recarga la página. Detalle: ${detalle}`],
};

export function iniciarConexion(piano) {
  const teclado = new Teclado($("teclado"));
  const pulsadas = new Set();
  let total = 0;

  function mostrarPulsadas() {
    $("ahora").textContent = pulsadas.size
      ? [...pulsadas].sort((a, b) => a - b).map(nombreNota).join("  ")
      : "—";
  }

  piano.addEventListener("conexion", ({ detail: { estado, nombres, detalle } }) => {
    $("chip").dataset.estado = estado;
    $("chip").textContent = estado === "conectado" ? "Piano conectado" : "Sin piano";
    const [titulo, ayuda] = MENSAJES[estado](detalle);
    $("estado").dataset.estado = estado;
    $("estado-titulo").textContent = titulo;
    $("estado-ayuda").textContent = ayuda;
    $("dispositivo").textContent = nombres.join(", ");
    $("conectar").hidden = estado === "conectado" || estado === "sin-piano";
    if (estado !== "conectado") {
      // Si se suelta el cable con teclas pulsadas, nunca llega el aviso de soltarlas.
      pulsadas.clear();
      teclado.soltarTodo();
      mostrarPulsadas();
      $("pedal").textContent = "Suelto";
    }
  });

  piano.addEventListener("pulsar", ({ detail: { nota, fuerza } }) => {
    pulsadas.add(nota);
    teclado.pulsar(nota);
    mostrarPulsadas();
    $("fuerza").value = fuerza;
    $("fuerza-numero").textContent = fuerza;
    $("total").textContent = ++total;

    const fila = document.createElement("li");
    const nombre = document.createElement("span");
    nombre.textContent = nombreNota(nota);
    const valor = document.createElement("span");
    valor.textContent = fuerza;
    fila.append(nombre, valor);
    $("recientes").prepend(fila);
    while ($("recientes").children.length > MAX_RECIENTES) $("recientes").lastChild.remove();
  });

  piano.addEventListener("soltar", ({ detail: { nota } }) => {
    pulsadas.delete(nota);
    teclado.soltar(nota);
    mostrarPulsadas();
  });

  piano.addEventListener("pedal", ({ detail: { pisado } }) => {
    $("pedal").textContent = pisado ? "Pisado" : "Suelto";
  });

  $("conectar").addEventListener("click", () => piano.conectar());
}
