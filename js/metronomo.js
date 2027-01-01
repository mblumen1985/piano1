// Clics con Web Audio: se programan por adelantado, así el pulso no depende de la carga de la página.

const ADELANTO = 0.15; // s que se programan por delante
const REVISION = 40; // ms entre revisiones

export class Metronomo {
  #audio = null;
  #reloj = null;
  #salida = null;

  /**
   * Empieza a contar. Debe llamarse desde un toque del usuario.
   * clics: [{ segundo, acento }] desde el comienzo. Devuelve ese comienzo en el reloj de performance (ms).
   */
  async empezar({ clics, sonido }) {
    this.parar();
    this.#audio ??= new AudioContext({ latencyHint: "interactive" });
    await this.#audio.resume();
    this.#salida = this.#audio.createGain();
    this.#salida.gain.value = sonido ? 1 : 0;
    this.#salida.connect(this.#audio.destination);
    const inicio = this.#audio.currentTime + 0.2;
    let siguiente = 0;
    const programar = () => {
      while (siguiente < clics.length && inicio + clics[siguiente].segundo < this.#audio.currentTime + ADELANTO) {
        this.#clic(inicio + clics[siguiente].segundo, clics[siguiente].acento);
        siguiente++;
      }
    };
    programar();
    this.#reloj = setInterval(programar, REVISION);
    return (inicio - this.#desfase()) * 1000;
  }

  set sonido(activo) {
    if (this.#salida) this.#salida.gain.value = activo ? 1 : 0;
  }

  parar() {
    clearInterval(this.#reloj);
    this.#salida?.disconnect();
    this.#salida = null;
  }

  /** Reloj de audio menos reloj de performance, en s, contando la latencia de salida si se conoce. */
  #desfase() {
    const { contextTime, performanceTime } = this.#audio.getOutputTimestamp?.() ?? {};
    return contextTime > 0 && performanceTime > 0
      ? contextTime - performanceTime / 1000
      : this.#audio.currentTime - performance.now() / 1000;
  }

  /** Golpe corto y suave; el primer tiempo es más agudo. */
  #clic(cuando, acento) {
    const oscilador = this.#audio.createOscillator(), volumen = this.#audio.createGain();
    oscilador.type = "triangle";
    oscilador.frequency.value = acento ? 1320 : 880;
    volumen.gain.setValueAtTime(acento ? 0.5 : 0.3, cuando);
    volumen.gain.exponentialRampToValueAtTime(0.001, cuando + 0.06);
    oscilador.connect(volumen).connect(this.#salida);
    oscilador.start(cuando);
    oscilador.stop(cuando + 0.07);
  }
}
