// Los tres caminos de técnica y sus niveles. Ejercicios y textos propios; los motivos de Chopin son de dominio público.
// tempo: [inicial, meta] en negras por minuto. Notación: ver musicxml.js.

const BAJA = '"baja el brazo" r:4';
/** Repite un patrón de acordes del vals: bajo + acorde + acorde. */
const vals = (...compases) => compases.map(([bajo, acorde]) => `${bajo} ${acorde} ${acorde.replace(/\(\d+\)/, "")}`).join(" | ");

const ABRIR = "Abre la mano solo en el momento de tocar. En cuanto suene, suelta y deja que se cierre sola.";
const DEDOS = "Los dedos 2, 3 y 4 no hacen nada: ni agarrados ni levantados.";
const PAUSA = "En los compases vacíos baja el brazo de verdad, hasta la pierna.";

export const CAMINOS = [
  {
    id: "soltar", nombre: "Soltar", descripcion: "Octavas y acordes sin quedarte agarrado.", figura: "octava", medirSuelta: true,
    niveles: [
      {
        id: "sextas", titulo: "Sextas que se sueltan", porCompas: 4, tempo: [60, 72],
        idea: "La sexta cabe en la mano sin estirarla. Aquí aprendes a soltar.",
        pasos: [ABRIR, DEDOS, PAUSA],
        atencion: "Va bien si en cada silencio la mano ya está blanda.",
        izquierda: `C3+A3(51) r D3+B3 r | E3+C4 r D3+B3 r | ${BAJA} | E3+C4 r D3+B3 r | C3+A3 r D3+B3 r | C3+A3:2 r:2`,
        derecha: `C4+A4(15) r D4+B4 r | E4+C5 r D4+B4 r | ${BAJA} | E4+C5 r D4+B4 r | C4+A4 r D4+B4 r | C4+A4:2 r:2`,
      },
      {
        id: "abrir", titulo: "De la sexta a la octava", porCompas: 4, tempo: [60, 72],
        idea: "La mano se abre un poco más cada vez y siempre vuelve a cerrarse.",
        pasos: ["Toca la sexta, la séptima y la octava desde la misma nota grave.", "Entre una y otra, cierra la mano: no la dejes abierta esperando.", PAUSA],
        atencion: "Va bien si la octava se siente igual de fácil que la sexta.",
        izquierda: `G2+E3(51) r G2+F3 r | G2+G3 r r:2 | ${BAJA} | A2+F3(51) r A2+G3 r | A2+A3 r r:2 | ${BAJA} | G2+G3:2 r:2`,
        derecha: `G4+E5(15) r G4+F5 r | G4+G5 r r:2 | ${BAJA} | A4+F5(15) r A4+G5 r | A4+A5 r r:2 | ${BAJA} | G4+G5:2 r:2`,
      },
      {
        id: "octavas", titulo: "Octavas con respiro", porCompas: 4, tempo: [60, 76],
        idea: "Una octava, un silencio. El silencio es la parte importante.",
        pasos: [ABRIR, DEDOS, "El brazo te lleva a la siguiente mientras la mano descansa."],
        atencion: "Va bien si la app dice que soltaste a tiempo.",
        izquierda: `G2+G3(51) r A2+A3 r | B2+B3 r A2+A3 r | ${BAJA} | B2+B3 r C3+C4 r | B2+B3 r A2+A3 r | G2+G3:2 r:2`,
        derecha: `G4+G5(15) r A4+A5 r | B4+B5 r A4+A5 r | ${BAJA} | B4+B5 r C5+C6 r | B4+B5 r A4+A5 r | G4+G5:2 r:2`,
      },
      {
        id: "seguidas", titulo: "Cuatro seguidas", porCompas: 4, tempo: [54, 72],
        idea: "Ahora sin silencio en medio: cuatro octavas y descanso.",
        pasos: ["Cada octava es un pequeño rebote del brazo, no un agarre nuevo.", DEDOS, PAUSA],
        atencion: "Va bien si la cuarta octava suena tan suelta como la primera.",
        izquierda: `G2+G3(51) A2+A3 B2+B3 C3+C4 | ${BAJA} | C3+C4 B2+B3 A2+A3 G2+G3 | ${BAJA} | G2+G3 B2+B3 A2+A3 C3+C4 | ${BAJA} | G2+G3:2 r:2`,
        derecha: `G4+G5(15) A4+A5 B4+B5 C5+C6 | ${BAJA} | C5+C6 B4+B5 A4+A5 G4+G5 | ${BAJA} | G4+G5 B4+B5 A4+A5 C5+C6 | ${BAJA} | G4+G5:2 r:2`,
      },
      {
        id: "negras", titulo: "Octavas con teclas negras", porCompas: 4, armadura: -4, tempo: [54, 72],
        idea: "Entrar y salir de las negras sin encoger la mano.",
        pasos: ["Toca las blancas un poco más adentro, cerca de las negras: así el brazo casi no entra ni sale.", "El brazo se mueve; la mano no se estira para llegar.", PAUSA],
        atencion: "Va bien si la muñeca queda a la misma altura en blancas y negras.",
        izquierda: `G2+G3(51) Ab2+Ab3 Bb2+Bb3 Ab2+Ab3 | ${BAJA} | Bb2+Bb3 C3+C4 Db3+Db4 C3+C4 | ${BAJA} | Db3+Db4 Bb2+Bb3 G2+G3 Ab2+Ab3 | ${BAJA} | Ab2+Ab3:2 r:2`,
        derecha: `G4+G5(15) Ab4+Ab5 Bb4+Bb5 Ab4+Ab5 | ${BAJA} | Bb4+Bb5 C5+C6 Db5+Db6 C5+C6 | ${BAJA} | Db5+Db6 Bb4+Bb5 G4+G5 Ab4+Ab5 | ${BAJA} | Ab4+Ab5:2 r:2`,
      },
      {
        id: "dobles", titulo: "Dos rápidas y suelta", porCompas: 4, tempo: [50, 66],
        idea: "Dos octavas en un solo impulso del brazo.",
        pasos: ["Cae en la primera; la segunda sale del rebote.", "Suelta enseguida: el silencio es más largo que las notas.", PAUSA],
        atencion: "Va bien si la segunda suena un poco más ligera que la primera.",
        izquierda: `G2+G3:.5(51) G2+G3:.5 r A2+A3:.5 A2+A3:.5 r | B2+B3:.5 B2+B3:.5 r A2+A3:.5 A2+A3:.5 r | ${BAJA} | B2+B3:.5 B2+B3:.5 r C3+C4:.5 C3+C4:.5 r | B2+B3:.5 A2+A3:.5 r G2+G3 r`,
        derecha: `G4+G5:.5(15) G4+G5:.5 r A4+A5:.5 A4+A5:.5 r | B4+B5:.5 B4+B5:.5 r A4+A5:.5 A4+A5:.5 r | ${BAJA} | B4+B5:.5 B4+B5:.5 r C5+C6:.5 C5+C6:.5 r | B4+B5:.5 A4+A5:.5 r G4+G5 r`,
      },
      {
        id: "heroica", titulo: "La Heroica, muy lento", porCompas: 4, armadura: 4, tempo: [50, 72],
        idea: "El motivo de octavas de la Polonesa Heroica: Mi, Re♯, Do♯, Si.",
        pasos: ["Cuatro octavas que bajan y descanso. Aquí no se corre.", "Deja que el brazo se deslice hacia la izquierda; la mano solo cae.", PAUSA],
        atencion: "Va bien si terminas las cuatro con la mano tan blanda como al empezar. Si no, vuelve a un nivel anterior.",
        izquierda: `E2+E3(51) D#2+D#3 C#2+C#3 B1+B2 | ${BAJA} | E2+E3 D#2+D#3 C#2+C#3 B1+B2 | ${BAJA} | E2+E3 D#2+D#3 C#2+C#3 B1+B2 | E2+E3:2 r:2`,
        derecha: `E5+E6(15) D#5+D#6 C#5+C#6 B4+B5 | ${BAJA} | E5+E6 D#5+D#6 C#5+C#6 B4+B5 | ${BAJA} | E5+E6 D#5+D#6 C#5+C#6 B4+B5 | E5+E6:2 r:2`,
      },
      {
        id: "heroica-corcheas", titulo: "La Heroica en grupos", porCompas: 4, armadura: 4, tempo: [44, 66],
        idea: "El mismo motivo en un solo impulso, con descanso después de cada grupo.",
        pasos: ["Piensa en un gesto por grupo, no en cuatro golpes.", "Aprovecha cada silencio para cerrar la mano.", PAUSA],
        atencion: "Va bien si podrías seguir un rato más sin cansarte.",
        izquierda: `E2+E3:.5(51) D#2+D#3:.5 C#2+C#3:.5 B1+B2:.5 r:2 | E2+E3:.5 D#2+D#3:.5 C#2+C#3:.5 B1+B2:.5 r:2 | ${BAJA} | E2+E3:.5 D#2+D#3:.5 C#2+C#3:.5 B1+B2:.5 r:2 | E2+E3:.5 D#2+D#3:.5 C#2+C#3:.5 B1+B2:.5 E2+E3 r`,
        derecha: `E5+E6:.5(15) D#5+D#6:.5 C#5+C#6:.5 B4+B5:.5 r:2 | E5+E6:.5 D#5+D#6:.5 C#5+C#6:.5 B4+B5:.5 r:2 | ${BAJA} | E5+E6:.5 D#5+D#6:.5 C#5+C#6:.5 B4+B5:.5 r:2 | E5+E6:.5 D#5+D#6:.5 C#5+C#6:.5 B4+B5:.5 E5+E6 r`,
      },
    ],
  },
  {
    id: "correr", nombre: "Correr", descripcion: "Escalas y arpegios parejos, llevados por el brazo.", figura: "paso",
    niveles: [
      {
        id: "cinco", titulo: "Cinco dedos parejos", porCompas: 4, tempo: [60, 72],
        idea: "Primero en negras y luego en corcheas, con la misma soltura.",
        pasos: ["Un dedo por nota, sin levantarlo antes de tocar.", "El brazo acompaña hacia el lado al que vas.", "Al pasar a corcheas, toca más ligero, no más fuerte."],
        atencion: "Va bien si las corcheas se sienten igual que las negras.",
        izquierda: "C3(5) D3(4) E3(3) F3(2) | G3(1) F3(2) E3(3) D3(4) | C3:.5 D3:.5 E3:.5 F3:.5 G3:.5 F3:.5 E3:.5 D3:.5 | C3:.5 D3:.5 E3:.5 F3:.5 G3:.5 F3:.5 E3:.5 D3:.5 | C3:2 r:2",
        derecha: "C4(1) D4(2) E4(3) F4(4) | G4(5) F4(4) E4(3) D4(2) | C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 F4:.5 E4:.5 D4:.5 | C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 F4:.5 E4:.5 D4:.5 | C4:2 r:2",
      },
      {
        id: "pulgar", titulo: "El paso del pulgar", porCompas: 4, tempo: [54, 72],
        idea: "El pulgar no se mete a la fuerza: el brazo mueve toda la mano.",
        pasos: ["Fíjate en los dedos escritos: el 1 y el 3 se cruzan.", "Mueve el brazo hacia el lado; no estires el pulgar por debajo.", "Sin acento en el pulgar."],
        atencion: "Va bien si la nota del pulgar no suena más que las otras.",
        izquierda: "F3(2) G3(1) A3(3) G3(1) | F3(2) G3(1) A3(3) G3(1) | F3:.5(2) G3:.5(1) A3:.5(3) G3:.5(1) F3:.5(2) G3:.5(1) A3:.5(3) G3:.5(1) | F3:2(2) r:2",
        derecha: "E4(3) F4(1) E4(3) D4(2) | E4(3) F4(1) E4(3) D4(2) | E4:.5(3) F4:.5(1) E4:.5(3) D4:.5(2) E4:.5(3) F4:.5(1) E4:.5(3) D4:.5(2) | E4:2(3) r:2",
      },
      {
        id: "escala-do", titulo: "Escala de Do", porCompas: 4, tempo: [54, 72],
        idea: "La escala completa, con el pulgar que ya practicaste.",
        pasos: ["Primero en negras, subiendo y bajando.", "Después en corcheas, sin apretar.", "El codo viaja con la mano, como si te llevaran del brazo."],
        atencion: "Va bien si no se oye dónde pasa el pulgar.",
        izquierda: "C3(5) D3(4) E3(3) F3(2) | G3(1) A3(3) B3(2) C4(1) | B3(2) A3(3) G3(1) F3(2) | E3(3) D3(4) C3:2(5) | C3:.5 D3:.5 E3:.5 F3:.5 G3:.5 A3:.5 B3:.5 C4:.5 | B3:.5 A3:.5 G3:.5 F3:.5 E3:.5 D3:.5 C3",
        derecha: "C4(1) D4(2) E4(3) F4(1) | G4(2) A4(3) B4(4) C5(5) | B4(4) A4(3) G4(2) F4(1) | E4(3) D4(2) C4:2(1) | C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 A4:.5 B4:.5 C5:.5 | B4:.5 A4:.5 G4:.5 F4:.5 E4:.5 D4:.5 C4",
      },
      {
        id: "escala-reb", titulo: "Escala de Re bemol, la del Vals", porCompas: 4, armadura: -5, tempo: [54, 72],
        idea: "La tonalidad del Vals. Los dedos largos caen en las negras y la mano queda más natural.",
        pasos: ["Coloca los dedos sobre las negras y deja que se apoyen planos.", "Los pulgares van en Fa y en Do.", "Primero en negras; después en corcheas."],
        atencion: "Va bien si te resulta más cómoda que la de Do.",
        izquierda: "Db3(3) Eb3(2) F3(1) Gb3(4) | Ab3(3) Bb3(2) C4(1) Db4(3) | C4(1) Bb3(2) Ab3(3) Gb3(4) | F3(1) Eb3(2) Db3:2(3) | Db3:.5 Eb3:.5 F3:.5 Gb3:.5 Ab3:.5 Bb3:.5 C4:.5 Db4:.5 | C4:.5 Bb3:.5 Ab3:.5 Gb3:.5 F3:.5 Eb3:.5 Db3",
        derecha: "Db4(2) Eb4(3) F4(1) Gb4(2) | Ab4(3) Bb4(4) C5(1) Db5(2) | C5(1) Bb4(4) Ab4(3) Gb4(2) | F4(1) Eb4(3) Db4:2(2) | Db4:.5 Eb4:.5 F4:.5 Gb4:.5 Ab4:.5 Bb4:.5 C5:.5 Db5:.5 | C5:.5 Bb4:.5 Ab4:.5 Gb4:.5 F4:.5 Eb4:.5 Db4",
      },
      {
        id: "figura-vals", titulo: "La figura que gira", porCompas: 3, armadura: -5, tempo: [50, 80],
        idea: "El comienzo del Vals del Minuto. La izquierda también lo prueba, una octava más abajo.",
        pasos: ["Usa los dedos que te queden cómodos y no los cambies.", "La mano gira alrededor del La bemol, sin saltar.", "Ligero: apenas hundes las teclas."],
        atencion: "Va bien si parece un solo movimiento y no seis notas.",
        izquierda: "G3:.5 Ab3:.5 C4:.5 Bb3:.5 G3:.5 Ab3:.5 | C4:.5 Bb3:.5 G3:.5 Ab3:.5 C4:.5 Bb3:.5 | G3:.5 Ab3:.5 C4:.5 Bb3:.5 G3:.5 Ab3:.5 | C4:.5 Bb3:.5 G3:.5 Ab3:.5 C4:.5 Bb3:.5 | Ab3:2 r",
        derecha: "G4:.5 Ab4:.5 C5:.5 Bb4:.5 G4:.5 Ab4:.5 | C5:.5 Bb4:.5 G4:.5 Ab4:.5 C5:.5 Bb4:.5 | G4:.5 Ab4:.5 C5:.5 Bb4:.5 G4:.5 Ab4:.5 | C5:.5 Bb4:.5 G4:.5 Ab4:.5 C5:.5 Bb4:.5 | Ab4:2 r",
      },
      {
        id: "arpegios", titulo: "Arpegios en una octava", porCompas: 4, tempo: [50, 66],
        idea: "Cuatro acordes abiertos: Do, Fa, Sol y Do.",
        pasos: ["No abras la mano para abarcarlo todo: el brazo te lleva de nota en nota.", "Deja que los dedos ya usados se cierren.", "Suelta en la última nota de cada compás."],
        atencion: "Va bien si la mano nunca queda estirada.",
        izquierda: "C3:.5(5) E3:.5(4) G3:.5(2) C4:.5(1) G3:.5 E3:.5 C3 | F2:.5(5) A2:.5(4) C3:.5(2) F3:.5(1) C3:.5 A2:.5 F2 | G2:.5(5) B2:.5(4) D3:.5(2) G3:.5(1) D3:.5 B2:.5 G2 | C3:.5 E3:.5 G3:.5 C4:.5 G3:.5 E3:.5 C3",
        derecha: "C4:.5(1) E4:.5(2) G4:.5(3) C5:.5(5) G4:.5 E4:.5 C4 | F4:.5(1) A4:.5(2) C5:.5(3) F5:.5(5) C5:.5 A4:.5 F4 | G4:.5(1) B4:.5(2) D5:.5(3) G5:.5(5) D5:.5 B4:.5 G4 | C4:.5 E4:.5 G4:.5 C5:.5 G4:.5 E4:.5 C4",
      },
      {
        id: "arpegio-dos", titulo: "Arpegio en dos octavas", porCompas: 4, tempo: [46, 63],
        idea: "El paso del pulgar otra vez, ahora con más distancia.",
        pasos: ["Fíjate en dónde cae el pulgar: ahí el brazo ya tiene que estar llegando.", "No fuerces el pulgar por debajo: desplaza la mano entera.", "Muy lento. Si se estira, para."],
        atencion: "Va bien si el cambio de posición no se oye.",
        izquierda: "C2:.5(5) E2:.5(4) G2:.5(2) C3:.5(1) E3:.5(4) G3:.5(2) C4:.5(1) G3:.5(2) | E3:.5(4) C3:.5(1) G2:.5(2) E2:.5(4) C2:2(5) | C2:.5 E2:.5 G2:.5 C3:.5 E3:.5 G3:.5 C4:.5 G3:.5 | E3:.5 C3:.5 G2:.5 E2:.5 C2:2",
        derecha: "C4:.5(1) E4:.5(2) G4:.5(3) C5:.5(1) E5:.5(2) G5:.5(3) C6:.5(5) G5:.5(3) | E5:.5(2) C5:.5(1) G4:.5(3) E4:.5(2) C4:2(1) | C4:.5 E4:.5 G4:.5 C5:.5 E5:.5 G5:.5 C6:.5 G5:.5 | E5:.5 C5:.5 G4:.5 E4:.5 C4:2",
      },
    ],
  },
  {
    id: "saltar", nombre: "Saltar", descripcion: "Bajo y acorde de vals, llegando antes y sin tirarte.", figura: "salto",
    niveles: [
      {
        id: "llegar", titulo: "Llega antes", porCompas: 3, tempo: [60, 80],
        idea: "Hay un tiempo vacío entre el bajo y el acorde: es para viajar.",
        pasos: ["Toca la nota suelta y mueve el brazo enseguida.", "Llega al acorde antes de tiempo y espera apoyado, sin hundir.", "Toca cuando corresponda, ya relajado."],
        atencion: "Va bien si te sobra tiempo encima del acorde.",
        izquierda: "C3(5) r G3+C4+E4(521) | G2(5) r G3+B3+F4(531) | C3 r G3+C4+E4 | G2 r G3+B3+F4 | C3:3",
        derecha: "C6(5) r E4+G4+C5(125) | B5(5) r D4+G4+B4(135) | C6 r E4+G4+C5 | B5 r D4+G4+B4 | C6:3",
      },
      {
        id: "vals-do", titulo: "Bajo, acorde, acorde", porCompas: 3, tempo: [72, 100],
        idea: "El acompañamiento de vals, todavía con saltos cortos.",
        pasos: ["El primer tiempo cae; los otros dos son livianos.", "Entre los dos acordes no aprietes: la tecla sube y vuelve a bajar.", "El brazo dibuja un arco pequeño."],
        atencion: "Va bien si los acordes suenan más suaves que la nota sola.",
        izquierda: `${vals(["C3(5)", "G3+C4+E4(521)"], ["G2(5)", "G3+B3+F4(531)"], ["C3", "G3+C4+E4"], ["G2", "G3+B3+F4"])} | C3:3`,
        derecha: `${vals(["C6(5)", "E4+G4+C5(125)"], ["B5(5)", "D4+G4+B4(135)"], ["C6", "E4+G4+C5"], ["B5", "D4+G4+B4"])} | C6:3`,
      },
      {
        id: "vals-lejos", titulo: "Más lejos", porCompas: 3, tempo: [66, 92],
        idea: "El mismo vals con un salto mayor.",
        pasos: ["Mira la tecla a la que vas, no la que dejas.", "Suelta la nota sola en cuanto suene: el pedal la sostendrá más adelante.", "Viaja cerca de las teclas."],
        atencion: "Va bien si no caes de golpe sobre la nota lejana.",
        izquierda: `${vals(["C2(5)", "G3+C4+E4(521)"], ["D2(5)", "G3+B3+F4(531)"], ["C2", "G3+C4+E4"], ["G1", "G3+B3+F4"])} | C2:3`,
        derecha: `${vals(["E6(5)", "E4+G4+C5(125)"], ["D6(5)", "D4+G4+B4(135)"], ["E6", "E4+G4+C5"], ["F6", "D4+G4+B4"])} | E6:3`,
      },
      {
        id: "vals-minuto", titulo: "El bajo del Vals del Minuto", porCompas: 3, armadura: -5, tempo: [72, 108],
        idea: "La izquierda de los compases 5 a 10. La derecha hace el mismo gesto en espejo.",
        pasos: ["Ya conoces estas notas: ocúpate solo del movimiento.", "El primer tiempo cae y los otros dos flotan.", "Suelta el acorde enseguida."],
        atencion: "Va bien si te dan ganas de bailar, no de contar.",
        izquierda: `${vals(["Db3(5)", "Ab3+Db4+F4(521)"], ["F3", "Ab3+Db4+F4"], ["Db3", "Ab3+Db4+F4"], ["F3", "Ab3+Db4+F4"], ["Ab2(5)", "Ab3+C4+Gb4(531)"], ["Eb3", "Ab3+C4+Gb4"])} | Db3:3`,
        derecha: `${vals(["Db6(5)", "Ab4+Db5+F5(135)"], ["F6", "Ab4+Db5+F5"], ["Db6", "Ab4+Db5+F5"], ["F6", "Ab4+Db5+F5"], ["Eb6(5)", "Ab4+C5+Gb5(125)"], ["C6", "Ab4+C5+Gb5"])} | Db6:3`,
      },
      {
        id: "vals-grave", titulo: "El mismo, con saltos grandes", porCompas: 3, armadura: -5, tempo: [60, 92],
        idea: "La nota sola se aleja una octava más.",
        pasos: ["Haz primero el viaje sin tocar, dos o tres veces.", "Llega, apoya y toca.", "Si fallas la nota, no aprietes: ve más lento."],
        atencion: "Va bien si el hombro sigue abajo cuando la mano se aleja.",
        izquierda: `${vals(["Db2(5)", "Ab3+Db4+F4(521)"], ["F2", "Ab3+Db4+F4"], ["Ab1(5)", "Ab3+C4+Gb4(531)"], ["Eb2", "Ab3+C4+Gb4"])} | Db2:3`,
        derecha: `${vals(["Ab6(5)", "Ab4+Db5+F5(135)"], ["F6", "Ab4+Db5+F5"], ["Gb6(5)", "Ab4+C5+Gb5(125)"], ["Eb6", "Ab4+C5+Gb5"])} | Db6:3`,
      },
      {
        id: "bajo-octava", titulo: "Octava y acorde", porCompas: 3, armadura: -5, tempo: [54, 84],
        idea: "Junta los caminos: octava suelta, salto y acorde.",
        pasos: ["Suelta la octava antes de viajar: la mano cruza cerrada.", "Se abre al llegar, no por el camino.", "Pocas veces y muy suelto."],
        atencion: "Va bien si la mano llega blanda al acorde.",
        izquierda: `${vals(["Db2+Db3(51)", "Ab3+Db4+F4(521)"], ["F2+F3", "Ab3+Db4+F4"], ["Ab1+Ab2(51)", "Ab3+C4+Gb4(531)"], ["Eb2+Eb3", "Ab3+C4+Gb4"])} | Db2+Db3:3`,
        derecha: `${vals(["Db6+Db7(15)", "Ab4+Db5+F5(135)"], ["F5+F6", "Ab4+Db5+F5"], ["Gb5+Gb6(15)", "Ab4+C5+Gb5(125)"], ["Eb5+Eb6", "Ab4+C5+Gb5"])} | Db6+Db7:3`,
      },
    ],
  },
];

export const camino = (id) => CAMINOS.find((c) => c.id === id);
