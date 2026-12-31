"""Prueba la interfaz en Chromium con un piano simulado."""
import functools, http.server, pathlib, re, sys, threading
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

    nav.close()
    assert not errores, errores
print("Interfaz: todo correcto")
