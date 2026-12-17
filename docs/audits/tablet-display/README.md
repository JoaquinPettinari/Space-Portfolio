# Tablet de misiones

- [Puente antes del cambio](before.png) y [puente con el nuevo diseño](bridge.png).
- [Entrada con la verificación pendiente](arrival.png) y [vista vertical](portrait.png).

La referencia es [Guantes y tablet](../../referencias/interfaz/guantes-y-tablet.png).
La pantalla mantiene las cinco misiones y muestra datos de la sesión en lugar
de valores ambientales simulados. A 430 × 860 se conserva el mapa, el avance y
el próximo destino, ocultando la columna secundaria.

## Medición en Chromium

Se usó la misma ventana de 1440 × 810 con escala 1. Para repetir el recorrido,
levantar la tablet con T al aparecer los controles en la entrada. Bajarla,
verificar la credencial, cruzar al puente, consultar la mesa táctica y volver
a levantar la tablet mirando hacia la consola central. La segunda captura
corresponde al archivo como objetivo pendiente. Los contadores se leen de
`window.__GAME_DEBUG__.snapshot()` en desarrollo con la tablet arriba.

| Vista   | Llamadas de dibujo antes / después | Triángulos antes / después | Texturas antes / después |
| ------- | ---------------------------------: | -------------------------: | -----------------------: |
| Entrada |                          518 / 501 |      2 263 868 / 2 255 872 |                223 / 224 |
| Puente  |                          237 / 220 |      1 256 113 / 1 248 117 |                225 / 225 |

También se probó invertir la animación con T, caminar con la tablet levantada,
bajarla con Escape y volver a pausar para liberar el cursor. Al reanudar se
recuperó la captura nativa. El recorrido terminó sin errores de consola ni
excepciones. Chromium mostró avisos de API obsoletas y precisión de shaders.

Son mediciones puntuales, sensibles al encuadre y a la carga de recursos. No
miden los FPS sostenidos. La nueva textura SVG de 1152 × 192 se comparte entre
las cuatro caras del marco. Las luces y las animaciones de Blender se conservan.
