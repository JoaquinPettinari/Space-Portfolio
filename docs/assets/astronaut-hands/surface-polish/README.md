# Refinamiento de superficie de las manos

Copia de autoría: `../astronaut-hands-surface-polished.blend`.
Revisión de gestos: `../hand-gestures-surface-review.blend`, enlazada a esa copia.
Los maestros anteriores permanecen intactos. La integración usa la revisión de volumen descrita abajo.

- Compresión suave en articulaciones proximales y pliegues dorsales.
- Relieve textil diferenciado y pliegues asimétricos sutiles en las mangas.
- Sin cambios de topología, huesos, pesos ni acciones; no se modifican los segmentos distales usados para contacto.
- `validation.json` registra desplazamientos y conservación del rig/pesos.
- `gesture-validation.json` valida superficies evaluadas: contacto de radio durante la presión, pinza de tarjeta y transformaciones relativas de tablet/manos.
- Revisadas la tablet renderizada y las fases 1/51/59/101 de radio.

Script de autoría: `scripts/assets/polish-hand-surface.py`, para ejecutar sobre el maestro original. No ejecutar repetidamente sobre el candidato.

El horneado y la integración de la revisión de volumen están completos. No se han medido FPS para esta versión.

## Revisión de volumen

`astronaut-hands-volume-review.blend` aumenta el ancho de palma hasta un 17%,
la profundidad hasta un 24% y el volumen radial proximal de dedos hasta un 20%,
con transiciones hacia muñeca y puntas. `hand-gestures-volume-review.blend`
enlaza esta versión. La validación de contacto está en
`volume-gesture-validation.json`: pinza 1,4936 mm, presión de radio y ambos
gestos de tablet comprobados.

La revisión de volumen ya está integrada en la app. La evidencia actual de
exportación está en `../volume-runtime/`; consultar `../RUNTIME_EXPORT.md`.
