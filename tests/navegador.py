"""Prueba la interfaz en Chromium con un piano simulado."""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright, expect

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CAPTURA = sys.argv[1] if len(sys.argv) > 1 else None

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

    def abrir(previo=SIMULADOR, ancho=1205, alto=753):
        pag = nav.new_page(viewport={"width": ancho, "height": alto})
        pag.set_default_timeout(5000)
        pag.on("pageerror", lambda e: errores.append(str(e)))
        pag.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
        pag.add_init_script(previo)
        pag.goto(URL)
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
    expect(pag.locator("#conectar")).to_be_hidden()
    pag.evaluate("[[60,70],[49,45],[65,64]].forEach(([n,f]) => simulado.enviar(0x90,n,f)); simulado.enviar(0xfe)")
    expect(pag.locator("#ahora")).to_have_text("Do♯3  Do4  Fa4")
    expect(pag.locator(".pulsada")).to_have_count(3)
    expect(pag.locator("#fuerza-numero")).to_have_text("64")
    pag.evaluate("simulado.enviar(0xb0,64,127)")
    expect(pag.locator("#pedal")).to_have_text("Pisado")
    if CAPTURA: pag.screenshot(path=CAPTURA)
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

    nav.close()
    assert not errores, errores
print("Interfaz: todo correcto")
