#!/bin/sh
# Rehace las piezas a partir de los .mxl de PDMX. Uso: herramientas/importar_todas.sh carpeta-con-los-mxl
set -e
cd "$(dirname "$0")/.."
PD="PDMX (zenodo.org/records/15571083), dominio público, CC0."
I="python3 herramientas/importar_pieza.py"
$I "$1/fuga_open.mxl" fuga "Edición Open Well-Tempered Clavier, MuseScore. $PD" --compases 39-69
$I "$1/lieb_a.mxl" liebestraum "Transcripción publicada en MuseScore. $PD Con correcciones." --corregir
$I "$1/clair_b.mxl" clair "Transcripción publicada en MuseScore. $PD Con correcciones." --corregir
$I "$1/arab_b.mxl" arabesque "Transcripción publicada en MuseScore. $PD Con correcciones." --compases 1-107 --corregir
$I "$1/k545_a.mxl" k545 "Transcripción publicada en MuseScore. $PD Con correcciones." --corregir
