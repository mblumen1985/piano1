# Piano suelto

App web en español para practicar piano sin tensión. Se abre en Chrome (Android o escritorio) y escucha un piano digital conectado por USB mediante Web MIDI.

**Estado:** Fase 1, paso 1: conexión con el piano.

- Sin instalación, cuentas ni servidores: lo que tocas no sale de tu equipo.
- Sin compilación: HTML, CSS y módulos de JavaScript.

## Probar en local

```sh
python3 -m http.server 8000
```

Abre `http://localhost:8000` en Chrome. Web MIDI exige HTTPS o `localhost`.

## Pruebas

```sh
node --test tests/*.test.mjs      # lógica
python3 tests/navegador.py        # interfaz, con un piano simulado (requiere Playwright)
```
