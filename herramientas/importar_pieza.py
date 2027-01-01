"""Prepara una partitura MusicXML de piano para la app.

Quita la maquetación de la página, numera los compases desde 1, recorta un tramo si hace
falta, aplica correcciones de notas y deja escrita la procedencia.

Uso: python3 herramientas/importar_pieza.py entrada.mxl id "Procedencia" [--compases 39-69] [--corregir]
"""
import argparse, copy, json, pathlib, re, sys, zipfile
import xml.etree.ElementTree as ET

CORRECCIONES = pathlib.Path(__file__).with_name("correcciones.json")
SALIDA = pathlib.Path(__file__).resolve().parent.parent / "partituras"
# Erratas y palabras partidas de las transcripciones; None las quita.
ERRATAS = {"semrpe string.": "sempre string.", "Poco allegro, con affento": "Poco allegro, con affetto",
           "And": "Andantino con moto", "no": None, "con moto": None, "o": None, "tempo": "1.er tempo"}
SEMITONOS = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
# Posiciones en la página y datos de reproducción: la app dibuja y suena por su cuenta.
ATRIBUTOS = {"default-x", "default-y", "relative-x", "relative-y", "width", "bezier-x", "bezier-y", "bezier-x2", "bezier-y2",
             "dynamics", "end-dynamics", "attack", "release", "font-family", "font-size"}


def leer(ruta):
    if zipfile.is_zipfile(ruta):
        with zipfile.ZipFile(ruta) as z:
            dentro = ET.fromstring(z.read("META-INF/container.xml")).find(".//{*}rootfile").get("full-path")
            return ET.fromstring(z.read(dentro))
    return ET.parse(ruta).getroot()


def altura(nota):
    p = nota.find("pitch")
    return 12 * (int(p.findtext("octave")) + 1) + SEMITONOS[p.findtext("step")] + int(float(p.findtext("alter") or 0))


def recortar(parte, desde, hasta):
    """Deja los compases [desde, hasta] (por posición) con los atributos vigentes al principio."""
    compases, vigentes = parte.findall("measure"), {}
    for c in compases[:desde - 1]:
        for a in c.findall("attributes"):
            for e in a:
                vigentes[(e.tag, e.get("number"))] = e
    for i, c in enumerate(compases, 1):
        if not desde <= i <= hasta:
            parte.remove(c)
    primero = compases[desde - 1]
    propios = primero.find("attributes")
    if propios is None:
        propios = ET.Element("attributes")
        primero.insert(0, propios)
    for e in propios:
        vigentes[(e.tag, e.get("number"))] = e
    for e in list(propios):
        propios.remove(e)
    orden = ["divisions", "key", "time", "staves", "part-symbol", "instruments", "clef", "staff-details", "transpose"]
    for (_, numero), e in sorted(vigentes.items(), key=lambda x: (orden.index(x[0][0]), x[0][1] or "")):
        propios.append(copy.deepcopy(e))


def situadas(compas, divisiones):
    """Notas del compás con su posición en negras."""
    pos = previa = 0
    for e in compas:
        dura = int(e.findtext("duration") or 0)
        if e.tag == "attributes" and e.find("divisions") is not None:
            divisiones = int(e.findtext("divisions"))
        elif e.tag == "backup":
            pos -= dura
        elif e.tag == "forward":
            pos += dura
        elif e.tag == "note":
            if e.find("chord") is None and e.find("grace") is None:
                previa, pos = pos, pos + dura
            if e.find("pitch") is not None and e.find("grace") is None:
                yield previa / divisiones, e


def corregir(parte, cambios):
    """Cambia una nota, {compas, tiempo, antes, despues}, o añade otra a su acorde, {compas, tiempo, junto, anadir}.

    Las alturas de búsqueda son números MIDI; las nuevas, [paso, alteración, octava]. Cada cambio debe encontrar una sola nota;
    si la misma altura está en dos voces, "cual" dice en cuál (1 o 2).
    """
    compases, divisiones = parte.findall("measure"), 1
    vigentes = []
    for c in compases:
        vigentes.append(divisiones)
        for d in c.iter("divisions"):
            divisiones = int(d.text)
    for cambio in cambios:
        compas, buscada = compases[cambio["compas"] - 1], cambio.get("antes", cambio.get("junto"))
        halladas = [n for t, n in situadas(compas, vigentes[cambio["compas"] - 1])
                    if abs(t - cambio["tiempo"]) < 0.02 and altura(n) == buscada]
        if "cual" in cambio:
            halladas = halladas[cambio["cual"] - 1:cambio["cual"]]
        if len(halladas) != 1:
            sys.exit(f"Corrección ambigua: {cambio}: {len(halladas)} notas")
        nota = halladas[0]
        if "anadir" in cambio:
            original, nota = nota, copy.deepcopy(nota)
            compas.insert(list(compas).index(original) + 1, nota)
            for etiqueta in ("tie", "notations", "beam", "chord"):
                for e in nota.findall(etiqueta):
                    nota.remove(e)
            nota.insert(0, ET.Element("chord"))
        p = nota.find("pitch")
        for e in list(p):
            p.remove(e)
        for etiqueta, valor in zip(("step", "alter", "octave"), cambio.get("despues", cambio.get("anadir"))):
            ET.SubElement(p, etiqueta).text = str(valor)
        for e in nota.findall("accidental"):
            nota.remove(e)


def limpiar(compas, direccion):
    """Quita sonidos, marcas de metrónomo de cada editor y símbolos sueltos que solo entiende su programa."""
    for e in direccion.findall("sound"):
        direccion.remove(e)
    for tipo in direccion.findall("direction-type"):
        for e in list(tipo):
            texto = (e.text or "").strip()
            if e.tag == "metronome" or (e.tag == "words" and (not re.search(r"[A-Za-z]", texto) or "\ue000" <= texto[0] <= "\uf8ff")):
                tipo.remove(e)
            elif e.tag == "words":
                e.text = ERRATAS.get(texto, texto)
                if e.text is None:
                    tipo.remove(e)
        if not len(tipo):
            direccion.remove(tipo)
    if direccion.find("direction-type") is None:
        compas.remove(direccion)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("entrada"), a.add_argument("id"), a.add_argument("procedencia")
    a.add_argument("--compases"), a.add_argument("--corregir", action="store_true")
    a = a.parse_args()
    raiz = leer(a.entrada)
    for etiqueta in ("credit", "defaults", "identification", "movement-title", "movement-number", "work"):
        for e in raiz.findall(etiqueta):
            raiz.remove(e)
    identificacion = ET.Element("identification")
    ET.SubElement(identificacion, "rights").text = a.procedencia
    raiz.insert(0, identificacion)

    partes = raiz.findall("part")
    pentagramas = sum(max([int(e.text) for e in p.iter("staves")] or [1]) for p in partes)
    if pentagramas != 2:
        sys.exit(f"Se esperaban dos pentagramas y hay {pentagramas}")
    for parte in partes:
        if a.compases:
            recortar(parte, *map(int, a.compases.split("-")))
        for i, c in enumerate(parte.findall("measure"), 1):
            c.set("number", str(i))
            c.attrib.pop("implicit", None)
            for e in [*c.findall("print"), *c.findall("sound"), *c.findall("harmony")]:
                c.remove(e)
            for d in c.findall("direction"):
                limpiar(c, d)
    if a.corregir:
        corregir(partes[0], json.loads(CORRECCIONES.read_text(encoding="utf-8"))[a.id])
    for e in raiz.iter():
        for k in ATRIBUTOS & set(e.attrib):
            del e.attrib[k]
        if e.text and not e.text.strip():
            e.text = None
        e.tail = None
    destino = SALIDA / f"{a.id}.musicxml"
    ET.ElementTree(raiz).write(destino, encoding="utf-8", xml_declaration=True)
    print(destino.name, len(partes[0].findall("measure")), "compases,", destino.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
