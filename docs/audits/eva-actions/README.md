# Guante EVA para la credencial y la radio

[Primer plano animado](motions.webp) · [Lector en el juego](card.png) · [Radio en el juego](radio.png)

La animación usa el GLB exportado sobre un lector y una botonera simplificados.
Las dos capturas muestran las interacciones reales con E en Chromium.

## Movimiento y contacto

La muñeca gira en relación con el antebrazo. Los dedos libres se cierran en
secuencia y se relajan al retirar la mano. En la credencial, pulgar e índice
sujetan caras opuestas. La tarjeta queda fija al lector mientras se acomoda
el puño. En la radio, el índice acompaña los 18 mm de recorrido de la tecla.
Se mantienen los tiempos de `gestureTiming.json` y la pose estática cuando
se solicita movimiento reducido.

La prueba de geometría controla el contacto de la pinza durante la entrada,
la lectura y la retirada, el recorrido de la yema sobre el botón, la variación
de las rotaciones locales y el presupuesto por mano. El ancho del cierre
se mide entre vértices para que la inclinación del brazo no acorte el resultado.

## Medición en el juego

Chromium en desarrollo, 1440 × 810 y DPR 1. Se repitió la misma ruta con los
dos GLB. Tras presentar la credencial se caminó hasta la posición aproximada
(3, 0.35) del plano XZ y se pulsó cuatro veces Play / pausa. El muestreo del
indicador de rendimiento se limitó a los gestos activos, de 0,05 a 1,46 s
en la identificación y de 0,05 a 0,97 s en la radio.

| Métrica                                       |                  Anterior |                       EVA |
| --------------------------------------------- | ------------------------: | ------------------------: |
| Triángulos por mano sin accesorios de escena  |                    89.476 |                    18.344 |
| Primitivas por mano                           |                         8 |                         4 |
| GLB de las cuatro animaciones en bytes        |                10.863.468 |                 4.011.900 |
| Lector, llamadas de dibujo de la escena       |                       413 |                       409 |
| Lector, triángulos de la escena               |                 2.081.940 |                 2.010.808 |
| Lector, tiempo central de cuadro en ms        |                      41,9 |                      40,5 |
| Radio, llamadas de dibujo al pulsar Play      |                       270 |                       266 |
| Radio, triángulos de la escena al pulsar Play |                 1.543.408 |                 1.472.276 |
| Radio, tiempos centrales por pulsación en ms  | 48,7 / 49,3 / 45,9 / 51,4 | 43,9 / 47,1 / 44,7 / 46,1 |

Se tomó el elemento central superior de los tiempos ordenados. Las muestras
son breves (17–22 cuadros por gesto) y hubo capturas durante el escaneo y
la primera pulsación. Al llegar al lector, el cuadro más largo de la muestra
fue de 1.311 ms antes y 1.229 ms después. El recorrido no permite aislar
la causa de estos picos ni generalizar los resultados a otras GPU.

## Regeneración

Desde la raíz con Blender 5.3. El primer comando recrea la fuente EVA completa
a partir de la biblioteca de presión. Omitirlo si se quiere exportar una edición
manual de `hand-gestures-eva.blend`.

```powershell
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/build-tablet-grip.py
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/export-hand-interactions.py -- --source docs/assets/astronaut-hands/hand-gestures-eva.blend --hand-source docs/assets/astronaut-hands/astronaut-hands-pressure.blend --report-dir node_modules/.cache/gesture/export
node docs/assets/astronaut-hands/validate-runtime-export.mjs public/models/cruz-del-sur-hand-interactions.glb node_modules/.cache/gesture/export/validate.json
npm test -- src/game/world/handInteractionModel.test.ts src/game/world/handSleeve.test.ts src/game/world/identification.test.ts
```
