"""Anota en partituras/fuga.musicxml a qué voz pertenece cada nota y dónde suena el tema.

Compara la partitura de piano con una edición que tiene cada voz en su propia parte.
Uso: pip install music21 && python3 herramientas/voces_fuga.py edicion-a-tres-partes.mxl
"""
import json, pathlib, sys
import xml.etree.ElementTree as ET
from collections import defaultdict
import music21 as m21

FUGA = pathlib.Path(__file__).resolve().parent.parent / "partituras" / "fuga.musicxml"
NOMBRES = ["alta", "media", "baja"]
# Notas que solo están en la edición de piano, en los acordes finales.
A_MANO = {(30, 1.5, 71): ["alta"], (30, 3.5, 68): ["media"]}
# Comienzo del tema: posición de cada nota desde la primera, en negras, y si sube o baja respecto a la anterior.
RITMO = [0, 0.25, 0.5, 1, 1.5, 2, 2.25, 2.5, 3, 3.5]
CONTORNO = [-1, 1, -1, 1, 1, -1, 1, 1, -1]
LARGO_TEMA = 7.5


def notas(parte, solo_ataques=True):
    for k, compas in enumerate(parte.getElementsByClass("Measure"), 1):
        for n in compas.recurse().notes:
            for suelta in (n.notes if n.isChord else [n]):
                if solo_ataques and suelta.tie and suelta.tie.type != "start":
                    continue
                yield k, round(float(n.getOffsetInHierarchy(compas)), 2), suelta.pitch.midi


def main():
    voces = m21.converter.parse(sys.argv[1]).parts
    assert len(voces) == 3
    de_quien = defaultdict(list)
    tema = []
    for nombre, parte in zip(NOMBRES, voces):
        for nota in notas(parte, solo_ataques=False):
            de_quien[nota].append(nombre)
        linea = sorted({(4 * (k - 1) + t, p) for k, t, p in notas(parte)})
        for i in range(len(linea) - len(RITMO) + 1):
            tramo = linea[i:i + len(RITMO)]
            if all(abs(t - tramo[0][0] - r) < 0.02 for (t, _), r in zip(tramo, RITMO)) and \
               all((b[1] > a[1]) - (b[1] < a[1]) == c for a, b, c in zip(tramo, tramo[1:], CONTORNO)):
                comienzo = tramo[0][0]
                tema.append({"compas": int(comienzo // 4) + 1, "voz": nombre,
                             "notas": [[int(t // 4) + 1, round(t % 4, 2), p] for t, p in linea if comienzo <= t <= comienzo + LARGO_TEMA]})
    salida = defaultdict(list)
    piano = [n for parte in m21.converter.parse(FUGA).parts for n in notas(parte, solo_ataques=False)]
    sueltas = {n: v for n, v in de_quien.items() if n not in set(piano)}
    for nota in piano:
        # Si las ediciones difieren en la altura, vale la nota que suena a la vez y no tiene pareja.
        cercana = min((n for n in sueltas if n[:2] == nota[:2] and abs(n[2] - nota[2]) <= 3), key=lambda n: abs(n[2] - nota[2]), default=None)
        quien = A_MANO.get(nota) or de_quien.get(nota) or sueltas.get(cercana)
        assert quien, f"Nota sin voz: {nota}"
        salida[nota[0]].append([nota[1], nota[2], "".join(sorted({v[0] for v in quien}))])
    tema.sort(key=lambda t: (t["compas"], t["voz"]))
    arbol = ET.parse(FUGA)
    identificacion = arbol.getroot().find("identification")
    for e in identificacion.findall("miscellaneous"):
        identificacion.remove(e)
    campo = ET.SubElement(ET.SubElement(identificacion, "miscellaneous"), "miscellaneous-field", name="voces")
    campo.text = json.dumps({"notas": salida, "tema": tema}, separators=(",", ":"))
    arbol.write(FUGA, encoding="utf-8", xml_declaration=True)
    print("Tema:", ", ".join(f"c. {t['compas']} {t['voz']}" for t in tema))
    for a, b in ((1, 2), (3, 4), (5, 6), (7, 8), (9, 10), (11, 12), (13, 14), (15, 16), (17, 19), (20, 21), (22, 25), (26, 28), (29, 31)):
        vacias = [n for n in NOMBRES if not any(n[0] in v for k in range(a, b + 1) for _, _, v in salida[k])]
        if vacias:
            print(f"{a}-{b}: descansa la voz", ", ".join(vacias))


main()
