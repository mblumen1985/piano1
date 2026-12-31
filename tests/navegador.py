"""Prueba la interfaz en Chromium con un piano simulado."""
import functools, http.server, pathlib, re, sys, threading
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright, expect

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CAPTURAS = sys.argv[1] if len(sys.argv) > 1 else None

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
simulado.enviar = (...data) => acceso.inputs.get("CASIO USB-MIDI")
  .onmidimessage({ data: Uint8Array.from(data), timeStamp: performance.now() });
"""


class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


servidor = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Silencioso, directory=RAIZ))
threading.Thread(target=servidor.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{servidor.server_port}/"

with sync_playwright() as p:
    nav = p.chromium.launch()
    errores = []

    def abrir(previo=SIMULADOR, ancho=1205, alto=753, pantalla="conexion"):
        pag = nav.new_page(viewport={"width": ancho, "height": alto})
        pag.set_default_timeout(5000)
        pag.on("pageerror", lambda e: errores.append(str(e)))
        pag.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
        pag.add_init_script(previo)
        pag.goto(f"{URL}#{pantalla}")
        return pag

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

    # Vals: fragmentos, manos, zoom, compases propios y memoria entre visitas.
    ctx = nav.new_context(viewport={"width": 1205, "height": 753})
    pag = ctx.new_page()
    pag.set_default_timeout(10000)
    pag.on("pageerror", lambda e: errores.append(str(e)))
    pag.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
    pag.goto(URL)

    def foto(nombre):
        if CAPTURAS: pag.screenshot(path=f"{CAPTURAS}/{nombre}.png", full_page=True)

    def compases():
        """(compases, pentagramas) dibujados, según los id osmd-m<índice>-<pentagrama>."""
        ids = pag.eval_on_selector_all("#partitura [id^=osmd-m]", "e => e.map(x => x.id)")
        pares = [tuple(map(int, m.groups())) for i in ids if (m := re.fullmatch(r"osmd-m(\d+)-(\d+)", i))]
        return sorted({a + 1 for a, _ in pares}), len({b for _, b in pares})

    def altura():
        return pag.locator("#partitura svg").first.bounding_box()["height"]

    pag.wait_for_selector("#partitura svg")
    assert compases() == (list(range(5, 13)), 1), compases()
    foto("izquierda")
    pag.get_by_text("Juntas", exact=True).click()
    assert compases() == (list(range(5, 13)), 2), compases()
    foto("juntas")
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
    foto("final")
    pag.select_option("#fragmento", "otro")
    pag.fill("#desde", "37"); pag.fill("#hasta", "33"); pag.click("#compases button")
    assert compases()[0] == list(range(33, 38)), compases()
    foto("repeticion")
    pag.reload()
    pag.wait_for_selector("#partitura svg")
    assert compases() == (list(range(33, 38)), 2)
    pag.get_by_text("Derecha", exact=True).click()
    pag.select_option("#fragmento", "9")
    foto("trino")
    pag.get_by_text("Izquierda", exact=True).click()
    pag.select_option("#fragmento", "4")
    foto("izquierda-29")
    pag.get_by_text("Juntas", exact=True).click()
    pag.select_option("#fragmento", "7")
    foto("adornos")
    pag.set_viewport_size({"width": 400, "height": 800})
    pag.wait_for_function("""() => document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector("#partitura svg").getBoundingClientRect().right <= innerWidth""")
    foto("estrecha")

    # Modo espera: toca con el piano simulado lo que pide la partitura.
    ctx = nav.new_context(viewport={"width": 1205, "height": 753})
    pag = ctx.new_page()
    pag.set_default_timeout(10000)
    pag.on("pageerror", lambda e: errores.append(str(e)))
    pag.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
    pag.add_init_script("window.PERMISO = 'granted';" + SIMULADOR)
    pag.goto(URL)
    pag.wait_for_selector("#partitura svg")
    mensaje = pag.locator("#mensaje")
    expect(pag.locator("#conecta")).to_be_visible()
    pag.evaluate("simulado.enchufar()")
    expect(pag.locator("#conecta")).to_be_hidden()
    expect(mensaje).to_contain_text("te espera")
    expect(pag.locator("#reiniciar")).to_be_hidden()

    obra = ET.parse(RAIZ / "partituras/vals-del-minuto.musicxml").getroot()

    def pasos(desde, hasta, partes):
        """Alturas MIDI por paso, leídas del MusicXML sin pasar por la app."""
        SEMI = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
        salida = {}
        for parte in [obra.findall("part")[i] for i in partes]:
            div = 1
            for c in parte.findall("measure"):
                num, t, previo = int(c.get("number")), 0, 0
                for e in c:
                    if e.tag == "attributes" and e.find("divisions") is not None: div = int(e.findtext("divisions"))
                    if e.tag == "backup": t -= int(e.findtext("duration"))
                    if e.tag == "forward": t += int(e.findtext("duration"))
                    if e.tag != "note" or e.find("grace") is not None: continue
                    if e.find("chord") is None: previo, t = t, t + int(e.findtext("duration"))
                    p = e.find("pitch")
                    if p is None or any(x.get("type") == "stop" for x in e.findall("tie")): continue
                    if desde <= num <= hasta:
                        midi = 12 * (int(p.findtext("octave")) + 1) + SEMI[p.findtext("step")] + int(p.findtext("alter") or 0)
                        salida.setdefault((num, round(previo / div, 2)), set()).add(midi)
        return [sorted(salida[k]) for k in sorted(salida)]

    def tocar(acordes):
        pag.evaluate("a => a.forEach(c => { c.forEach(n => simulado.enviar(0x90,n,60)); c.forEach(n => simulado.enviar(0x80,n,0)); })", acordes)

    izquierda = pasos(5, 12, [1])
    tocar(izquierda[:4])
    expect(mensaje).to_have_text("Compás 6")
    tocar([[30]])
    expect(pag.locator(".marca")).to_have_class("marca duda")
    foto("espera")
    pag.click("#zoom-mas")  # redibujar no pierde el avance
    expect(mensaje).to_have_text("Compás 6")
    assert pag.locator(".bien").count() > 0
    pag.click("#zoom-menos")
    tocar(izquierda[4:])
    expect(mensaje).to_contain_text(f"A la primera: {len(izquierda) - 1} de {len(izquierda)}. Para repasar: compás 6.")
    expect(pag.locator(".marca")).to_be_hidden()
    foto("espera-fin")
    pag.click("#reiniciar")
    expect(mensaje).to_contain_text("te espera")
    expect(pag.locator(".bien, .repasar")).to_have_count(0)

    # Todos los fragmentos, con cada mano y juntas, se completan sin fallos.
    for etiqueta, partes in (("Izquierda", [1]), ("Derecha", [0]), ("Juntas", [0, 1])):
        pag.get_by_text(etiqueta, exact=True).click()
        for i in range(16):
            pag.select_option("#fragmento", str(i))
            desde, hasta = map(int, re.match(r"(\d+)–(\d+)", pag.locator("#fragmento option:checked").inner_text()).groups())
            acordes = pasos(desde, hasta, partes)
            if desde <= 35 and hasta == 37:
                acordes = pasos(desde, 35, partes) + pasos(37, 37, partes)
            tocar(acordes)
            esperado = f"A la primera: {len(acordes)} de {len(acordes)}." if acordes else "Esta mano descansa"
            expect(mensaje).to_contain_text(esperado)

    # Tocar en la pantalla de conexión no mueve la partitura.
    pag.click("#reiniciar")
    pag.click("nav a[href='#conexion']")
    expect(pag.locator("#conexion")).to_be_visible()
    tocar(acordes[:3])
    pag.click("nav a[href='#vals']")
    expect(mensaje).to_contain_text("te espera")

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
    foto("guia")
    pag.reload()
    assert pag.locator("#resultados").inner_text() == texto
    pag.set_viewport_size({"width": 400, "height": 800})
    assert pag.evaluate("document.documentElement.scrollWidth <= innerWidth")

    nav.close()
    assert not errores, errores
print("Interfaz: todo correcto")
