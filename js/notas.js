// Nombres de notas y geometría del teclado de 88 teclas.
const NOMBRES = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
const NEGRAS = new Set([1, 3, 6, 8, 10]);

export const PRIMERA_TECLA = 21; // La0
export const ULTIMA_TECLA = 108; // Do8

export const esNegra = (nota) => NEGRAS.has(nota % 12);

/** 60 → "Do4" (Do central). */
export const nombreNota = (nota) => NOMBRES[nota % 12] + (Math.floor(nota / 12) - 1);
