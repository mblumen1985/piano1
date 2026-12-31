// Calentamiento de mano suelta. Textos propios, a partir de ideas generales de Taubman y Chang.
// medir: "caidas" | "parejo" cuenta notas del piano; segundos: usa un temporizador.

const ambas = [{ mano: "Ambos brazos" }];
const izquierdaPrimero = [{ mano: "Mano izquierda" }, { mano: "Mano derecha" }];

const EJERCICIOS = [
  {
    titulo: "Deja colgar los brazos", manos: ambas, segundos: 40,
    pasos: [
      "Siéntate o quédate de pie y deja caer los brazos a los lados, sin sostenerlos.",
      "Baja los hombros y respira. Mira la forma de tu mano: ni garra ni plana.",
      "Lleva esa misma forma al teclado, sin cambiarla, y vuelve a dejar caer los brazos.",
    ],
    atencion: "Si los dedos se encogen al acercarse a las teclas, baja el brazo y empieza otra vez.",
  },
  {
    titulo: "Caída y rebote", manos: izquierdaPrimero, medir: "caidas", cantidad: 5,
    pasos: [
      "Levanta un poco el antebrazo y déjalo caer sobre una tecla con el dedo 3.",
      "En cuanto suene, suelta: el brazo rebota y vuelve a quedar suelto.",
      "Haz cinco caídas, con una pausa entre ellas.",
    ],
    atencion: "Es peso, no golpe. La muñeca cede al llegar, como un amortiguador.",
  },
  {
    titulo: "Pulgar suelto", manos: izquierdaPrimero, segundos: 30,
    pasos: [
      "Mantén una tecla abajo con el dedo 3, con la mínima fuerza que haga falta.",
      "Mientras tanto, mueve el pulgar en el aire, despacio, como si no pesara.",
      "Mueve también la muñeca, un poco arriba y abajo.",
    ],
    atencion: "Si el pulgar se pega a la mano o no se mueve libre, suelta la tecla y descansa.",
  },
  {
    titulo: "Gira el antebrazo", manos: izquierdaPrimero, segundos: 30,
    pasos: [
      "Apoya el pulgar en una tecla y el dedo 5 cuatro teclas blancas más allá.",
      "Alterna las dos notas girando el antebrazo, como al abrir una perilla.",
      "Muy lento y suave. Los dedos casi no se mueven solos.",
    ],
    atencion: "Si notas que la mano se estira, acerca las dos teclas.",
  },
  {
    titulo: "Cinco dedos cerca de las teclas", manos: izquierdaPrimero, medir: "parejo", cantidad: 9,
    pasos: [
      "Toca Do, Re, Mi, Fa, Sol y vuelve hasta Do, una nota por dedo.",
      "Muy lento y suave, sin levantar los dedos antes de tocar.",
      "El brazo acompaña a cada dedo; ninguno trabaja solo.",
    ],
    atencion: "Los dedos que no tocan descansan sobre las teclas, no en el aire.",
  },
];

export const PASOS = EJERCICIOS.flatMap(({ manos, ...e }) => manos.map((m) => ({ ...e, ...m })));
