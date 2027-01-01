# Piano suelto

App web en español para practicar piano sin tensión. Se abre en Chrome (Android o escritorio) y escucha un piano digital conectado por USB mediante Web MIDI.

**Estado:** seis piezas, partituras propias guardadas en el dispositivo, plan del día y técnica por niveles (soltar, correr, saltar): ejercicios de mano suelta, chequeo de tensión, metrónomo con análisis del ritmo, progreso con copia de respaldo, conexión con el piano, partitura del Vals Op. 64 n.º 1 por fragmentos y manos separadas, modo espera (la partitura avanza contigo) y escucha de un compás o fragmento, a tempo o lento.

- Sin instalación, cuentas ni servidores: lo que tocas no sale de tu equipo.
- Sin compilación: HTML, CSS y módulos de JavaScript.

## Probar en local

```sh
python3 -m http.server 8000
```

Abre `http://localhost:8000` en Chrome. Web MIDI exige HTTPS o `localhost`.

## Publicar

Tras cambiar cualquier archivo de `js/`, `css/` o `partituras/`:

```sh
python3 herramientas/versionar.py
```

## Pruebas

```sh
node --test tests/*.test.mjs      # lógica
python3 tests/navegador.py        # interfaz, con un piano simulado (requiere Playwright)
```

## Créditos

- **Partitura:** Fryderyk Chopin, Vals Op. 64 n.º 1. Edición digital de [The Fryderyk Chopin Institute](https://github.com/pl-wnifc/humdrum-chopin-first-editions), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es), a partir de la primera edición de París (Brandus). Los cambios están en `herramientas/convertir_vals.py`.
- **Fuga BWV 847, K. 545, Liebestraum n.º 3, Claro de luna y Arabesque n.º 1:** transcripciones de dominio público (CC0) de la colección [PDMX](https://zenodo.org/records/15571083). La fuga es la edición [Open Well-Tempered Clavier](https://welltemperedclavier.org). Las correcciones, con su motivo, están en `herramientas/correcciones.json`.
- **Dibujo de la partitura:** [OpenSheetMusicDisplay](https://opensheetmusicdisplay.org) 3.0.0, BSD-3-Clause.
