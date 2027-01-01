"""Prueba la interfaz en Chromium con un piano simulado.

Uso: python3 tests/navegador.py [sección...]   (sin argumentos, todas)
CAPTURAS=carpeta guarda imágenes.
"""
import functools, http.server, io, json, os, pathlib, re, sys, threading
import xml.etree.ElementTree as ET
import zipfile
from playwright.sync_api import sync_playwright, expect

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CAPTURAS = os.environ.get("CAPTURAS")

SIMULADOR = """
window.simulado = { peticiones: 0, rechazar: false };
const acceso = new EventTarget();
acceso.inputs = new Map();
navigator.requestMIDIAccess = async () => {
  simulado.peticiones++;
  if (simulado.rechazar) throw new DOMException("no", "NotAllowedError");
  return acceso;
};
navigator.permissions.query = async () => ({ state: window.PERMISO ?? "prompt" });
simulado.enchufar = (name = "CASIO USB-MIDI") => {
  acceso.inputs.set(name, { name, state: "connected", onmidimessage: null });
  acceso.dispatchEvent(new Event("statechange"));
};
simulado.desenchufar = (name = "CASIO USB-MIDI") => {
  acceso.inputs.get(name).state = "disconnected";
  acceso.dispatchEvent(new Event("statechange"));
};
simulado.entrada = () => acceso.inputs.get("CASIO USB-MIDI");
simulado.enviar = (...data) => acceso.inputs.get("CASIO USB-MIDI")
  .onmidimessage({ data: Uint8Array.from(data), timeStamp: performance.now() });
"""


class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


servidor = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Silencioso, directory=RAIZ))
threading.Thread(target=servidor.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{servidor.server_port}/"
CON_PERMISO = "window.PERMISO = 'granted';" + SIMULADOR
LEER = "import('/js/registro.js').then(r => r.leerChequeos())"
nav, errores = None, []


def abrir(previo=SIMULADOR, ancho=1205, alto=753, pantalla="conexion"):
    """Página en un contexto propio: cada una empieza sin datos guardados."""
    pag = nav.new_context(viewport={"width": ancho, "height": alto}).new_page()
    pag.set_default_timeout(8000)
    pag.on("pageerror", lambda e: errores.append(str(e)))
    pag.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
    pag.add_init_script(previo or "0")
    pag.goto(f"{URL}#{pantalla}")
    return pag


def foto(pag, nombre):
    if CAPTURAS: pag.screenshot(path=f"{CAPTURAS}/{nombre}.png", full_page=True)


def responder(pag, texto):
    pag.locator("#piezas .p-chequeo").get_by_role("button", name=texto, exact=True).click()


def pasos(desde, hasta, partes, obra="vals", voz=None):
    """Alturas MIDI por paso, leídas del MusicXML sin pasar por la app. partes: 0 derecha, 1 izquierda."""
    SEMI = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
    raiz = ET.parse(RAIZ / f"partituras/{obra}.musicxml").getroot()
    voces = json.loads(raiz.findtext(".//miscellaneous-field[@name='voces']") or "{}").get("notas", {})
    salida, lista = {}, raiz.findall("part")
    for indice, parte in enumerate(lista):
        div = 1
        for c in parte.findall("measure"):
            num, t, previo = int(c.get("number")), 0, 0
            for e in c:
                if e.tag == "attributes" and e.find("divisions") is not None: div = int(e.findtext("divisions"))
                if e.tag == "backup": t -= int(e.findtext("duration"))
                if e.tag == "forward": t += int(e.findtext("duration"))
                if e.tag != "note" or e.find("grace") is not None: continue
                if e.find("chord") is None: previo, t = t, t + int(e.findtext("duration"))
                pentagrama = indice if len(lista) == 2 else int(e.findtext("staff") or 1) - 1
                p = e.find("pitch")
                if p is None or pentagrama not in partes or any(x.get("type") == "stop" for x in e.findall("tie")): continue
                if not desde <= num <= hasta: continue
                midi = 12 * (int(p.findtext("octave")) + 1) + SEMI[p.findtext("step")] + int(float(p.findtext("alter") or 0))
                if voz and not any(m == midi and abs(x - previo / div) < 0.03 and voz in v for x, m, v in voces[str(num)]): continue
                salida.setdefault((num, round(previo / div, 2)), set()).add(midi)
    return [sorted(salida[k]) for k in sorted(salida)]


def tocar(pag, acordes):
    pag.evaluate("a => a.forEach(c => { c.forEach(n => simulado.enviar(0x90,n,60)); c.forEach(n => simulado.enviar(0x80,n,0)); })", acordes)


def conexion():
    # Recorrido normal: permiso, enchufar, tocar, pedal, desenchufar, volver.
    pag = abrir()
    titulo = pag.locator("#estado-titulo")
    expect(pag.locator(".tecla")).to_have_count(88)
    pag.click("#conectar")
    expect(titulo).to_have_text("No encuentro el piano")
    pag.evaluate("simulado.enchufar('Midi Through Port-0')")
    expect(titulo).to_have_text("No encuentro el piano")
    pag.evaluate("simulado.enchufar()")
    expect(titulo).to_have_text("Piano conectado")
    expect(pag.locator("#dispositivo")).to_have_text("CASIO USB-MIDI")
    expect(pag.locator("#chip")).to_have_text("Piano conectado")
    expect(pag.locator("#conectar")).to_be_hidden()
    pag.evaluate("[[60,70],[49,45],[65,64]].forEach(([n,f]) => simulado.enviar(0x90,n,f)); simulado.enviar(0xfe)")
    expect(pag.locator("#ahora")).to_have_text("Do♯3  Do4  Fa4")
    expect(pag.locator(".pulsada")).to_have_count(3)
    expect(pag.locator("#fuerza-numero")).to_have_text("64")
    pag.evaluate("simulado.enviar(0xb0,64,127)")
    expect(pag.locator("#pedal")).to_have_text("Pisado")
    pag.evaluate("simulado.enviar(0x90,60,0)")
    expect(pag.locator(".pulsada")).to_have_count(2)
    pag.evaluate("simulado.desenchufar()")
    expect(titulo).to_have_text("No encuentro el piano")
    expect(pag.locator(".pulsada")).to_have_count(0)
    expect(pag.locator("#pedal")).to_have_text("Suelto")
    pag.evaluate("simulado.enchufar(); for (let i=0;i<20;i++) simulado.enviar(0x90,40+i,50)")
    expect(pag.locator("#total")).to_have_text("23")
    expect(pag.locator("#recientes li")).to_have_count(12)
    assert pag.evaluate("simulado.peticiones") == 1

    # Permiso denegado, luego concedido con el mismo botón.
    pag = abrir(SIMULADOR + "simulado.rechazar = true;")
    pag.click("#conectar")
    expect(pag.locator("#estado-titulo")).to_have_text("Falta tu permiso")
    pag.evaluate("simulado.rechazar = false")
    pag.click("#conectar")
    expect(pag.locator("#estado-titulo")).to_have_text("No encuentro el piano")

    # Permiso ya concedido: conecta sin tocar nada.
    pag = abrir("window.PERMISO = 'granted';" + SIMULADOR)
    expect(pag.locator("#estado-titulo")).to_have_text("No encuentro el piano")

    # Navegador sin Web MIDI, y pantalla estrecha sin desbordar.
    pag = abrir("delete Navigator.prototype.requestMIDIAccess;", 400, 800)
    pag.click("#conectar")
    expect(pag.locator("#estado-titulo")).to_have_text("Este navegador no lee el piano")
    assert pag.evaluate("document.documentElement.scrollWidth <= innerWidth")


def partitura():
    # Vals: fragmentos, manos, zoom, compases propios y memoria entre visitas.
    pag = abrir("", pantalla="vals")

    def compases():
        """(compases, pentagramas) dibujados, según los id osmd-m<índice>-<pentagrama>."""
        ids = pag.eval_on_selector_all("#piezas .p-partitura [id^=osmd-m]", "e => e.map(x => x.id)")
        pares = [tuple(map(int, m.groups())) for i in ids if (m := re.fullmatch(r"osmd-m(\d+)-(\d+)", i))]
        return sorted({a + 1 for a, _ in pares}), len({b for _, b in pares})

    def altura():
        return pag.locator("#piezas .p-partitura svg").first.bounding_box()["height"]

    pag.wait_for_selector("#piezas .p-partitura svg")
    assert compases() == (list(range(5, 13)), 1), compases()
    foto(pag, "izquierda")
    pag.locator("#piezas").get_by_text("Juntas", exact=True).click()
    assert compases() == (list(range(5, 13)), 2), compases()
    foto(pag, "juntas")
    antes = altura()
    pag.click("#zoom-mas")
    assert altura() > antes
    pag.click("#zoom-menos")
    pag.click("#anterior")
    assert compases()[0] == [1, 2, 3, 4]
    expect(pag.locator("#anterior")).to_be_disabled()
    vistos = set(compases()[0])
    while pag.locator("#siguiente").is_enabled():
        pag.click("#siguiente")
        vistos |= set(compases()[0])
    assert vistos == set(range(1, 126)), sorted(set(range(1, 126)) - vistos)
    foto(pag, "final")
    pag.select_option("#fragmento", "otro")
    pag.fill("#desde", "37"); pag.fill("#hasta", "33"); pag.click("#compases button")
    assert compases()[0] == list(range(33, 38)), compases()
    foto(pag, "repeticion")
    pag.reload()
    pag.wait_for_selector("#piezas .p-partitura svg")
    assert compases() == (list(range(33, 38)), 2)
    pag.locator("#piezas").get_by_text("Derecha", exact=True).click()
    pag.select_option("#fragmento", "9")
    foto(pag, "trino")
    pag.locator("#piezas").get_by_text("Izquierda", exact=True).click()
    pag.select_option("#fragmento", "4")
    foto(pag, "izquierda-29")
    pag.locator("#piezas").get_by_text("Juntas", exact=True).click()
    pag.select_option("#fragmento", "7")
    foto(pag, "adornos")
    pag.set_viewport_size({"width": 400, "height": 800})
    pag.wait_for_function("""() => document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector("#piezas .p-partitura svg").getBoundingClientRect().right <= innerWidth""")
    foto(pag, "estrecha")


def espera():
    # Modo espera: toca con el piano simulado lo que pide la partitura.
    pag = abrir(CON_PERMISO, pantalla="vals")
    pag.wait_for_selector("#piezas .p-partitura svg")
    mensaje = pag.locator("#piezas .p-mensaje")
    expect(pag.locator("#piezas .p-conecta")).to_be_visible()
    pag.evaluate("simulado.enchufar()")
    expect(pag.locator("#piezas .p-conecta")).to_be_hidden()
    expect(mensaje).to_contain_text("te espera")
    expect(pag.locator("#piezas .p-reiniciar")).to_be_hidden()

    izquierda = pasos(5, 12, [1])
    tocar(pag, izquierda[:4])
    expect(mensaje).to_have_text("Compás 6")
    tocar(pag, [[30]])
    expect(pag.locator("#piezas .marca")).to_have_class("marca duda")
    foto(pag, "espera")
    pag.click("#zoom-mas")  # redibujar no pierde el avance
    expect(mensaje).to_have_text("Compás 6")
    assert pag.locator("#piezas .bien").count() > 0
    pag.click("#zoom-menos")
    tocar(pag, izquierda[4:])
    expect(mensaje).to_have_text("Fragmento completo.")
    foto(pag, "chequeo")
    responder(pag, "Suelto")
    expect(mensaje).to_contain_text(f"A la primera: {len(izquierda) - 1} de {len(izquierda)}. Para repasar: compás 6.")
    expect(pag.locator("#piezas .marca")).to_be_hidden()
    foto(pag, "espera-fin")
    pag.click("#piezas .p-reiniciar")
    expect(mensaje).to_contain_text("te espera")
    expect(pag.locator("#piezas .bien, .repasar")).to_have_count(0)

    # Tocar en la pantalla de conexión no mueve la partitura.
    pag.click("nav a[href='#conexion']")
    expect(pag.locator("#conexion")).to_be_visible()
    tocar(pag, pasos(5, 12, [1])[:3])
    pag.click("nav a[href='#piezas']")
    expect(mensaje).to_contain_text("te espera")


def fragmentos(etiqueta, partes):
    pag = abrir(CON_PERMISO, pantalla="vals")
    pag.wait_for_selector("#piezas .p-partitura svg")
    pag.evaluate("simulado.enchufar()")
    mensaje = pag.locator("#piezas .p-mensaje")
    # Todos los fragmentos, con cada mano y juntas, se completan sin fallos.
    pag.locator("#piezas").get_by_text(etiqueta, exact=True).click()
    for i in range(16):
        pag.select_option("#fragmento", str(i))
        desde, hasta = map(int, re.match(r"(\d+)–(\d+)", pag.locator("#fragmento option:checked").inner_text()).groups())
        acordes = pasos(desde, hasta, partes)
        if desde <= 35 and hasta == 37:
            acordes = pasos(desde, 35, partes) + pasos(37, 37, partes)
        tocar(pag, acordes)
        esperado = f"A la primera: {len(acordes)} de {len(acordes)}." if acordes else "Esta mano descansa"
        if acordes: responder(pag, "Suelto")
        expect(mensaje).to_contain_text(esperado)


def guia():
    # Guía de prueba: comprueba y anota sola, y recuerda tras recargar.
    pag = abrir(pantalla="prueba")
    pag.click("#prueba-conectar")
    expect(pag.locator("#prueba-estado")).to_have_text("No encuentro el piano")
    pag.evaluate("simulado.enchufar()")
    expect(pag.locator("#prueba-estado")).to_have_text("Conectado: CASIO USB-MIDI")
    expect(pag.locator("#ok-reconexion")).to_have_text("○")
    pag.evaluate("[21,108,60].forEach(n => simulado.enviar(0x90,n,50)); simulado.enviar(0xb0,64,127)")
    pag.evaluate("[21,108,60].forEach(n => simulado.enviar(0x80,n,0))")
    for i, toma in enumerate(("suave", "fuerte", "caida")):
        pag.click(f"#toma-{toma}")
        pag.evaluate("b => { for (let i=0;i<7;i++) { simulado.enviar(0x90,60,b+i); simulado.enviar(0x80,60,0); } }", 20 + 30 * i)
    pag.evaluate("simulado.desenchufar()")
    expect(pag.locator("#prueba-estado")).to_have_text("No encuentro el piano")
    pag.evaluate("simulado.enchufar()")
    texto = ("Piano: CASIO USB-MIDI\nSuave: 20, 21, 22, 23, 24\nFuerte: 50, 51, 52, 53, 54\n"
             "Caída del brazo: 80, 81, 82, 83, 84\nTecla más grave: sí\nTecla más aguda: sí\n"
             "Acorde de tres notas: sí\nPedal: sí\nReconexión del cable: sí")
    assert pag.locator("#resultados").inner_text() == texto, pag.locator("#resultados").inner_text()
    foto(pag, "guia")
    pag.reload()
    assert pag.locator("#resultados").inner_text() == texto
    pag.set_viewport_size({"width": 400, "height": 800})
    assert pag.evaluate("document.documentElement.scrollWidth <= innerWidth")


def suelta():
    """Calentamiento completo: medidas, temporizador, chequeo y recuerdo del día."""
    pag = abrir(CON_PERMISO, pantalla="suelta")
    pag.evaluate("simulado.enchufar()")
    cuenta, medida, sig = pag.locator("#ejercicio-cuenta"), pag.locator("#ejercicio-medida"), pag.locator("#ejercicio-siguiente")
    expect(cuenta).to_have_text("1 de 9 · Los dos brazos")
    foto(pag, "suelta")
    leyenda = pag.locator("#figura-leyenda")
    expect(leyenda).to_have_text("Los brazos cuelgan y pesan")  # la animación avanza sola
    pag.click("#figura")
    quieta = pag.inner_html("#figura")
    pag.wait_for_timeout(300)
    assert pag.inner_html("#figura") == quieta
    pag.clock.install()
    pag.click("#ejercicio-tiempo")
    pag.clock.run_for(41000)
    expect(pag.locator("#ejercicio-tiempo")).to_have_text("Listo. Suelta.")
    sig.click()
    expect(cuenta).to_have_text("2 de 9 · Mano izquierda")
    caer = "([f, ms]) => simulado.caer(60, f, ms)"
    pag.evaluate("""() => { let t = 0; const e = simulado.entrada();
      simulado.caer = (n, f, ms) => { t += 1500;
        e.onmidimessage({ data: Uint8Array.from([0x90, n, f]), timeStamp: t });
        e.onmidimessage({ data: Uint8Array.from([0x80, n, 0]), timeStamp: t + ms }); }; }""")
    for i in range(4): pag.evaluate(caer, [110, 200])
    expect(medida).to_have_text("Caídas: 4 de 5")
    pag.evaluate(caer, [110, 200])
    expect(medida).to_contain_text("desde más cerca")
    foto(pag, "suelta-caidas")
    pag.click("#ejercicio-repetir")
    for i in range(5): pag.evaluate(caer, [70, 900])
    expect(medida).to_contain_text("suelta enseguida")
    for i in range(6): sig.click()
    expect(cuenta).to_have_text("8 de 9 · Mano izquierda")
    pag.evaluate("[60,62,64,65,67,65,64,62,60].forEach(n => simulado.caer(n, n === 67 ? 90 : 40, 300))")
    expect(medida).to_contain_text("Sol4 sonó más")
    sig.click()
    expect(sig).to_have_text("Terminar")
    sig.click()
    pag.get_by_role("button", name="Tenso", exact=True).click()
    expect(pag.locator(".cuenta")).to_have_text("Suelta: 40 s")
    pag.clock.run_for(40500)
    expect(pag.locator(".cuenta")).to_have_text("Cuando quieras, sigue.")
    expect(pag.get_by_role("button", name="Sigue:")).to_have_count(0)
    pag.get_by_role("button", name="Repetir los ejercicios").click()
    expect(cuenta).to_have_text("1 de 9 · Los dos brazos")
    for i in range(9): sig.click()
    pag.get_by_role("button", name="Suelto", exact=True).click()
    pag.locator("#chequeo-suelta").get_by_role("button", name="Sigue: Técnica: Sextas que se sueltan").click()
    expect(pag.locator("#nivel-titulo")).to_have_text("Sextas que se sueltan")
    pag.wait_for_function(LEER + ".then(c => c.length === 2 && c[0].sensacion === 'tenso' && c[1].actividad === 'calentamiento')")
    pag.click("nav a[href='#suelta']")
    pag.set_viewport_size({"width": 400, "height": 800})
    assert pag.evaluate("document.documentElement.scrollWidth <= innerWidth")


def tension():
    """La tensión decide lo que se propone tras cada fragmento."""
    pag = abrir(CON_PERMISO, pantalla="vals")
    pag.wait_for_selector("#piezas .p-partitura svg")
    pag.evaluate("simulado.enchufar()")
    mano = pag.locator("input[name=mano]:checked")
    boton = lambda t: pag.get_by_role("button", name=t, exact=True)
    tocar(pag, pasos(5, 12, [1]))
    responder(pag, "Algo tenso")
    expect(boton("Ahora, mano derecha")).to_have_count(0)
    boton("Repetir más lento").click()
    expect(pag.locator("#piezas .p-chequeo")).to_be_hidden()
    tocar(pag, pasos(5, 12, [1]))
    responder(pag, "Suelto")
    boton("Ahora, mano derecha").click()
    expect(mano).to_have_value("derecha")
    tocar(pag, pasos(5, 12, [0]))
    responder(pag, "Suelto")
    boton("Ahora, manos juntas").click()
    tocar(pag, pasos(5, 12, [0, 1]))
    responder(pag, "Tenso")
    foto(pag, "tenso")
    expect(boton("Solo la mano izquierda")).to_be_visible()
    boton("Solo compases 5–8").click()
    tocar(pag, pasos(5, 8, [0, 1]))
    responder(pag, "Suelto")
    boton("Siguiente fragmento").click()
    expect(pag.locator("#fragmento option:checked")).to_contain_text("13–20")
    expect(mano).to_have_value("izquierda")
    tocar(pag, pasos(13, 20, [1]))
    responder(pag, "Me duele")
    expect(pag.locator("#piezas .p-chequeo")).to_contain_text("profesional de salud")
    expect(boton("Terminar por hoy")).to_be_visible()
    pag.wait_for_function(LEER + """.then(c => c.map(x => x.sensacion).join() === "algo,suelto,suelto,tenso,suelto,dolor"
      && c[1].desde === 5 && c[1].mano === "izquierda" && c[1].limpios === c[1].total && c[1].fuerza === 60)""")


def versiones():
    """Cada archivo propio se pide con su huella: no se mezclan versiones guardadas."""
    pag = nav.new_context().new_page()
    pedidos = []
    pag.on("request", lambda r: pedidos.append(r.url.removeprefix(URL)))
    pag.goto(f"{URL}#vals")
    pag.wait_for_selector("#piezas .p-partitura svg")
    propios = [u for u in pedidos if u.startswith(("js/", "css/", "partituras/"))]
    assert len(propios) == len(list((RAIZ / "js").glob("*.js"))) + 2, propios
    assert all("?v=" in u for u in propios), propios


def compas():
    """Pausa, repetir un compás y seguir desde él."""
    pag = abrir(CON_PERMISO, pantalla="vals")
    pag.wait_for_selector("#piezas .p-partitura svg")
    pag.evaluate("simulado.enchufar()")
    mensaje, menu = pag.locator("#piezas .p-mensaje"), pag.locator("#piezas .p-menu-compas")
    boton = lambda t: pag.get_by_role("button", name=t, exact=True)
    c = {i: pasos(i, i, [1]) for i in range(5, 13)}

    def elegir(numero):
        """Toca el centro del compás: su primer dibujo sale del id que pone OSMD."""
        caja = pag.locator(f"[id^='osmd-m{numero - 1}-']").first.bounding_box()
        pag.mouse.click(caja["x"] + caja["width"] * 0.7, caja["y"] + caja["height"] / 2)
        expect(pag.locator("#piezas .p-compas-nombre")).to_have_text(f"Compás {numero}")
        t = pag.locator("#piezas .tramo").bounding_box()
        assert t["x"] - 3 <= caja["x"] + caja["width"] / 2 <= t["x"] + t["width"] + 3
        m, h = menu.bounding_box(), pag.locator("#piezas .hoja").bounding_box()
        assert m["x"] >= h["x"] and m["x"] + m["width"] <= h["x"] + h["width"] and m["y"] + m["height"] <= h["y"] + h["height"]

    # Pausa: se toca libre y luego continúa en el mismo sitio.
    tocar(pag, c[5] + c[6][:1])
    boton("Pausa").click()
    tocar(pag, c[6][1:] + [[30], [31]] + c[7])
    expect(mensaje).to_contain_text("En pausa")
    foto(pag, "pausa")
    boton("Continuar").click()
    expect(mensaje).to_have_text("Compás 6")
    expect(pag.locator("#piezas .marca")).to_have_class("marca")

    for numero in range(5, 13):
        elegir(numero)
    foto(pag, "menu-compas")
    elegir(7)
    boton("Repetir este compás").click()
    expect(menu).to_be_hidden()
    expect(mensaje).to_have_text("Repitiendo el compás 7")
    tocar(pag, c[7] * 2 + c[7][:1])
    expect(mensaje).to_have_text("Repitiendo el compás 7 · 2 vueltas")
    foto(pag, "repetir")
    pag.click("#zoom-mas")
    expect(mensaje).to_have_text("Repitiendo el compás 7 · 2 vueltas")
    pag.click("#zoom-menos")
    tocar(pag, c[7][1:] + c[7] * 2)
    expect(pag.locator("#piezas .p-chequeo")).to_be_visible()  # a las cinco vueltas pregunta
    tocar(pag, c[7])
    expect(mensaje).to_have_text("Repitiendo el compás 7 · 5 vueltas")
    responder(pag, "Algo tenso")
    boton("Repetir más lento").click()
    tocar(pag, c[7] * 5)
    responder(pag, "Suelto")
    pag.locator("#piezas .p-chequeo").get_by_role("button", name="Volver al fragmento").click()
    expect(mensaje).to_have_text("Compás 7")
    tocar(pag, sum((c[i] for i in range(7, 13)), []))
    expect(mensaje).to_have_text("Fragmento completo.")
    elegir(12)
    boton("Seguir desde aquí").click()
    expect(pag.locator("#piezas .p-chequeo")).to_be_hidden()
    tocar(pag, c[12])
    responder(pag, "Suelto")
    pag.wait_for_function(LEER + """.then(c => c.length === 3 && c[0].modo === "compas" && c[0].desde === 7 && c[0].hasta === 7
      && c[0].vueltas === 5 && !("compas" in c[0]) && c[2].modo === "espera")""")
    pag.click("#piezas .p-reiniciar")
    elegir(5)
    pag.locator("#piezas .p-compas-repetir").click()
    boton("Volver al fragmento").click()
    expect(boton("Volver al fragmento")).to_be_hidden()

    # Un compás en el que esta mano descansa.
    pag.select_option("#fragmento", "0")
    caja = pag.locator("[id^='osmd-m1-']").first.bounding_box()
    pag.mouse.click(caja["x"] + caja["width"] / 2, caja["y"] + caja["height"] / 2)
    expect(menu).to_contain_text("aquí no hay notas que seguir")
    expect(pag.locator("#piezas .p-compas-repetir")).to_be_hidden()


TOCAR_A_TEMPO = """async ([pasos, tempo, desvios, fuerza]) => {
  const p = document.querySelector('#piezas .p-partitura');
  delete p.dataset.inicio;
  document.querySelector('[data-pulsar]').click();
  while (!p.dataset.inicio) await new Promise(r => setTimeout(r, 5));
  const inicio = +p.dataset.inicio, e = simulado.entrada();
  await Promise.all(pasos.map(([pulso, notas], i) => new Promise(r => {
    const t = inicio + pulso * 60000 / tempo + (desvios[i % desvios.length] ?? 0);
    setTimeout(() => { for (const n of notas) {
      e.onmidimessage({ data: Uint8Array.from([0x90, n, fuerza]), timeStamp: t });
      e.onmidimessage({ data: Uint8Array.from([0x80, n, 0]), timeStamp: t + 50 }); } r(); }, t - performance.now());
  })));
}"""


def metronomo():
    """Pulso, análisis, propuestas de tempo y repetición de un compás."""
    pag = abrir("""localStorage.vals ??= JSON.stringify({ desde: 5, hasta: 6, mano: 'izquierda', modo: 'metronomo' });
      localStorage.tempos ??= JSON.stringify({ '5-6-izquierda': 200 });""" + CON_PERMISO, pantalla="vals")
    pag.wait_for_selector("#piezas .p-partitura svg")
    pag.evaluate("simulado.enchufar()")
    mensaje, tempo = pag.locator("#piezas .p-mensaje"), pag.locator("#piezas .p-tempo")
    boton = lambda t: pag.get_by_role("button", name=t, exact=True)
    vals = [[i, n] for i, n in enumerate(pasos(5, 6, [1]))]

    def toma(texto, notas, desvios=(0,), fuerza=60, a=200):
        boton(texto).evaluate("b => { document.querySelectorAll('[data-pulsar]').forEach(x => delete x.dataset.pulsar); b.dataset.pulsar = 1; }")
        pag.evaluate(TOCAR_A_TEMPO, [notas, a, list(desvios), fuerza])

    expect(tempo).to_have_text("200")
    expect(pag.locator("#piezas .p-pausa")).to_be_hidden()
    foto(pag, "metronomo")
    toma("Empezar", vals)
    expect(pag.locator("#piezas .p-chequeo")).to_be_visible()
    expect(boton("Empezar")).to_be_visible()
    responder(pag, "Suelto")
    expect(mensaje).to_have_text("Notas: 6 de 6. Pulso parejo.")
    foto(pag, "metronomo-fin")

    # Suelto y bien: sube. Con tensión nunca sube, aunque todo esté bien.
    toma("Subir a 214", vals, a=214)
    expect(tempo).to_have_text("214")
    responder(pag, "Algo tenso")
    expect(pag.locator("#piezas .p-chequeo")).not_to_contain_text("Subir")
    toma("Bajar a 192", vals[:3] + vals[4:], fuerza=100, a=192)
    responder(pag, "Suelto")
    expect(mensaje).to_have_text("Notas: 5 de 6. Pulso parejo. Para repasar: compás 6. Sonó fuerte en compases 5 y 6: fíjate si ahí aprietas.")
    expect(pag.locator("#piezas .p-chequeo")).not_to_contain_text("Subir")
    boton("Seguir sin metrónomo").click()
    expect(mensaje).to_contain_text("te espera")
    expect(pag.locator("#piezas .p-pulso")).to_be_hidden()

    # Un compás en bucle: cinco vueltas y pregunta.
    pag.locator("#piezas").get_by_text("Metrónomo", exact=True).click()
    caja = pag.locator("[id^='osmd-m4-']").first.bounding_box()
    pag.mouse.click(caja["x"] + caja["width"] * 0.7, caja["y"] + caja["height"] / 2)
    c5 = pasos(5, 5, [1])
    toma("Repetir este compás", [[v * 3 + i, n] for v in range(5) for i, n in enumerate(c5)], a=192)
    responder(pag, "Suelto")
    expect(mensaje).to_have_text("Notas: 15 de 15. Pulso parejo.")

    # Girar la tablet a mitad de la toma no la detiene.
    boton("Empezar").evaluate("b => { b.dataset.pulsar = 1; }")
    pag.evaluate("setTimeout(() => { window.antes = document.querySelector('#piezas .p-partitura svg'); }, 0)")
    pag.evaluate(f"a => {{ window.toma = ({TOCAR_A_TEMPO})(a); }}", [vals, 192, [0], 60])
    pag.wait_for_function("document.querySelector('#piezas .p-mensaje').textContent === 'Compás 5'")
    pag.set_viewport_size({"width": 800, "height": 1100})
    pag.evaluate("window.toma")
    responder(pag, "Suelto")
    expect(mensaje).to_have_text("Notas: 6 de 6. Pulso parejo.")
    assert pag.evaluate("!window.antes.isConnected")  # sí se redibujó
    pag.set_viewport_size({"width": 1205, "height": 753})
    pag.wait_for_timeout(300)

    # Detener, sin notas y salir de la pantalla.
    boton("Empezar").click()
    boton("Detener").click()
    expect(boton("Empezar")).to_be_visible()
    boton("Empezar").click()
    expect(mensaje).to_contain_text("No recibí ninguna nota")
    expect(pag.locator("#piezas .p-chequeo")).to_be_hidden()
    boton("Empezar").click()
    pag.click("nav a[href='#progreso']")
    pag.click("nav a[href='#piezas']")
    expect(boton("Empezar")).to_be_visible()
    pag.wait_for_function(LEER + """.then(c => c.length === 5 && c.every(x => x.modo === "metronomo") && c[0].tempo === 200
      && c[0].pulso === 1 && c[2].fuertes.join() === "5,6" && c[3].desde === 5 && c[3].hasta === 5)""")
    pag.set_viewport_size({"width": 400, "height": 800})
    pag.wait_for_function("document.documentElement.scrollWidth <= innerWidth")


def progreso():
    """Historial de la versión anterior, tablas, copia y recuperación."""
    pag = abrir(CON_PERMISO, pantalla="conexion")
    pag.goto(f"{URL}README.md")  # página sin la app: crea el historial como lo dejó la versión 1
    pag.evaluate("""() => new Promise((bien, mal) => {
      indexedDB.deleteDatabase('piano-suelto');
      const p = indexedDB.open('piano-suelto', 1);
      p.onupgradeneeded = () => p.result.createObjectStore('chequeos', { keyPath: 'id', autoIncrement: true });
      p.onerror = mal;
      p.onsuccess = () => { const t = p.result.transaction('chequeos', 'readwrite'), a = t.objectStore('chequeos'), hoy = new Date();
        const v = { actividad: 'vals', desde: 5, hasta: 12, mano: 'izquierda', total: 24 };
        a.add({ fecha: new Date(hoy - 864e5).toISOString(), ...v, modo: 'espera', sensacion: 'tenso', limpios: 20, compases: [7, 9] });
        a.add({ fecha: new Date(hoy - 2000).toISOString(), ...v, modo: 'espera', sensacion: 'suelto', limpios: 23, compases: [7] });
        a.add({ fecha: new Date(hoy - 1000).toISOString(), ...v, modo: 'metronomo', tempo: 54, pulso: 0.9, sensacion: 'suelto', limpios: 24, compases: [] });
        t.oncomplete = () => { p.result.close(); bien(); }; };
    })""")
    pag.goto(f"{URL}#progreso")
    hoy = pag.locator("#resumen-hoy")
    expect(hoy).to_have_text("Suelto en 2 de 2 chequeos.")
    expect(pag.locator("#filas-dias tr")).to_have_count(2)
    celda = pag.get_by_role("button", name="Practicar 5–12, mano izquierda: Suelto · 54")
    expect(celda).to_be_visible()
    foto(pag, "progreso")
    with pag.expect_download() as d: pag.click("#exportar")
    copia = d.value.path().read_text()
    assert len(json.loads(copia)["chequeos"]) == 3
    expect(pag.locator("#ultima-copia")).to_contain_text("Última copia")
    archivo = lambda t: {"name": "c.json", "mimeType": "application/json", "buffer": t.encode()}
    pag.set_input_files("#importar", archivo(copia))
    expect(pag.locator("#aviso-copia")).to_have_text("Ya tenías todo lo de esa copia.")
    pag.set_input_files("#importar", archivo("{}"))
    expect(pag.locator("#aviso-copia")).to_have_text("El archivo no es una copia de esta app.")
    pag.get_by_role("button", name="Vals del Minuto, compás 7 · 2 veces").click()
    expect(pag.locator("#piezas")).to_be_visible()
    pag.wait_for_selector("#piezas .p-partitura svg")
    expect(pag.locator("#desde")).to_have_value("7")
    pag.click("nav a[href='#progreso']")
    celda.click()
    expect(pag.locator("#fragmento option:checked")).to_contain_text("5–12")
    pag.wait_for_function("document.querySelectorAll('#piezas .p-partitura [id^=osmd-m]').length >= 8")
    pag.click("nav a[href='#progreso']")
    pag.set_viewport_size({"width": 400, "height": 800})
    assert pag.evaluate("document.documentElement.scrollWidth <= innerWidth")

    # En una tablet vacía, la copia lo recupera todo.
    otra = abrir(CON_PERMISO, pantalla="progreso")
    expect(otra.locator("#resumen-hoy")).to_have_text("Todavía no has practicado hoy.")
    expect(otra.locator("#exportar")).to_be_disabled()
    otra.set_input_files("#importar", archivo(copia))
    expect(otra.locator("#aviso-copia")).to_have_text("Copia recuperada: 3 chequeos añadidos.")
    expect(otra.locator("#resumen-hoy")).to_contain_text("Suelto en 2 de 2")


def tecnica():
    """Reto del día, avance de nivel con metrónomo, tensión, versión corta y progreso."""
    pag = abrir("localStorage.calentamiento ??= '2020-01-01';" + CON_PERMISO, pantalla="suelta")
    pag.evaluate("simulado.enchufar()")
    expect(pag.locator("#ejercicio-cuenta")).to_have_text("1 de 3 · Los dos brazos")
    pag.click("#suelta-completa")
    expect(pag.locator("#ejercicio-cuenta")).to_have_text("1 de 9 · Los dos brazos")

    pag.click("nav a[href='#tecnica']")
    expect(pag.locator("#reto-camino")).to_have_text("Reto de hoy · Soltar · nivel 1 de 8")
    expect(pag.locator("button.nivel")).to_have_count(21)
    foto(pag, "tecnica")
    pag.click("#reto-empezar")
    expect(pag.locator("#nivel-titulo")).to_have_text("Sextas que se sueltan")
    foto(pag, "tecnica-explicacion")
    pag.click("#nivel-tocar")
    zona = pag.locator("#practica-tecnica")
    zona.locator("svg").first.wait_for()
    mensaje, tempo, chequeo = zona.locator(".p-mensaje"), zona.locator(".p-tempo"), zona.locator(".p-chequeo")
    boton = lambda t: zona.get_by_role("button", name=t, exact=True)
    expect(mensaje).to_contain_text("te espera")
    foto(pag, "tecnica-nivel")
    notas = lambda nivel, mano: pag.evaluate("""([id, mano]) => Promise.all([import('/js/tecnica.js'), import('/js/musicxml.js')]).then(([t, m]) => {
      const nivel = t.CAMINOS.flatMap(c => c.niveles).find(n => n.id === id); let pulso = 0; const salida = [];
      for (const c of m.leer(nivel[mano])) for (const x of c) { if (x.notas.length) salida.push([pulso, x.notas.map(n => n.midi), x.duracion]); pulso += x.duracion; }
      return salida; })""", [nivel, mano])
    izq, der = notas("sextas", "izquierda"), notas("sextas", "derecha")

    def toma(texto, pasos_, a, factor=0.5):
        """Toca a tempo; cada tecla dura `factor` veces lo escrito."""
        boton(texto).evaluate("b => { document.querySelectorAll('[data-pulsar]').forEach(x => delete x.dataset.pulsar); b.dataset.pulsar = 1; }")
        pag.evaluate("""async ([pasos, tempo, factor]) => {
          const p = document.querySelector('#practica-tecnica .p-partitura'); delete p.dataset.inicio;
          document.querySelector('[data-pulsar]').click();
          while (!p.dataset.inicio) await new Promise(r => setTimeout(r, 5));
          const inicio = +p.dataset.inicio, e = simulado.entrada(), pulso = 60000 / tempo;
          const enviar = (t, estado, notas) => new Promise(r => setTimeout(() => {
            for (const n of notas) e.onmidimessage({ data: Uint8Array.from([estado, n, estado === 0x90 ? 60 : 0]), timeStamp: t }); r(); }, t - performance.now()));
          await Promise.all(pasos.flatMap(([k, notas, d]) => [enviar(inicio + k * pulso, 0x90, notas), enviar(inicio + (k + d * factor) * pulso, 0x80, notas)]));
        }""", [pasos_, a, factor])

    tocar(pag, [n for _, n, _ in izq])
    chequeo.get_by_role("button", name="Suelto", exact=True).click()
    expect(mensaje).to_have_text(f"Ejercicio completo. A la primera: {len(izq)} de {len(izq)}.")
    boton("Con metrónomo").click()
    expect(tempo).to_have_text("60")
    expect(zona.locator(".p-luces i")).to_have_count(4)
    # El reloj de la prueba corre a 240: se guarda ese tempo para no tardar.
    pag.evaluate("() => { const t = JSON.parse(localStorage.tempos ?? '{}'); localStorage.tempos = JSON.stringify({ ...t, 'tecnica-sextas-izquierda': 240, 'tecnica-sextas-derecha': 240 }); }")
    pag.goto(f"{URL}#conexion"); pag.reload()
    pag.evaluate("simulado.enchufar()")
    pag.click("nav a[href='#tecnica']")
    expect(pag.locator("button.nivel").first).to_contain_text("En curso")
    pag.click("#reto-empezar")
    pag.click("#nivel-tocar")
    pag.locator("#tecnica").get_by_text("Metrónomo", exact=True).click()
    expect(tempo).to_have_text("240")
    toma("Empezar", izq, 240, 1.9)
    chequeo.get_by_role("button", name="Suelto", exact=True).click()
    expect(mensaje).to_contain_text("Te quedas en las teclas")
    toma("Repetir a 240", izq, 240)
    chequeo.get_by_role("button", name="Suelto", exact=True).click()
    expect(mensaje).to_have_text(f"Notas: {len(izq)} de {len(izq)}. Pulso parejo. Soltaste a tiempo.")
    foto(pag, "tecnica-meta")
    boton("Ahora la derecha").click()
    pag.click("#nivel-tocar")
    pag.locator("#tecnica").get_by_text("Metrónomo", exact=True).click()
    toma("Empezar", der, 240)
    chequeo.get_by_role("button", name="Suelto", exact=True).click()
    boton("Ver los caminos").click()
    expect(pag.locator("button.nivel").first).to_contain_text("Falta otro día")  # hubo un tropiezo: pide otro día
    pag.click("#reto-empezar")
    pag.click("#nivel-tocar")
    tocar(pag, [n for _, n, _ in izq])
    chequeo.get_by_role("button", name="Tenso", exact=True).click()
    expect(boton("Con metrónomo")).to_have_count(0)
    boton("Volver a mano suelta").click()
    expect(pag.locator("#suelta")).to_be_visible()
    pag.click("nav a[href='#progreso']")
    expect(pag.locator("#progreso-tecnica")).to_contain_text("Soltar: 0 de 8 niveles listos")
    pag.wait_for_function(LEER + """.then(c => c.length === 5 && c.every(x => x.actividad === "tecnica" && x.nivel === "sextas") && c[1].sueltas < 0.8 && c[2].sueltas === 1)""")
    pag.click("nav a[href='#tecnica']")
    pag.set_viewport_size({"width": 400, "height": 800})
    pag.wait_for_function("document.documentElement.scrollWidth <= innerWidth")


def niveles(mitad):
    """Cada nivel, con cada mano, se dibuja y se completa sin fallos."""
    pag = abrir(CON_PERMISO, pantalla="tecnica")
    pag.evaluate("simulado.enchufar()")
    zona = pag.locator("#practica-tecnica")
    datos = pag.evaluate("""() => Promise.all([import('/js/tecnica.js'), import('/js/musicxml.js')]).then(([t, m]) =>
      t.CAMINOS.flatMap(c => c.niveles).map(n => ({ id: n.id, titulo: n.titulo, compases: m.leer(n.izquierda).length,
        manos: ['izquierda', 'derecha'].map(k => m.leer(n[k]).flat().filter(x => x.notas.length).map(x => x.notas.map(y => y.midi))) })))""")
    assert len(datos) == 21
    for i, nivel in enumerate(datos):
        if i % 2 != mitad: continue
        pag.locator("button.nivel").nth(i).click()
        expect(pag.locator("#nivel-titulo")).to_have_text(nivel["titulo"])
        pag.click("#nivel-tocar")
        for mano, acordes in zip(("Izquierda", "Derecha"), nivel["manos"]):
            pag.locator("#tecnica").get_by_text(mano, exact=True).click()
            expect(zona.locator(".p-mensaje")).to_contain_text("te espera")
            foto(pag, f"nivel-{i + 1:02}-{nivel['id']}-{mano[0].lower()}")
            tocar(pag, acordes)
            zona.locator(".p-chequeo").get_by_role("button", name="Suelto", exact=True).click()
            expect(zona.locator(".p-mensaje")).to_have_text(f"Ejercicio completo. A la primera: {len(acordes)} de {len(acordes)}.")
        pag.click("#nivel-volver")


def hoy():
    """Plan del día: guía, tiempo, día corto, cambios, extras, dolor y memoria."""
    reloj = "window.setInterval = (f => (g, ms, ...a) => f(g, ms === 1000 ? 5 : ms, ...a))(window.setInterval);"  # 200 veces más rápido
    pag = abrir(reloj + CON_PERMISO, pantalla="")
    pag.evaluate("simulado.enchufar()")
    titulo, bloques = pag.locator("#hoy-titulo"), pag.locator("#hoy-bloques li")
    franja, seguir = pag.locator("#franja-texto"), pag.locator("#franja-boton")
    expect(titulo).to_have_text("Esto toca hoy")
    expect(bloques).to_have_count(3)  # el primer día no hay nada que repasar
    expect(pag.locator("#hoy-resumen")).to_have_text("Llevas 0 min. El plan de hoy es de 30.")
    expect(pag.locator("#franja")).to_be_hidden()
    foto(pag, "hoy")
    pag.click("#dia-corto")
    expect(pag.locator("#hoy-resumen")).to_contain_text("de 15.")
    pag.click("#dia-corto")
    bloques.nth(2).get_by_role("button", name="Cambiar").click()
    expect(bloques.nth(2)).to_contain_text("Fuga en do menor")
    bloques.nth(2).get_by_role("button", name="Cambiar").click()
    expect(bloques.nth(2)).to_contain_text("13–20")
    expect(bloques.nth(1)).to_contain_text("Soltar, nivel 1")
    bloques.nth(1).get_by_role("button", name="Cambiar").click()
    expect(bloques.nth(1)).to_contain_text("Correr, nivel 1")

    # Mano suelta: queda hecha con el chequeo y lleva a la técnica.
    bloques.nth(0).get_by_role("button", name="Empezar").click()
    expect(franja).to_contain_text("Bloque 1 de 3")
    for _ in range(9): pag.click("#ejercicio-siguiente")
    pag.locator("#chequeo-suelta").get_by_role("button", name="Suelto", exact=True).click()
    expect(franja).to_have_text("✓ Bloque 1 de 3, hecho")
    pag.locator("#chequeo-suelta").get_by_role("button", name="Sigue:").click()
    expect(pag.locator("#nivel-titulo")).to_have_text("Cinco dedos parejos")
    expect(franja).to_contain_text("Bloque 2 de 3")
    pag.click("nav a[href='#hoy']")
    expect(titulo).to_have_text("Te faltan 2 bloques")
    foto(pag, "hoy-medias")
    bloques.nth(1).get_by_role("button", name="Ya lo hice").click()
    expect(titulo).to_have_text("Te falta 1 bloque")

    # Vals: el tiempo cumple el bloque cuando ya hubo un chequeo.
    bloques.nth(2).get_by_role("button", name="Empezar").click()
    pag.wait_for_selector("#piezas svg")
    expect(pag.locator("#fragmento option:checked")).to_contain_text("13–20")
    tocar(pag, pasos(13, 20, [1]))
    responder(pag, "Suelto")
    pag.wait_for_function("document.querySelector('#franja-texto').textContent === '✓ Bloque 3 de 3, hecho'")
    expect(seguir).to_have_text("Ver mi día")
    pag.select_option("#fragmento", "0")
    expect(franja).to_contain_text("Práctica libre")
    seguir.click()
    expect(titulo).to_have_text("Ya cumpliste por hoy")
    foto(pag, "hoy-cumplido")

    # Por gusto: se añade otro nivel y cuenta aparte.
    expect(pag.locator("#extras-opciones")).to_contain_text("El paso del pulgar")
    pag.locator("#extras-opciones").get_by_role("button", name="Técnica: El paso del pulgar").click()
    expect(pag.locator("#nivel-titulo")).to_have_text("El paso del pulgar")
    expect(franja).to_contain_text("Por gusto")
    seguir.click()
    expect(titulo).to_have_text("Ya cumpliste por hoy")
    expect(bloques).to_have_count(4)
    pag.reload()
    expect(bloques).to_have_count(4)
    bloques.nth(3).get_by_role("button", name="Quitar").click()
    expect(bloques).to_have_count(3)
    pag.click("nav a[href='#progreso']")
    expect(pag.locator("#resumen-hoy")).to_contain_text("Tiempo practicando")
    pag.click("nav a[href='#hoy']")
    pag.set_viewport_size({"width": 400, "height": 800})
    assert pag.evaluate("document.documentElement.scrollWidth <= innerWidth")
    pag.set_viewport_size({"width": 1205, "height": 753})

    # Con dolor el día se cierra.
    pag.click("nav a[href='#suelta']")
    for _ in range(9): pag.click("#ejercicio-siguiente")
    pag.locator("#chequeo-suelta").get_by_role("button", name="Me duele").click()
    pag.locator("#chequeo-suelta").get_by_role("button", name="Terminar por hoy").click()
    expect(titulo).to_have_text("Hoy toca descansar")
    expect(pag.locator("#hoy-extras")).to_be_hidden()


def obra(identificador):
    """Todos los fragmentos de una pieza, con cada mano y cada voz, se dibujan y se completan sin fallos."""
    pag = abrir(CON_PERMISO, pantalla=identificador)
    pag.evaluate("simulado.enchufar()")
    pag.wait_for_selector("#piezas svg")
    mensaje, total = pag.locator("#piezas .p-mensaje"), pag.locator("#fragmento option").count() - 1
    partes = {"Izquierda": [1], "Derecha": [0], "Juntas": [0, 1]}
    if identificador == "fuga": partes |= {"alta": "a", "media": "m", "baja": "b"}
    for i in range(total):
        pag.select_option("#fragmento", str(i))
        desde, hasta = map(int, re.match(r"(\d+)–(\d+)", pag.locator("#fragmento option:checked").inner_text()).groups())
        for nombre, cual in partes.items():
            if isinstance(cual, str): pag.select_option("#voz", nombre)
            else: pag.locator("#estudio").get_by_text(nombre, exact=True).click()
            acordes = pasos(desde, hasta, [0, 1], identificador, cual) if isinstance(cual, str) else pasos(desde, hasta, cual, identificador)
            if i in (0, total // 2) and nombre in ("Juntas", "media"): foto(pag, f"obra-{identificador}-{i}-{nombre}")
            ids = pag.eval_on_selector_all("#piezas .p-partitura [id^=osmd-m]", "e => e.map(x => x.id)")
            dibujados = {int(m[1]) + 1 for x in ids if (m := re.fullmatch(r"osmd-m(\d+)-\d+", x))}
            assert dibujados == set(range(desde, hasta + 1)), (identificador, desde, hasta, sorted(dibujados))
            if not acordes:
                expect(mensaje).to_contain_text("descansa")
                continue
            expect(mensaje).to_contain_text("te espera")
            tocar(pag, acordes)
            responder(pag, "Suelto")
            expect(mensaje).to_contain_text(f"A la primera: {len(acordes)} de {len(acordes)}.")


def biblioteca():
    """Elegir piezas, el plan, el tema de la fuga y volver donde se estaba."""
    pag = abrir(CON_PERMISO, pantalla="piezas")
    pag.evaluate("simulado.enchufar()")
    expect(pag.locator(".obra")).to_have_count(6)
    ficha = lambda t: pag.locator(".obra", has_text=t)
    foto(pag, "biblioteca")
    expect(ficha("Fuga en do menor").get_by_role("button", name="✓ En mi plan")).to_be_visible()
    ficha("Vals del Minuto").get_by_role("button", name="✓ En mi plan").click()
    ficha("Claro de luna").get_by_role("button", name="Añadir a mi plan").click()
    pag.click("nav a[href='#hoy']")
    expect(pag.locator("#hoy-bloques li").nth(2)).to_contain_text("Fuga en do menor, compases 1–4")
    expect(pag.locator("#extras-opciones")).to_contain_text("Claro de luna")
    pag.locator("#hoy-bloques li").nth(2).get_by_role("button", name="Empezar").click()
    expect(pag.locator("#pieza-titulo")).to_have_text("Bach: Fuga en do menor")
    pag.wait_for_selector("#piezas svg")
    expect(pag.locator("#voz")).to_have_value("media")
    expect(pag.locator("#franja-texto")).to_contain_text("Bloque 3 de 3")
    pag.select_option("#fragmento", "1")
    pag.select_option("#voz", "baja")
    assert pag.locator("#piezas .otra").count() > 20
    pag.click("#tema")
    assert pag.locator("#piezas .tema").count() > 10
    foto(pag, "fuga-tema")
    pag.click("#tema")
    expect(pag.locator("#piezas .tema")).to_have_count(0)
    pag.click("#biblioteca-volver")
    ficha("Claro de luna").get_by_role("button", name="Estudiar").click()
    expect(pag.locator("#pieza-titulo")).to_have_text("Debussy: Claro de luna")
    expect(pag.locator("#voz")).to_be_hidden()
    pag.wait_for_selector("#piezas svg")
    # 9/8: tres luces por compás y negra con puntillo.
    pag.locator("#estudio").get_by_text("Metrónomo", exact=True).click()
    expect(pag.locator("#piezas .p-figura")).to_have_text("♩. =")
    expect(pag.locator("#piezas .p-luces i")).to_have_count(3)
    pag.click("#biblioteca-volver")
    ficha("Fuga en do menor").get_by_role("button", name="Estudiar").click()
    pag.wait_for_selector("#piezas svg")
    expect(pag.locator("#voz")).to_have_value("baja")  # recuerda dónde estaba cada pieza
    pag.click("nav a[href='#progreso']")
    pag.select_option("#progreso-pieza", "fuga")
    expect(pag.locator("#filas-pieza tr")).to_have_count(9)
    expect(pag.locator("#cabecera-pieza")).to_contain_text("Voz media")
    pag.click("nav a[href='#piezas']")
    pag.click("#biblioteca-volver")
    pag.set_viewport_size({"width": 400, "height": 800})
    assert pag.evaluate("document.documentElement.scrollWidth <= innerWidth")


def escuchar():
    """La tablet toca las notas escritas, a tempo, y devuelve la partitura donde estaba."""
    espia = CON_PERMISO + """
    window.sonidos = [];
    const tocar = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (t) { sonidos.push([Math.round(69 + 12 * Math.log2(this.frequency.value / 440)), t]); tocar.call(this, t); };"""
    pag = abrir(espia, pantalla="fuga")
    pag.evaluate("simulado.enchufar()")
    zona = pag.locator("#practica-pieza")
    mensaje, boton = zona.locator(".p-mensaje"), zona.locator(".p-escuchar")
    def sonado():
        expect(boton).to_have_text("Escuchar", timeout=20000)
        notas = pag.evaluate("sonidos.splice(0)")
        acordes = {}
        for midi, t in notas: acordes.setdefault(round(t, 3), set()).add(midi)
        return [sorted(acordes[t]) for t in sorted(acordes)], sorted(acordes)
    def menu(compas, nombre):
        x = pag.evaluate("""n => { const c = [...document.querySelectorAll('#practica-pieza .vf-measure')].map(e => e.getBoundingClientRect())[n]; return [c.x + c.width / 2, c.y + c.height / 2]; }""", compas - 1)
        pag.mouse.click(*x)
        zona.locator(".p-menu-compas").get_by_role("button", name=nombre, exact=True).click()
    pag.wait_for_selector("#piezas svg")
    pag.wait_for_timeout(400)
    foto(pag, "escuchar-antes")
    # Un compás de la voz media: las notas escritas, a 76.
    menu(1, "Escuchar")
    expect(mensaje).to_have_text("Escuchando · compás 1")
    foto(pag, "escuchar")
    tocar(pag, [[60]])  # mientras suena, lo que toques no cuenta
    acordes, tiempos = sonado()
    assert acordes == pasos(1, 1, [0, 1], "fuga", "m"), acordes
    assert abs((tiempos[-1] - tiempos[0]) - 3 * 60 / 76) < 0.02, tiempos  # del 2.º octavo al último
    expect(mensaje).to_contain_text("Toca cuando quieras")
    # Lento, al tempo de estudio; y parar a mitad.
    menu(1, "Escuchar lento")
    _, tiempos = sonado()
    assert abs((tiempos[-1] - tiempos[0]) - 3 * 60 / 46) < 0.02, tiempos
    boton.click()
    expect(boton).to_have_text("Parar")
    pag.wait_for_timeout(600)
    boton.click()
    expect(boton).to_have_text("Escuchar")
    pag.evaluate("sonidos.splice(0)")
    pag.wait_for_timeout(400)
    assert pag.evaluate("sonidos.length") == 0
    # El avance de la práctica no se pierde.
    tocar(pag, pasos(1, 1, [0, 1], "fuga", "m"))
    expect(mensaje).to_have_text("Compás 2")
    boton.click()
    expect(mensaje).to_contain_text("Escuchando")
    boton.click()
    expect(mensaje).to_have_text("Compás 2")
    # Con metrónomo, empezar a tocar calla la escucha y al revés.
    pag.locator("#estudio").get_by_text("Metrónomo", exact=True).click()
    foto(pag, "escuchar-metronomo")
    boton.click()
    zona.locator(".p-tocar").click()
    expect(boton).to_have_text("Escuchar")
    expect(mensaje).to_contain_text("Entrada")
    boton.click()
    expect(zona.locator(".p-tocar")).to_have_text("Empezar")
    expect(mensaje).to_contain_text("Escuchando")
    pag.click("nav a[href='#hoy']")  # al salir se calla
    pag.evaluate("sonidos.splice(0)")
    pag.wait_for_timeout(400)
    assert pag.evaluate("sonidos.length") == 0


def propias():
    """Partituras del usuario: añadir, estudiar, recordar, reemplazar, errores y eliminar."""
    pag = abrir(CON_PERMISO, pantalla="piezas")
    pag.evaluate("simulado.enchufar()")
    campo, aviso = pag.locator("#anadir-partitura"), pag.locator("#aviso-partituras")
    def subir(nombre, datos): campo.set_input_files({"name": nombre, "mimeType": "application/octet-stream", "buffer": datos})
    # Piano con una parte de canto delante, 19 compases y empezando en anacrusa.
    nota = lambda paso, octava, pent, dura: f"<note><pitch><step>{paso}</step><octave>{octava}</octave></pitch><duration>{dura}</duration><voice>{pent}</voice><type>{'quarter' if dura == 1 else 'whole'}</type><staff>{pent}</staff></note>"
    def compas(i):
        dura = 1 if i == 0 else 4
        atributos = "<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number='1'><sign>G</sign><line>2</line></clef><clef number='2'><sign>F</sign><line>4</line></clef></attributes>" if i == 0 else ""
        return f"<measure number='{i}'>{atributos}{nota('CDEFGAB'[i % 7], 5, 1, dura)}<backup><duration>{dura}</duration></backup>{nota('CDEFGAB'[i % 7], 3, 2, dura)}</measure>"
    canto = "".join(f"<measure number='{i}'><note><rest/><duration>{1 if i == 0 else 4}</duration></note></measure>" for i in range(19))
    xml = ("<?xml version='1.0' encoding='UTF-8'?><score-partwise version='4.0'><work><work-title>Canción &lt;b&gt;mía&lt;/b&gt;</work-title></work>"
           "<identification><creator type='composer'>Alguien</creator></identification><part-list><score-part id='P1'><part-name>Voz</part-name></score-part>"
           f"<score-part id='P2'><part-name>Piano</part-name></score-part></part-list><part id='P1'>{canto}</part><part id='P2'>{''.join(map(compas, range(19)))}</part></score-partwise>")
    memoria = io.BytesIO()
    with zipfile.ZipFile(memoria, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("META-INF/container.xml", "<container><rootfiles><rootfile full-path='obra.xml'/></rootfiles></container>")
        z.writestr("obra.xml", xml)
    for nombre, texto in (("a.pdf", "Un PDF es solo la imagen"), ("a.mid", "Un MIDI no trae"), ("a.mscz", "archivo de MuseScore"), ("a.xml", "No es un archivo MusicXML")):
        subir(nombre, b"hola")
        expect(aviso).to_contain_text(texto)
    subir("comprada.mxl", memoria.getvalue())
    expect(aviso).to_have_text("«Canción <b>mía</b>» ya está en Mis partituras, al final de la lista.")
    subir("comprada.musicxml", xml.encode("utf-16"))  # la misma, sin comprimir: reemplaza
    expect(pag.locator(".obra")).to_have_count(7)
    ficha = pag.locator(".obra", has_text="Canción")
    ficha.get_by_role("button", name="Añadir a mi plan").click()
    pag.reload()
    pag.evaluate("simulado.enchufar()")
    ficha.get_by_role("button", name="Estudiar").click()
    pag.wait_for_selector("#piezas svg")
    expect(pag.locator("#fragmento option")).to_have_count(3)  # 1–8, 9–19 y otros compases
    foto(pag, "propia")
    for valor, (desde, hasta) in (("0", (1, 8)), ("1", (9, 19))):
        pag.select_option("#fragmento", valor)
        pag.locator("#estudio").get_by_text("Juntas", exact=True).click()
        tocar(pag, [[48 + x, 72 + x] for x in ([0, 2, 4, 5, 7, 9, 11][(i - 1) % 7] for i in range(desde, hasta + 1))])
        responder(pag, "Suelto")
        expect(pag.locator("#piezas .p-mensaje")).to_contain_text(f"A la primera: {hasta - desde + 1} de {hasta - desde + 1}.")
    pag.click("#biblioteca-volver")
    ficha.get_by_role("button", name="Eliminar").click()
    ficha.get_by_role("button", name="¿Eliminar la partitura?").click()
    expect(pag.locator(".obra")).to_have_count(6)
    for pantalla in ("hoy", "progreso"):  # el historial de una partitura eliminada no estorba
        pag.click(f"nav a[href='#{pantalla}']")
        pag.reload()
        expect(pag.locator(f"#{pantalla}")).to_be_visible()
    expect(pag.locator("#resumen-hoy")).to_contain_text("Suelto en 2 de 2")


SECCIONES = {
    "propias": propias,
    "biblioteca": biblioteca,
    **{x: (lambda x=x: obra(x)) for x in ("fuga", "k545", "liebestraum", "clair", "arabesque")},
    "hoy": hoy,
    "tecnica": tecnica, "niveles-a": lambda: niveles(0), "niveles-b": lambda: niveles(1),
    "metronomo": metronomo, "progreso": progreso,
    "compas": compas,
    "versiones": versiones, "escuchar": escuchar,
    "conexion": conexion, "partitura": partitura, "espera": espera, "guia": guia, "suelta": suelta, "tension": tension,
    "izquierda": lambda: fragmentos("Izquierda", [1]),
    "derecha": lambda: fragmentos("Derecha", [0]),
    "juntas": lambda: fragmentos("Juntas", [0, 1]),
}

with sync_playwright() as p:
    nav = p.chromium.launch()
    for nombre in sys.argv[1:] or SECCIONES:
        SECCIONES[nombre]()
        assert not errores, errores
        print(nombre, "correcto")
    nav.close()
