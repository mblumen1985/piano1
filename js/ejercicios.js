// Calentamiento de mano suelta. Textos propios, a partir de ideas generales de Taubman y Chang.
// medir: "caidas" | "parejo" cuenta notas del piano; segundos: usa un temporizador.
// pasos puede depender de la mano: el pulgar de cada una cae en una tecla distinta.

const ambas = ["ambas"];
const izquierdaPrimero = ["izquierda", "derecha"];
const NOMBRE = { ambas: "Los dos brazos", izquierda: "Mano izquierda", derecha: "Mano derecha" };
const OTRA_MANO = "Sentado frente al piano. La otra mano descansa sobre la pierna.";

const EJERCICIOS = [
  {
    titulo: "Deja colgar los brazos", figura: "brazos", manos: ambas, segundos: 40, formas: true, breve: true,
    postura: "Sentado frente al piano, con la tablet en el atril y las manos vacías.",
    pasos: () => [
      "Sube los hombros hacia las orejas y suéltalos de golpe. Dos veces.",
      "Deja los brazos colgando a los lados del asiento, como si estuvieran dormidos.",
      "Mira una mano mientras cuelga: los dedos se curvan solos, un poco. Esa es la forma natural.",
      "Dobla los codos y apoya las manos en las teclas con esa misma forma, sin tocar. Déjalas caer otra vez y repite.",
    ],
    atencion: "Va bien si sientes que los brazos pesan y los dedos no se encogen al llegar a las teclas.",
  },
  {
    titulo: "Caída y rebote", figura: "caida", manos: izquierdaPrimero, medir: "caidas", cantidad: 5, breve: true, postura: OTRA_MANO,
    pasos: () => [
      "Sube el antebrazo unos centímetros sobre las teclas, con la mano colgando.",
      "Déjalo caer: el dedo del medio hunde una tecla blanca, la que quieras.",
      "En cuanto suene, deja que el brazo suba y suelta la tecla. Descansa y repite: cinco veces.",
    ],
    atencion: "Va bien si parece que se te cae el brazo, no que golpeas. La muñeca baja un poco al llegar.",
  },
  {
    titulo: "Pulgar suelto", figura: "pulgar", manos: izquierdaPrimero, segundos: 30, postura: OTRA_MANO,
    pasos: () => [
      "Hunde una tecla blanca con el dedo del medio y mantenla abajo.",
      "Afloja todo lo que puedas sin que la tecla suba.",
      "Mueve el pulgar en el aire, despacio, de lado a lado.",
    ],
    atencion: "Va bien si el pulgar se mueve libre. Si se pega a la mano, suelta la tecla, descansa y prueba otra vez.",
  },
  {
    titulo: "Gira el antebrazo", figura: "giro", manos: izquierdaPrimero, segundos: 30, postura: OTRA_MANO,
    pasos: (mano) => [
      mano === "izquierda" ? "Pon el meñique en un Do y el pulgar en el Sol de su derecha." : "Pon el pulgar en un Do y el meñique en el Sol de su derecha.",
      "Gira el antebrazo como si abrieras una perilla: suena una nota.",
      "Gira hacia el otro lado: suena la otra. Sigue alternando, muy lento.",
    ],
    atencion: "Va bien si gira todo el antebrazo y los dedos casi no trabajan. Si la mano se estira, usa teclas más juntas.",
  },
  {
    titulo: "Cinco dedos cerca de las teclas", figura: "dedos", manos: izquierdaPrimero, medir: "parejo", cantidad: 9, postura: OTRA_MANO,
    pasos: (mano) => [
      mano === "izquierda" ? "Apoya los cinco dedos en Do, Re, Mi, Fa y Sol: el meñique en Do y el pulgar en Sol." : "Apoya los cinco dedos en Do, Re, Mi, Fa y Sol: el pulgar en Do y el meñique en Sol.",
      "Toca una nota por dedo: Do, Re, Mi, Fa, Sol, y vuelve: Fa, Mi, Re, Do.",
      "Muy lento y suave. Los dedos que no tocan se quedan apoyados sobre sus teclas.",
    ],
    atencion: "Va bien si ningún dedo se levanta y todas las notas suenan parecido.",
  },
];

export const PASOS = EJERCICIOS.flatMap(({ manos, pasos, ...e }) =>
  manos.map((lado) => ({ ...e, lado, mano: NOMBRE[lado], pasos: pasos(lado) })));

/** Calentamiento de los días siguientes: colgar los brazos y caída con cada mano. */
export const PASOS_BREVES = PASOS.filter((p) => p.breve);
