// Envoltorio de OpenSheetMusicDisplay (script clásico cargado en index.html).

const DERECHA = 0, IZQUIERDA = 1;
const INICIAL = { alta: "a", media: "m", baja: "b" }; // voces, como vienen en el archivo
const AJUSTE_MIDI = 12; // OSMD cuenta los semitonos una octava por debajo de MIDI

/** largo real, largo según el compás escrito y unidad del pulso, en negras (6/8, 9/8 y 12/8 laten en negras con puntillo). */
function medida(compas) {
  const { Numerator: arriba, Denominator: abajo } = compas.ActiveTimeSignature;
  return {
    largo: compas.Duration.RealValue * 4, nominal: (arriba * 4) / abajo,
    unidad: abajo === 8 && arriba % 3 === 0 && arriba > 3 ? 1.5 : 4 / abajo,
  };
}

/** Con 9 compases, 5 + 4 en vez de 4 + 4 + 1. */
export function compasesPorRenglon(ancho, total) {
  if (ancho >= 700) return total > 4 && total % 4 === 1 ? 5 : 4;
  return ancho >= 350 ? 2 : 1;
}

export class Partitura {
  #osmd;
  #contenedor;
  #voces = null;

  constructor(contenedor) {
    this.#contenedor = contenedor;
    this.#osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay(contenedor, {
      backend: "svg",
      autoResize: false,
      drawingParameters: "compacttight",
      drawTitle: false,
      drawSubtitle: false,
      drawComposer: false,
      drawLyricist: false,
      drawCredits: false,
      drawPartNames: false,
      drawPartAbbreviations: false,
      drawMeasureNumbers: true,
      drawMeasureNumbersOnlyAtSystemStart: true,
      stretchLastSystemLine: true,
      // Fusionar silencios quitaría compases de MeasureList, que usa notas().
      autoGenerateMultipleRestMeasuresFromRestMeasures: false,
    });
  }

  async cargar(musicxml) {
    // En la fuga, el archivo dice a qué voz pertenece cada nota y dónde suena el tema.
    const [, datos] = /<miscellaneous-field name="voces">([^<]*)/.exec(musicxml) ?? [];
    this.#voces = datos ? JSON.parse(datos) : null;
    await this.#osmd.load(musicxml);
  }

  /** mano: "izquierda" | "derecha"; cualquier otra cosa (juntas o una voz) muestra los dos pentagramas. */
  mostrar({ desde, hasta, mano, zoom }) {
    // Funciona igual con dos partes o con una parte de dos pentagramas.
    const pentagramas = this.#osmd.Sheet.Staves;
    pentagramas[DERECHA].Visible = mano !== "izquierda";
    pentagramas[IZQUIERDA].Visible = mano !== "derecha";
    // OSMD numera desde 0 si la pieza empieza en anacrusa; aquí los compases van por posición.
    const numero = (compas) => this.#osmd.Sheet.SourceMeasures[compas - 1].MeasureNumber;
    this.#osmd.setOptions({ drawFromMeasureNumber: numero(desde), drawUpToMeasureNumber: numero(hasta) });
    // Renglones regulares según lo que quepa.
    const ancho = this.#contenedor.clientWidth / zoom;
    this.#osmd.EngravingRules.RenderXMeasuresPerLineAkaSystem = compasesPorRenglon(ancho, hasta - desde + 1);
    this.#osmd.zoom = zoom;
    this.#osmd.render();
  }

  /** Notas de la mano o la voz elegida, con su altura MIDI y el elemento dibujado de cada una. */
  notas({ desde, hasta, mano }) {
    const salida = [];
    for (let compas = desde; compas <= hasta; compas++) {
      this.#osmd.GraphicSheet.MeasureList[compas - 1].forEach((grafico, parte) => {
        if ((mano === "izquierda" && parte !== IZQUIERDA) || (mano === "derecha" && parte !== DERECHA)) return;
        for (const entrada of grafico.staffEntries)
          for (const voz of entrada.graphicalVoiceEntries)
            for (const dibujo of voz.notes) {
              const nota = dibujo.sourceNote;
              if (nota.isRest()) continue;
              const origen = nota.ParentVoiceEntry;
              if (INICIAL[mano] && !this.#vocesDe(compas, origen.Timestamp.RealValue * 4, nota.halfTone + AJUSTE_MIDI).includes(INICIAL[mano])) continue;
              salida.push({
                compas,
                tiempo: origen.Timestamp.RealValue * 4,
                midi: nota.halfTone + AJUSTE_MIDI,
                duracion: nota.Length.RealValue * 4,
                gracia: origen.IsGrace,
                entrada: origen,
                ligada: Boolean(nota.NoteTie && nota.NoteTie.StartNote !== nota),
                adorno: Boolean(origen.OrnamentContainer),
                elemento: dibujo.getSVGGElement(),
              });
            }
      });
    }
    return salida;
  }

  /** Cada compás visible: su caja en píxeles dentro del contenedor y su medida en negras. */
  compases({ desde, hasta, mano, zoom }) {
    const escala = 10 * zoom, PENTAGRAMA = 4; // OSMD: 1 unidad = 10 px; el pentagrama mide 4
    const salida = [];
    for (let compas = desde; compas <= hasta; compas++) {
      const grafico = this.#osmd.GraphicSheet.MeasureList[compas - 1], origen = grafico[0].parentSourceMeasure;
      const partes = grafico
        .filter((_, parte) => (mano === "izquierda" ? parte === IZQUIERDA : mano === "derecha" ? parte === DERECHA : true))
        .map((g) => g.PositionAndShape);
      const arriba = Math.min(...partes.map((p) => p.AbsolutePosition.y));
      const abajo = Math.max(...partes.map((p) => p.AbsolutePosition.y)) + PENTAGRAMA;
      salida.push({
        compas, x: partes[0].AbsolutePosition.x * escala, y: arriba * escala,
        ancho: partes[0].Size.width * escala, alto: (abajo - arriba) * escala,
        ...medida(origen),
      });
    }
    return salida;
  }

  #vocesDe(compas, tiempo, midi) {
    return this.#voces?.notas[compas]?.find(([t, m]) => m === midi && Math.abs(t - tiempo) < 0.03)?.[2] ?? "";
  }

  /** Aclara las voces que no se estudian y, si se pide, colorea las entradas del tema. */
  destacar(vista, { tema = false } = {}) {
    if (!this.#voces) return;
    const todas = this.notas({ ...vista, mano: "juntas" });
    if (INICIAL[vista.mano]) {
      const elegidas = new Set(this.notas(vista).map((n) => n.elemento));
      for (const { elemento } of todas) if (!elegidas.has(elemento)) elemento.classList.add("otra");
    }
    if (!tema) return;
    const delTema = new Set(this.#voces.tema.flatMap((t) => t.notas.map(([c, p, m]) => `${c} ${Math.round(p * 8)} ${m}`)));
    for (const n of todas) if (delTema.has(`${n.compas} ${Math.round(n.tiempo * 8)} ${n.midi}`)) n.elemento.classList.add("tema");
  }
}
