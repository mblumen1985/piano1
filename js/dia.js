// El día en curso: guarda el plan, cuenta el tiempo de práctica y dice qué sigue.
import { crearPlan, reproducir, anotar, bloqueDe, bloquesDe, pendientes, cumplido, completo, opcionesExtra, cambiar, segundosDe } from "./plan.js";
import { guardarChequeo, leerChequeos, sumarTiempo } from "./registro.js";
import { diaDe } from "./progreso.js";

const CLAVE = "plan";
const QUIETO = 60000; // ms sin tocar el piano ni la pantalla que ya no cuentan
const LOTE = 15; // s que se acumulan antes de escribir

export const tituloDe = (b) =>
  b.actividad === "vals" ? `Vals, compases ${b.desde}–${b.hasta}` : b.actividad === "tecnica" ? `Técnica: ${b.nombre}` : b.nombre;

/** Emite "cambio" cuando varía el plan o pasa el tiempo. */
export class Dia extends EventTarget {
  plan = null;
  #chequeos = [];
  #pantalla = null;
  #lugares = { suelta: { actividad: "suelta" }, tecnica: null, vals: null };
  #gesto = 0;
  #sinGuardar = 0;
  #abrir;

  /** abrir: { suelta(), tecnica(bloque), vals(bloque), hoy() } lleva a cada pantalla. */
  constructor(piano, abrir) {
    super();
    this.#abrir = abrir;
    const gesto = () => { this.#gesto = Date.now(); };
    piano.addEventListener("pulsar", gesto);
    document.addEventListener("pointerdown", gesto);
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.#escribir(); });
    setInterval(() => this.#segundo(), 1000);
  }

  /** Lee el plan de hoy o lo crea. */
  async preparar() {
    // Si el historial no responde, la app arranca igual y lo vuelve a leer al recargar.
    const limite = new Promise((_, mal) => { setTimeout(() => mal(new Error("El historial no responde")), 3000); });
    try { this.#chequeos = await Promise.race([leerChequeos(), limite]); } catch (e) { console.warn(e); }
    this.#alDia();
    this.#avisar();
  }

  #alDia() {
    const hoy = diaDe(Date.now());
    if (this.plan?.dia === hoy) return;
    try { this.plan = JSON.parse(localStorage.getItem(CLAVE)); } catch { this.plan = null; }
    if (this.plan?.dia === hoy) return;
    this.plan = reproducir(crearPlan(this.#chequeos, Date.now()), this.#chequeos);
    this.#escribir();
  }

  #avisar() { this.dispatchEvent(new Event("cambio")); }

  #escribir() {
    try { localStorage.setItem(CLAVE, JSON.stringify(this.plan)); } catch { /* sin espacio */ }
    if (!this.#sinGuardar) return;
    sumarTiempo(this.#sinGuardar);
    this.#sinGuardar = 0;
  }

  get chequeos() { return this.#chequeos; }
  get bloques() { return bloquesDe(this.plan); }
  get siguiente() { return pendientes(this.plan)[0] ?? null; }
  get cumplido() { return cumplido(this.plan); }
  get segundos() { return segundosDe(this.plan); }
  /** Último chequeo de hoy, o undefined. */
  get ultimo() { return this.#chequeos.findLast((c) => diaDe(c.fecha) === this.plan.dia); }
  get extras() { return opcionesExtra(this.#chequeos, this.plan, Date.now()); }
  get manana() { return crearPlan(this.#chequeos, Date.now() + 864e5); }

  /** Bloque de lo que hay ahora en pantalla; undefined si no es una pantalla de práctica. */
  get actual() {
    const lugar = this.#lugares[this.#pantalla];
    return this.plan && lugar ? bloqueDe(this.plan, lugar) : undefined;
  }

  enPantalla(pantalla) {
    this.#pantalla = pantalla;
    this.#gesto = Date.now();
    this.#avisar();
  }

  /** Qué nivel o compases están abiertos en cada pantalla; null si ninguno. */
  situar(pantalla, lugar) {
    this.#lugares[pantalla] = lugar && { actividad: pantalla, ...lugar };
    this.#avisar();
  }

  #segundo() {
    if (!this.plan || document.hidden || Date.now() - this.#gesto > QUIETO || !this.#lugares[this.#pantalla]) return;
    this.#alDia();
    const visto = this.actual, bloque = visto && this.plan.bloques.find((b) => b.id === visto.id);
    if (bloque) {
      bloque.segundos++;
      if (!bloque.hecho) bloque.hecho = completo({ ...bloque, minutos: visto.minutos }, null, this.#chequeos);
    } else this.plan.libre++;
    if (++this.#sinGuardar >= LOTE) this.#escribir();
    this.#avisar();
  }

  /** Guarda un chequeo y lo suma al plan. */
  registrar(datos) {
    const chequeo = { fecha: new Date().toISOString(), ...datos };
    guardarChequeo(chequeo);
    this.#alDia();
    this.#chequeos.push(chequeo);
    anotar(this.plan, chequeo, this.#chequeos);
    this.#escribir();
    this.#avisar();
  }

  #modificar(id, hacer) {
    const i = this.plan.bloques.findIndex((b) => b.id === id);
    if (i >= 0) hacer(this.plan.bloques, i);
    this.#escribir();
    this.#avisar();
  }

  marcar(id, hecho) { this.#modificar(id, (b, i) => { b[i].hecho = hecho; }); }
  quitar(id) { this.#modificar(id, (b, i) => { this.plan.libre += b[i].segundos; b.splice(i, 1); }); }

  /** Propone otra cosa para ese bloque. Devuelve false si no hay alternativa. */
  cambiar(id) {
    const otro = cambiar(this.bloques.find((b) => b.id === id), this.#chequeos, this.plan, Date.now());
    if (otro) this.#modificar(id, (b, i) => { b[i] = { ...otro, minutos: b[i].minutos }; });
    return Boolean(otro);
  }

  set breve(valor) {
    this.plan.breve = valor;
    this.#escribir();
    this.#avisar();
  }

  /** Añade un bloque por gusto y lo abre. */
  anadir(bloque) {
    this.plan.bloques.push(bloque);
    this.#escribir();
    this.abrir(bloque);
  }

  abrir(bloque) { this.#abrir[bloque.actividad](bloque); }
  verHoy() { this.#abrir.hoy(); }

  /** Añade a las propuestas de un chequeo el paso siguiente del plan, cuando su bloque ya está hecho. */
  conPlan(acciones, sensacion) {
    if (sensacion === "dolor") return [{ texto: "Terminar por hoy", hacer: () => { acciones[0]?.hacer(); this.verHoy(); } }];
    const actual = this.actual, { siguiente } = this;
    const seguir = siguiente
      ? { texto: `Sigue: ${tituloDe(siguiente)}`, hacer: () => this.abrir(siguiente) }
      : { texto: "Ver mi día", hacer: () => this.verHoy() };
    if (sensacion === "tenso" || !actual?.hecho) return acciones;
    return actual.extra ? [...acciones, seguir] : [seguir, ...acciones];
  }
}
