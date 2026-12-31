// Entrada MIDI: interpreta los mensajes del piano y vigila la conexión.

/**
 * Traduce un mensaje MIDI a un evento de la app, o null si no interesa
 * (reloj, active sensing, otros controladores...).
 */
export function interpretar(datos) {
  const [estado, a, b] = datos;
  if (estado === undefined || estado >= 0xf0) return null;
  switch (estado & 0xf0) {
    case 0x90:
      // Muchos pianos envían "nota con fuerza 0" para decir "tecla soltada".
      return b > 0 ? { tipo: "pulsar", nota: a, fuerza: b } : { tipo: "soltar", nota: a };
    case 0x80:
      return { tipo: "soltar", nota: a };
    case 0xb0:
      return a === 64 ? { tipo: "pedal", pisado: b >= 64 } : null;
    default:
      return null;
  }
}

/** Android expone a veces entradas virtuales que no son un piano. */
const esVirtual = (entrada) => /midi through/i.test(entrada.name ?? "");

/**
 * Emite:
 *  - "conexion": detail = { estado, nombres }
 *      estado: "conectado" | "sin-piano" | "sin-permiso" | "no-compatible" | "inseguro" | "error"
 *  - "pulsar" | "soltar" | "pedal": detail = evento de interpretar() + { tiempo } en ms
 */
export class Piano extends EventTarget {
  #acceso = null;

  async conectar() {
    if (this.#acceso) return this.#actualizar();
    if (!globalThis.isSecureContext) return this.#avisar("inseguro");
    if (!navigator.requestMIDIAccess) return this.#avisar("no-compatible");
    try {
      this.#acceso = await navigator.requestMIDIAccess({ sysex: false });
    } catch (e) {
      const denegado = e.name === "NotAllowedError" || e.name === "SecurityError";
      return this.#avisar(denegado ? "sin-permiso" : "error", [], e.message);
    }
    this.#acceso.addEventListener("statechange", () => this.#actualizar());
    this.#actualizar();
  }

  #actualizar() {
    const entradas = [...this.#acceso.inputs.values()].filter(
      (e) => e.state === "connected" && !esVirtual(e),
    );
    // Asignar onmidimessage abre el puerto y no duplica avisos al reconectar.
    for (const entrada of entradas) entrada.onmidimessage = (m) => this.#recibir(m);
    this.#avisar(
      entradas.length ? "conectado" : "sin-piano",
      entradas.map((e) => e.name || "Piano sin nombre"),
    );
  }

  #recibir(mensaje) {
    const evento = interpretar(mensaje.data);
    if (!evento) return;
    this.dispatchEvent(
      new CustomEvent(evento.tipo, { detail: { ...evento, tiempo: mensaje.timeStamp } }),
    );
  }

  #avisar(estado, nombres = [], detalle = "") {
    this.dispatchEvent(new CustomEvent("conexion", { detail: { estado, nombres, detalle } }));
  }
}
