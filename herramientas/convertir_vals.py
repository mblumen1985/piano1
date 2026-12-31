"""Convierte el Vals Op. 64 n.º 1 de Humdrum a MusicXML.

Uso: pip install music21 && python3 herramientas/convertir_vals.py
"""
import hashlib, pathlib, re, tempfile, urllib.request
import music21 as m21

COMMIT = "95dfb105c1669c72d10b04088566154f12d3dc1c"
URL = ("https://raw.githubusercontent.com/pl-wnifc/humdrum-chopin-first-editions/"
       f"{COMMIT}/kern/064_1-1-BR-001.krn")
SHA256 = "eb769052bc4484e8e543873f516c206ba9d6d5021ab276fc1b66679dd18c23d4"
SALIDA = pathlib.Path(__file__).resolve().parent.parent / "partituras" / "vals-del-minuto.musicxml"
DERECHOS = ("Fuente: The Fryderyk Chopin Institute (chopinscores.org), primera edición Brandus, París. "
            "CC BY 4.0. Adaptada: conversión a MusicXML, La bemol en el compás 34 y acordes de la "
            "mano izquierda escritos en su pentagrama.")
DINAMICAS = {"p", "pp", "f", "ff", "mf", "mp", "fz", "sf"}


def descargar():
    datos = urllib.request.urlopen(URL, timeout=30).read()
    if hashlib.sha256(datos).hexdigest() != SHA256:
        raise SystemExit("El archivo de origen no es el esperado")
    return datos.decode("utf-8")


def preparar(texto):
    """Une el compás 37, partido por una doble barra, y corrige el compás 34."""
    lineas, compas, corregidas = [], 0, 0
    for linea in texto.splitlines():
        if linea.startswith("=||"):
            continue
        if n := re.match(r"=(\d+)", linea):
            compas = int(n[1])
        # Los editores anotan que el becuadro está casi borrado en el original.
        if compas == 34 and re.match(r"\.\t8anJ", linea):
            linea = linea.replace("8anJ", "8a-J", 1)
            corregidas += 1
        lineas.append(linea)
    assert corregidas == 1
    return "\n".join(lineas) + "\n"


def dinamicas(texto):
    """music21 omite la columna **dynam: devuelve (compás, negras desde su inicio, matiz)."""
    lineas = texto.splitlines()
    compas, pos, salida = 0, m21.common.opFrac(0), []
    pendientes = {}
    for linea in lineas:
        if n := re.match(r"=(\d+)", linea):
            compas, pos, pendientes = int(n[1]), m21.common.opFrac(0), {}
            continue
        if not linea or linea[0] in "!*=":
            continue
        campos = linea.split("\t")
        if campos[-1] in DINAMICAS:
            salida.append((compas, pos, campos[-1]))
        # Avanza hasta el siguiente ataque de cualquiera de las voces.
        for i, campo in enumerate(campos[:-1]):
            if (d := re.search(r"(\d+)(?:%(\d+))?(\.*)", campo)) and "q" not in campo:
                negras = m21.common.opFrac(4 * int(d[2] or 1)) / int(d[1])
                negras = negras * 1.5 if d[3] else negras
                pendientes[i] = pos + negras
        if futuros := [t for t in pendientes.values() if t > pos]:
            pos = min(futuros)
    return salida


def sonidos(obra):
    """Todas las notas (compás, posición, altura), para comprobar que no cambia ninguna."""
    return sorted(
        (c.number, round(float(n.getOffsetInHierarchy(c)), 3), p.midi)
        for parte in obra.parts for c in parte.getElementsByClass("Measure")
        for n in c.recurse().notes for p in n.pitches)


def acordes_a_la_izquierda(derecha, izquierda):
    """La edición escribe acordes de la izquierda en el pentagrama superior.

    Se bajan al suyo para que aparezcan al practicar la izquierda sola.
    """
    movidos = []
    for compas in derecha.getElementsByClass("Measure"):
        voces = list(compas.voices)
        if len(voces) < 2:
            continue
        melodia, acordes = voces
        destino = izquierda.measure(compas.number)
        bajo = list(destino.notesAndRests)
        assert len(bajo) == 1 and all(p.midi <= 68 for n in acordes.notes for p in n.pitches)
        compas.remove(acordes)
        compas.flattenUnnecessaryVoices(force=True, inPlace=True)
        voz_grave = m21.stream.Voice(id="2")
        destino.remove(bajo[0])
        voz_grave.insert(0, bajo[0])
        acordes.id = "1"
        destino.insert(0, acordes)
        destino.insert(0, voz_grave)
        movidos.append(compas.number)
    assert movidos == [29, 30, 31, 102, 103, 104, 118, 119, 120], movidos


def limpiar_escritura(derecha, izquierda):
    for nota in [*derecha.recurse().notes, *izquierda.recurse().notes]:
        nota.stemDirection = "unspecified"
        # En Humdrum, M es el mordente superior; music21 lo exporta como inferior.
        nota.expressions = [
            m21.expressions.InvertedMordent() if isinstance(e, m21.expressions.Mordent) else e
            for e in nota.expressions]
    # Escala final: ocho notas por compás, en grupo de 8 en el lugar de 6.
    for numero in (122, 123, 124):
        notas = list(derecha.measure(numero).notes)
        assert len(notas) == 8
        for nota in notas:
            duracion = m21.duration.Duration("eighth")
            duracion.appendTuplet(m21.duration.Tuplet(8, 6, "eighth"))
            assert abs(duracion.quarterLength - 0.375) < 1e-9
            nota.duration = duracion
    agudas = [derecha.measure(121).notes[-1], *derecha.measure(122).notes]
    derecha.insert(0, m21.spanner.Ottava(agudas, type="8va", transposing=False))


def main():
    texto = preparar(descargar())
    with tempfile.TemporaryDirectory() as d:
        ruta = pathlib.Path(d) / "vals.krn"
        ruta.write_text(texto, encoding="utf-8")
        obra = m21.converter.parse(ruta, format="humdrum", forceSource=True)

    derecha, izquierda = obra.parts
    for parte, nombre in ((derecha, "Mano derecha"), (izquierda, "Mano izquierda")):
        parte.partName = nombre
        compases = list(parte.getElementsByClass("Measure"))
        assert [c.number for c in compases] == list(range(1, len(compases) + 1))
        assert all(abs(c.duration.quarterLength - 3) < 1e-6 for c in compases)

    antes = sonidos(obra)
    acordes_a_la_izquierda(derecha, izquierda)
    limpiar_escritura(derecha, izquierda)
    assert sonidos(obra) == antes

    for compas, pos, matiz in dinamicas(texto):
        derecha.measure(compas).insert(pos, m21.dynamics.Dynamic(matiz))
    for compas, palabra in ((1, "leggiero"), (38, "sostenuto")):
        expresion = m21.expressions.TextExpression(palabra)
        expresion.style.fontStyle = "italic"
        expresion.placement = "below"
        derecha.measure(compas).insert(0, expresion)

    for parte in (derecha, izquierda):
        for numero, compas in ((1, 36), (2, 37)):
            parte.insert(0, m21.spanner.RepeatBracket(parte.measure(compas), number=numero))

    obra.insert(0, m21.layout.StaffGroup([derecha, izquierda], symbol="brace", barTogether=True))
    obra.metadata = m21.metadata.Metadata(title="Vals Op. 64 n.º 1", composer="Fryderyk Chopin")
    obra.metadata.copyright = DERECHOS
    SALIDA.parent.mkdir(exist_ok=True)
    obra.write("musicxml", SALIDA)
    print(SALIDA, len(compases), "compases")


if __name__ == "__main__":
    main()
