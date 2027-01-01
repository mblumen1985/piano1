// Análisis de lo tocado con metrónomo. Sin DOM ni audio.

const FUERTE = 90; // Medido con el PX-160: "fuerte" 90–100
const COMPENSACION_MAXIMA = 150; // ms: retraso constante del sonido de la tablet, no del pianista

const acotar = (x, min, max) => Math.min(max, Math.max(min, x));
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const mediana = (v) => {
  const o = [...v].sort((a, b) => a - b), m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

/**
 * Coloca los pasos en el tiempo, medido en negras.
 * compases: [{ compas, largo }] en orden, con su largo en negras; vueltas: cuántas veces seguidas.
 * Devuelve { eventos: [{ paso, negra }], largo, inicios: [{ compas, negra, largo }] }.
 */
export function programar(pasos, compases, vueltas = 1) {
  const eventos = [], inicios = [];
  let negra = 0;
  for (let v = 0; v < vueltas; v++)
    for (const c of compases) {
      inicios.push({ ...c, negra });
      for (const paso of pasos) if (paso.compas === c.compas) eventos.push({ paso, negra: negra + paso.tiempo });
      negra += c.largo;
    }
  return { eventos, inicios, largo: negra };
}

export class Toma {
  /** inicio: instante (ms) del primer pulso; tempo: pulsos por minuto; unidad: negras que dura un pulso. */
  constructor(eventos, { inicio, tempo, unidad = 1, medirSuelta = false }) {
    this.medirSuelta = medirSuelta;
    this.pulso = 60000 / tempo / unidad; // ms por negra
    this.ventana = Math.max(180, this.pulso * 0.45);
    this.eventos = eventos.map(({ paso, negra }) => ({
      paso, instante: inicio + negra * this.pulso, pendientes: new Set(paso.notas), golpes: [], cerrado: false,
    }));
    this.deMas = [];
  }

  /** Asigna la nota al paso más cercano que la espere. Devuelve ese paso si quedó completo. */
  pulsar(nota, tiempo, fuerza) {
    let mejor = null;
    for (const e of this.eventos) {
      const d = Math.abs(e.instante - tiempo);
      if (d <= this.ventana && e.pendientes.has(nota) && (!mejor || d < Math.abs(mejor.instante - tiempo))) mejor = e;
    }
    if (!mejor) {
      const cerca = this.eventos.filter((e) => Math.abs(e.instante - tiempo) <= Math.max(this.ventana, this.pulso));
      // Adornos: se aceptan. Un trino largo sigue valiendo hasta el paso siguiente.
      const previo = this.eventos.findLast((e) => e.instante <= tiempo + this.ventana);
      if (![...cerca, previo].some((e) => e?.paso.libres.has(nota)))
        this.deMas.push(previo?.paso.compas ?? this.eventos[0]?.paso.compas);
      return null;
    }
    mejor.pendientes.delete(nota);
    mejor.golpes.push({ nota, tiempo, fuerza, fin: null });
    return mejor.pendientes.size ? null : mejor;
  }

  soltar(nota, tiempo) {
    for (const e of this.eventos) for (const g of e.golpes) if (g.nota === nota && g.fin === null && g.tiempo < tiempo) g.fin = tiempo;
  }

  /** Parte de los pasos en que se soltó la tecla sin pasarse de lo escrito. */
  #sueltas() {
    const medidos = this.eventos.filter((e) => e.golpes.length && e.golpes.every((g) => g.fin !== null));
    const aTiempo = medidos.filter((e) => e.golpes.every((g) => g.fin - g.tiempo <= e.paso.duracion * this.pulso * 1.25));
    return medidos.length ? aTiempo.length / medidos.length : 0;
  }

  /** Pasos cuyo momento ya pasó sin completarse; cada uno se avisa una vez. */
  vencidos(ahora) {
    const salida = this.eventos.filter((e) => !e.cerrado && e.instante + this.ventana < ahora);
    for (const e of salida) e.cerrado = true;
    return salida.filter((e) => e.pendientes.size);
  }

  resumen() {
    const completos = this.eventos.filter((e) => !e.pendientes.size);
    const crudos = completos.map((e) => media(e.golpes.map((g) => g.tiempo)) - e.instante);
    const retraso = crudos.length ? acotar(mediana(crudos), -COMPENSACION_MAXIMA, COMPENSACION_MAXIMA) : 0;
    const tolerancia = acotar(this.pulso * 0.1, 60, 110);
    const desvios = completos.map((e, i) => ({ compas: e.paso.compas, desvio: crudos[i] - retraso }));

    const porCompas = new Map();
    for (const { compas, desvio } of desvios) porCompas.set(compas, [...(porCompas.get(compas) ?? []), Math.abs(desvio)]);
    const irregulares = [...porCompas].filter(([, v]) => media(v) > tolerancia).map(([c]) => c);
    const conFallos = [...this.eventos.filter((e) => e.pendientes.size).map((e) => e.paso.compas), ...this.deMas];
    const golpes = this.eventos.flatMap((e) => e.golpes.map((g) => ({ ...g, compas: e.paso.compas })));
    const unicos = (v) => [...new Set(v)].sort((a, b) => a - b);

    return {
      total: this.eventos.length,
      limpios: completos.length,
      deMas: this.deMas.length,
      compases: unicos([...conFallos, ...irregulares]),
      pulso: desvios.length ? desvios.filter((d) => Math.abs(d.desvio) <= tolerancia).length / desvios.length : 0,
      tendencia: tendencia(desvios.map((d) => d.desvio), tolerancia),
      fuerza: golpes.length ? Math.round(media(golpes.map((g) => g.fuerza))) : 0,
      ...(this.medirSuelta && { sueltas: this.#sueltas() }),
      fuertes: unicos(golpes.filter((g) => g.fuerza >= FUERTE).map((g) => g.compas)),
    };
  }
}

/** Compara el primer tercio con el último: ¿corre o se frena? */
function tendencia(desvios, tolerancia) {
  const tercio = Math.floor(desvios.length / 3);
  if (tercio < 3) return "estable";
  const cambio = media(desvios.slice(-tercio)) - media(desvios.slice(0, tercio));
  if (Math.abs(cambio) <= tolerancia) return "estable";
  return cambio < 0 ? "corre" : "frena";
}

export const vaBien = ({ total, limpios, pulso, sueltas = 1 }) =>
  total > 0 && limpios / total >= 0.9 && pulso >= 0.7 && sueltas >= 0.8;

export const TEMPO = { min: 30, max: 240, inicial: 50 };

/** El tempo solo sube con la mano suelta. */
export function siguienteTempo(tempo, sensacion, bien) {
  const factor = { suelto: bien ? 1.07 : 1, algo: 0.9, tenso: 0.8 }[sensacion] ?? 1;
  const nuevo = Math.round((tempo * factor) / 2) * 2;
  return acotar(nuevo === tempo && factor > 1 ? tempo + 2 : factor === 1 ? tempo : nuevo, TEMPO.min, TEMPO.max);
}
