// Pistas a partir de la fuerza y la duración de las notas. No diagnostican: el MIDI no ve la mano.
import { nombreNota } from "./notas.js";

const MISMO_GESTO = 80; // ms: dos teclas de una misma caída
const SUELTA_PRONTO = 500; // ms
const CAIDA_FUERTE = 105; // Medido con el PX-160: "fuerte" 90–100, caídas 107–115
const PAREJO = 15, BASTANTE_PAREJO = 30;

const mediana = (valores) => {
  const v = [...valores].sort((a, b) => a - b), m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

/** Junta en un solo gesto las notas casi simultáneas. nota: { nota, fuerza, inicio, fin } */
export function gestos(notas) {
  const salida = [];
  for (const n of notas) {
    const ultimo = salida.at(-1);
    if (ultimo && n.inicio - ultimo.inicio < MISMO_GESTO) {
      ultimo.fuerza = Math.max(ultimo.fuerza, n.fuerza);
      ultimo.fin = ultimo.fin === null || n.fin === null ? null : Math.max(ultimo.fin, n.fin);
    } else salida.push({ ...n });
  }
  return salida;
}

export function evaluarCaidas(caidas) {
  const largas = caidas.filter((c) => c.fin - c.inicio > SUELTA_PRONTO).length;
  if (largas > caidas.length / 2)
    return "Te quedaste un rato en la tecla. Prueba a rebotar: cae, suena y suelta enseguida.";
  if (mediana(caidas.map((c) => c.fuerza)) >= CAIDA_FUERTE)
    return "Soltaste enseguida. Ahora prueba desde más cerca, a pocos centímetros de la tecla: el peso basta, no hace falta empujar.";
  return "Soltaste enseguida y sin golpear. Así.";
}

export function evaluarParejo(notas) {
  const fuerzas = notas.map((n) => n.fuerza);
  const diferencia = Math.max(...fuerzas) - Math.min(...fuerzas);
  if (diferencia <= PAREJO) return "Sonó muy parejo.";
  if (diferencia <= BASTANTE_PAREJO) return "Sonó bastante parejo.";
  const centro = mediana(fuerzas);
  const distinta = notas.reduce((a, b) => (Math.abs(b.fuerza - centro) > Math.abs(a.fuerza - centro) ? b : a));
  return distinta.fuerza > centro
    ? `${nombreNota(distinta.nota)} sonó más que las demás. Quizá ese dedo empuja: deja que lo lleve el brazo.`
    : `${nombreNota(distinta.nota)} sonó menos que las demás. No lo aprietes: acompáñalo con el brazo.`;
}
