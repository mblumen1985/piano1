// Fragmentos sugeridos del Vals, en compases escritos (sin contar repeticiones).
export const ULTIMO_COMPAS = 125;

export const FRAGMENTOS = [
  { desde: 1, hasta: 4, nombre: "La figura que gira" },
  { desde: 5, hasta: 12, nombre: "Tema" },
  { desde: 13, hasta: 20, nombre: "Tema, segunda vez" },
  { desde: 21, hasta: 28, nombre: "Segunda idea" },
  { desde: 29, hasta: 37, nombre: "Segunda idea, cierre" },
  { desde: 38, hasta: 45, nombre: "Parte cantada" },
  { desde: 46, hasta: 53, nombre: "Parte cantada, respuesta" },
  { desde: 54, hasta: 61, nombre: "Parte cantada, con adornos" },
  { desde: 62, hasta: 69, nombre: "Parte cantada, final" },
  { desde: 70, hasta: 77, nombre: "Trino y regreso" },
  { desde: 78, hasta: 85, nombre: "Vuelve el tema" },
  { desde: 86, hasta: 93, nombre: "Vuelve el tema, segunda vez" },
  { desde: 94, hasta: 101, nombre: "Vuelve la segunda idea" },
  { desde: 102, hasta: 109, nombre: "Vuelve la segunda idea, cierre" },
  { desde: 110, hasta: 117, nombre: "Última vuelta" },
  { desde: 118, hasta: 125, nombre: "Final y escala" },
];

/** Ordena los extremos y los limita a los compases que existen. */
export function normalizar(desde, hasta) {
  const limitar = (n, defecto) =>
    Number.isFinite(n) ? Math.min(ULTIMO_COMPAS, Math.max(1, Math.round(n))) : defecto;
  const a = limitar(desde, 1), b = limitar(hasta, a);
  return { desde: Math.min(a, b), hasta: Math.max(a, b) };
}

export const indiceDe = ({ desde, hasta }) =>
  FRAGMENTOS.findIndex((f) => f.desde === desde && f.hasta === hasta);
