"""Pone en index.html la huella de cada archivo, para que el navegador no mezcle versiones.

GitHub Pages deja guardar cada archivo 10 minutos por separado. Con la huella en la
dirección, una página nueva siempre pide el código que le corresponde.

Uso: python3 herramientas/versionar.py           actualiza index.html
     python3 herramientas/versionar.py --revisar falla si está desactualizado
"""
import hashlib, json, pathlib, re, sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
INDICE = RAIZ / "index.html"


def con_huella(ruta):
    return f"{ruta}?v={hashlib.sha256((RAIZ / ruta).read_bytes()).hexdigest()[:10]}"


def versionar(html):
    modulos = {f"./js/{m.name}": "./" + con_huella(f"js/{m.name}") for m in sorted((RAIZ / "js").glob("*.js"))}
    mapa = json.dumps({"imports": modulos}, indent=2)
    html, n = re.subn(r'(<script type="importmap">).*?(</script>)', lambda m: f"{m[1]}\n{mapa}\n{m[2]}", html, flags=re.S)
    assert n == 1
    obras = {p.stem: con_huella(f"partituras/{p.name}") for p in sorted((RAIZ / "partituras").glob("*.musicxml"))}
    html, n = re.subn(r'(<script type="application/json" id="archivos">).*?(</script>)', lambda m: m[1] + json.dumps(obras) + m[2], html, flags=re.S)
    assert n == 1
    for ruta in ("css/estilo.css", "js/app.js"):
        html, n = re.subn(rf'"{re.escape(ruta)}(\?v=\w+)?"', f'"{con_huella(ruta)}"', html)
        assert n == 1, ruta
    return html


actual = INDICE.read_text(encoding="utf-8")
nuevo = versionar(actual)
if "--revisar" in sys.argv:
    sys.exit(0 if nuevo == actual else "index.html desactualizado: ejecuta herramientas/versionar.py")
INDICE.write_text(nuevo, encoding="utf-8")
