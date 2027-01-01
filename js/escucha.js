// Escuchar: la tablet toca las notas de la partitura con un sonido sencillo de piano. No evalúa nada.
import { programar } from "./ritmo.js";

const ADELANTO = 0.25; // s que se programan por delante
const REVISION = 60; // ms entre revisiones
const MARGEN = 0.4; // s antes de la primera nota; deja sitio a las notas de adorno
const ADORNO = 0.08; // s que dura cada nota de adorno
const ARMONICOS = [0, 1, 0.5, 0.28, 0.17, 0.11, 0.07, 0.04, 0.025];

/**
 * Lo que suena, en orden: [{ negra, dura, antes, midi }]. negra y dura en negras; antes, segundos de adelanto de un adorno.
 * Une las notas ligadas y suena una sola vez la que comparten dos voces. Trinos y mordentes suenan como nota simple.
 */
export function interpretar(notas, compases) {
  const salida = [], ultima = new Map(); // última vez que sonó cada altura
  for (const { compas, negra } of programar([], compases).inicios) {
    const suyas = notas.filter((n) => n.compas === compas).sort((a, b) => a.tiempo - b.tiempo);
    for (const n of suyas) {
      const inicio = negra + n.tiempo;
      if (n.gracia) {
        const grupo = [...new Set(suyas.filter((o) => o.gracia && Math.abs(o.tiempo - n.tiempo) < 1e-3).map((o) => o.entrada))];
        salida.push({ negra: inicio, dura: 0, antes: (grupo.length - grupo.indexOf(n.entrada)) * ADORNO, midi: n.midi });
        continue;
      }
      const previa = ultima.get(n.midi), fin = previa && previa.negra + previa.dura;
      if (previa && Math.abs(previa.negra - inicio) < 0.03) {
        previa.dura = Math.max(previa.dura, n.duracion);
        continue;
      }
      if (n.ligada && previa && fin > inicio - 0.05) {
        previa.dura = Math.max(previa.dura, inicio + n.duracion - previa.negra);
        continue;
      }
      if (previa && fin > inicio) previa.dura = inicio - previa.negra; // la misma tecla se vuelve a tocar
      const nueva = { negra: inicio, dura: n.duracion, antes: 0, midi: n.midi };
      ultima.set(n.midi, nueva);
      salida.push(nueva);
    }
  }
  return salida.sort((a, b) => a.negra - b.negra || b.antes - a.antes);
}

export class Escucha {
  #ui;
  #lienzo;
  #alTerminar;
  #audio = null;
  #onda = null;
  #salida = null;
  #reloj = null;
  #cuadro = 0;
  #turno = 0; // invalida un arranque si se detiene mientras el audio despierta
  #sonando = false;

  /** alTerminar(): acabó o se detuvo; el modo activo recupera su marca y su mensaje. */
  constructor(ui, lienzo, alTerminar) {
    this.#ui = ui;
    this.#lienzo = lienzo;
    this.#alTerminar = alTerminar;
  }

  get sonando() { return this.#sonando; }

  /** Debe llamarse desde un toque del usuario. tempo: pulsos por minuto; compases: en el orden en que suenan. */
  async empezar({ notas, pasos, compases, tempo }) {
    this.detener();
    const turno = ++this.#turno, negra = 60 / tempo / compases[0].unidad; // s
    const { eventos, inicios, largo } = programar(pasos, compases);
    const sonidos = interpretar(notas, compases)
      .map((s) => ({ midi: s.midi, cuando: s.negra * negra - s.antes, dura: s.antes ? ADORNO : s.dura * negra }))
      .sort((a, b) => a.cuando - b.cuando);
    this.#sonando = true;
    this.#boton();
    try {
      this.#audio ??= new AudioContext({ latencyHint: "interactive" });
      await this.#audio.resume();
    } catch (e) {
      console.warn(e);
      if (turno !== this.#turno) return;
      this.detener();
      this.#ui("mensaje").textContent = "No pude iniciar el sonido. Recarga la página e inténtalo otra vez.";
      return;
    }
    if (turno !== this.#turno) return;
    const audio = this.#audio;
    this.#onda ??= audio.createPeriodicWave(new Float32Array(ARMONICOS.length), Float32Array.from(ARMONICOS));
    this.#salida = audio.createDynamicsCompressor(); // evita que los acordes saturen
    this.#salida.connect(audio.destination);
    const inicio = audio.currentTime + MARGEN;
    let siguiente = 0, actual = null;
    const adelantar = () => {
      for (; siguiente < sonidos.length && inicio + sonidos[siguiente].cuando < audio.currentTime + ADELANTO; siguiente++)
        this.#nota(inicio + sonidos[siguiente].cuando, sonidos[siguiente]);
    };
    adelantar();
    this.#reloj = setInterval(adelantar, REVISION);
    const seguir = () => {
      const ahora = (audio.currentTime - (audio.outputLatency || 0) - inicio) / negra;
      if (ahora > largo + 0.3 / negra) return this.detener();
      const evento = eventos.findLast((e) => e.negra <= ahora + 0.02) ?? eventos[0];
      if (evento && evento !== actual) this.#lienzo.marcar(evento.paso, { desplazar: true });
      actual = evento;
      const texto = `Escuchando · compás ${(inicios.findLast((c) => c.negra <= ahora) ?? inicios[0]).compas}`;
      if (this.#ui("mensaje").textContent !== texto) this.#ui("mensaje").textContent = texto;
      this.#cuadro = requestAnimationFrame(seguir);
    };
    seguir();
  }

  detener() {
    this.#turno++;
    clearInterval(this.#reloj);
    cancelAnimationFrame(this.#cuadro);
    this.#salida?.disconnect();
    this.#salida = null;
    if (!this.#sonando) return;
    this.#sonando = false;
    this.#boton();
    this.#alTerminar();
  }

  #boton() {
    this.#ui("escuchar").textContent = this.#sonando ? "Parar" : "Escuchar";
    this.#ui("partitura").closest(".practica").classList.toggle("escuchando", this.#sonando);
  }

  /** Ataque rápido, caída como la de una cuerda (más larga en los graves) y apagado al soltar. */
  #nota(cuando, { midi, dura }) {
    const audio = this.#audio, t = Math.max(cuando, audio.currentTime), fin = t + Math.max(dura, ADORNO);
    const oscilador = audio.createOscillator(), filtro = audio.createBiquadFilter(), volumen = audio.createGain();
    const frecuencia = 440 * 2 ** ((midi - 69) / 12), fuerte = 0.2;
    oscilador.setPeriodicWave(this.#onda);
    oscilador.frequency.value = frecuencia;
    filtro.type = "lowpass";
    filtro.frequency.setValueAtTime(Math.min(9000, 1500 + frecuencia * 6), t);
    filtro.frequency.setTargetAtTime(Math.min(6000, 500 + frecuencia * 2.5), t, 0.25);
    volumen.gain.setValueAtTime(0, t);
    volumen.gain.linearRampToValueAtTime(fuerte, t + 0.005);
    volumen.gain.setTargetAtTime(0, t + 0.005, Math.min(3, Math.max(0.35, 1.6 * 2 ** ((60 - midi) / 18))));
    volumen.gain.setTargetAtTime(0, fin, 0.07);
    oscilador.connect(filtro).connect(volumen).connect(this.#salida);
    oscilador.start(t);
    oscilador.stop(fin + 0.5);
  }
}
