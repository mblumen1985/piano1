// Envoltorio de OpenSheetMusicDisplay (script clásico cargado en index.html).

const DERECHA = 0, IZQUIERDA = 1;
const AJUSTE_MIDI = 12; // OSMD cuenta los semitonos una octava por debajo de MIDI

/** Con 9 compases, 5 + 4 en vez de 4 + 4 + 1. */
export function compasesPorRenglon(ancho, total) {
  if (ancho >= 700) return total > 4 && total % 4 === 1 ? 5 : 4;
  return ancho >= 350 ? 2 : 1;
}

export class Partitura {
  #osmd;
  #contenedor;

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

  async cargar(url) {
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error(`No se pudo descargar la partitura (${respuesta.status})`);
    await this.#osmd.load(await respuesta.text());
  }

  /** mano: "izquierda" | "derecha" | "juntas" */
  mostrar({ desde, hasta, mano, zoom }) {
    const partes = this.#osmd.Sheet.Instruments;
    partes[DERECHA].Visible = mano !== "izquierda";
    partes[IZQUIERDA].Visible = mano !== "derecha";
    this.#osmd.setOptions({ drawFromMeasureNumber: desde, drawUpToMeasureNumber: hasta });
    // Renglones regulares según lo que quepa.
    const ancho = this.#contenedor.clientWidth / zoom;
    this.#osmd.EngravingRules.RenderXMeasuresPerLineAkaSystem = compasesPorRenglon(ancho, hasta - desde + 1);
    this.#osmd.zoom = zoom;
    this.#osmd.render();
  }

  /** Notas visibles, con su altura MIDI y el elemento dibujado de cada una. */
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
              salida.push({
                compas,
                tiempo: origen.Timestamp.RealValue * 4,
                midi: nota.halfTone + AJUSTE_MIDI,
                gracia: origen.IsGrace,
                ligada: Boolean(nota.NoteTie && nota.NoteTie.StartNote !== nota),
                adorno: Boolean(origen.OrnamentContainer),
                elemento: dibujo.getSVGGElement(),
              });
            }
      });
    }
    return salida;
  }

  /** Caja de cada compás visible, en píxeles dentro del contenedor. */
  compases({ desde, hasta, mano, zoom }) {
    const escala = 10 * zoom, PENTAGRAMA = 4; // OSMD: 1 unidad = 10 px; el pentagrama mide 4
    const salida = [];
    for (let compas = desde; compas <= hasta; compas++) {
      const partes = this.#osmd.GraphicSheet.MeasureList[compas - 1]
        .filter((_, parte) => mano === "juntas" || parte === (mano === "izquierda" ? IZQUIERDA : DERECHA))
        .map((grafico) => grafico.PositionAndShape);
      const arriba = Math.min(...partes.map((p) => p.AbsolutePosition.y));
      const abajo = Math.max(...partes.map((p) => p.AbsolutePosition.y)) + PENTAGRAMA;
      salida.push({
        compas, x: partes[0].AbsolutePosition.x * escala, y: arriba * escala,
        ancho: partes[0].Size.width * escala, alto: (abajo - arriba) * escala,
      });
    }
    return salida;
  }
}
