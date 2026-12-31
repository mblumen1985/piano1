// Envoltorio de OpenSheetMusicDisplay (script clásico cargado en index.html).

const DERECHA = 0, IZQUIERDA = 1;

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
}
