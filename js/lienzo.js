// Lo que se dibuja encima de la partitura: marca, colores, recuadro y menú de un compás.

const capa = (clase) => Object.assign(document.createElement("div"), { className: clase, hidden: true });
const colocar = (capa, { x, y, ancho, alto }) =>
  Object.assign(capa.style, { left: `${x}px`, top: `${y}px`, width: `${ancho}px`, height: `${alto}px` });

export class Lienzo {
  #marca = capa("marca");
  #tramo = capa("tramo");
  #ui;
  #menu;
  #compases = [];
  #pasos = [];
  #elegido = null;
  #fijo = null; // compás recuadrado mientras se repite
  #hayNotas;

  /** hayNotas(compas), repetir(compas), seguir(compas) y escuchar(compas, lento): respuestas del modo activo al menú. */
  constructor(ui, { hayNotas, repetir, seguir, escuchar }) {
    this.#ui = ui;
    this.#menu = ui("menu-compas");
    this.#hayNotas = hayNotas;
    const elegir = (hacer) => () => {
      const { compas } = this.#elegido;
      this.cerrarMenu();
      hacer(compas);
    };
    this.#ui("partitura").addEventListener("click", (e) => this.#elegir(e));
    this.#ui("compas-repetir").addEventListener("click", elegir(repetir));
    this.#ui("compas-seguir").addEventListener("click", elegir(seguir));
    this.#ui("compas-escuchar").addEventListener("click", elegir((compas) => escuchar(compas, false)));
    this.#ui("compas-lento").addEventListener("click", elegir((compas) => escuchar(compas, true)));
    this.#ui("compas-cerrar").addEventListener("click", () => this.cerrarMenu());
    addEventListener("keydown", (e) => { if (e.key === "Escape") this.cerrarMenu(); });
  }

  /** Tras cada dibujo de la partitura. */
  preparar(compases, pasos) {
    this.#compases = compases;
    this.#pasos = pasos;
    this.#ui("partitura").append(this.#tramo, this.#marca);
    this.cerrarMenu();
  }

  /** clase: "bien" | "repasar" */
  colorear(paso, clase) {
    for (const { elemento } of paso.dibujos) elemento.classList.add(clase);
  }

  limpiar(pasos) {
    for (const { dibujos } of pasos)
      for (const { elemento } of dibujos) elemento.classList.remove("bien", "repasar");
  }

  marcar(paso, { duda = false, pausada = false, desplazar = false } = {}) {
    this.#marca.hidden = !paso;
    if (!paso) return;
    this.#marca.classList.toggle("duda", duda);
    this.#marca.classList.toggle("pausada", pausada);
    const base = this.#ui("partitura").getBoundingClientRect();
    const cajas = paso.dibujos.map(({ elemento }) => elemento.getBoundingClientRect());
    const izquierda = Math.min(...cajas.map((c) => c.left)), derecha = Math.max(...cajas.map((c) => c.right));
    const arriba = Math.min(...cajas.map((c) => c.top)), abajo = Math.max(...cajas.map((c) => c.bottom));
    colocar(this.#marca, {
      x: izquierda - base.left - 7, y: arriba - base.top - 8, ancho: derecha - izquierda + 14, alto: abajo - arriba + 16,
    });
    if (desplazar && (arriba < 0 || abajo > innerHeight))
      this.#marca.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  dudar() { this.#marca.classList.add("duda"); }

  /** Recuadra el compás que se repite; null lo quita. */
  recuadrar(compas) {
    this.#fijo = compas;
    this.#pintarTramo();
  }

  cerrarMenu() {
    this.#elegido = null;
    this.#menu.hidden = true;
    this.#pintarTramo();
  }

  #elegir(evento) {
    const base = this.#ui("partitura").getBoundingClientRect();
    const x = evento.clientX - base.left, y = evento.clientY - base.top;
    const lejos = (c) => Math.max(c.y - y, y - (c.y + c.alto), 0);
    const [cerca] = this.#compases.filter((c) => x >= c.x && x <= c.x + c.ancho).sort((a, b) => lejos(a) - lejos(b));
    if (!cerca || lejos(cerca) > 70 || cerca.compas === this.#elegido?.compas) return this.cerrarMenu();
    this.#elegido = cerca;
    const hayNotas = this.#hayNotas(cerca.compas);
    this.#ui("compas-nombre").textContent = hayNotas ? `Compás ${cerca.compas}` : `Compás ${cerca.compas}: aquí no hay notas que seguir`;
    for (const id of ["repetir", "seguir", "escuchar", "lento"]) this.#ui(`compas-${id}`).hidden = !hayNotas;
    this.#menu.hidden = false;
    // Debajo del compás; si no cabe, encima.
    const marco = this.#menu.parentElement.getBoundingClientRect();
    const { offsetWidth: ancho, offsetHeight: alto } = this.#menu;
    const arriba = base.top - marco.top + cerca.y, abajo = arriba + cerca.alto + 26;
    const izquierda = base.left - marco.left + cerca.x + cerca.ancho / 2 - ancho / 2;
    this.#menu.style.left = `${Math.max(8, Math.min(izquierda, marco.width - ancho - 8))}px`;
    this.#menu.style.top = `${abajo + alto + 8 <= marco.height ? abajo : Math.max(8, arriba - alto - 26)}px`;
    this.#pintarTramo();
  }

  #pintarTramo() {
    const compas = this.#elegido?.compas ?? this.#fijo;
    const caja = this.#compases.find((c) => c.compas === compas);
    this.#tramo.hidden = !caja;
    if (!caja) return;
    // Abarca también las notas que salen del pentagrama.
    const base = this.#ui("partitura").getBoundingClientRect().top;
    const notas = this.#pasos.filter((p) => p.compas === compas)
      .flatMap((p) => p.dibujos.map(({ elemento }) => elemento.getBoundingClientRect()));
    const arriba = Math.min(caja.y, ...notas.map((n) => n.top - base)) - 5;
    const abajo = Math.max(caja.y + caja.alto, ...notas.map((n) => n.bottom - base)) + 5;
    colocar(this.#tramo, { x: caja.x, y: arriba, ancho: caja.ancho, alto: abajo - arriba });
  }
}
