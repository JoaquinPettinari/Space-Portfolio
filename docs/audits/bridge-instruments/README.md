# Instrumentos de la sala principal

| Vista              | Antes                                       | Con instrumentos                              |
| ------------------ | ------------------------------------------- | --------------------------------------------- |
| Entrada del puente | ![Puente original](before-room.png)         | ![Puente con luz bajo las consolas](room.png) |
| Estribor           | ![Mesada original](before-starboard.png)    | ![Instrumentos auxiliares](starboard.png)     |
| Proa               | ![Puesto de mando original](before-bow.png) | ![Consola de proa](bow.png)                   |

Las referencias fueron la [sala principal](../../referencias/puente/sala-principal.png),
la [consola central](../../referencias/puente/consola-central.png) y la
[proa panorámica](../../referencias/puente/proa-panoramica.png). Los nuevos
gráficos de órbita, relieve y espectro son decorativos. Las teclas y los
selectores tienen relieve. Las pantallas interactivas, los asientos y las
colisiones conservan su ubicación. Los remates de la mesa quedan por debajo
del cristal de la proyección.

## Blender

El [archivo editable](../../assets/bridge-instruments/bridge-instruments.blend)
incluye el puente de referencia y la colección `CDS / Flight instruments`
con las piezas separadas. Este comando desde la raíz regenera el archivo y
el GLB en Blender 5.3. Guardar cualquier edición manual en una copia aparte.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/build-bridge-instruments.py
```

El script lee las uniones de las siete mesadas en `docs/assets/bridge/layout.json`.
Las sombras de contacto y la luz indirecta están fijas en una textura de
1024 × 768. Si se mueven los equipos hay que ajustar sus huellas de sombra.
El GLB pesa 399 936 bytes, con 3614 triángulos, un material y una llamada de
dibujo. La iluminación de los instrumentos responde a la energía de la nave.

## Comprobaciones

Se recorrió el puente en Chromium con WebGL a 1440 × 810, DPR 1 y movimiento
reducido. Después de pasar por la credencial se caminó desde la entrada hasta
proa por el lado de estribor. Al volver la mirada hacia la mesa se abrió el
diagnóstico con E y se cerró con Escape. La captura del mouse se recuperó y
el recorrido terminó sin excepciones ni errores de consola.

Se usaron `walkTo`, `lookAt` y `measureFrames` de Playwright. En la entrada
se caminó hasta `[0, 1.15]` mirando a `[0, 1.34, -3]` y en proa hasta `[0.05, -5.29]`
mirando a `[0, 1.07, -7.78]`. Cada vista tuvo tres series de 150 cuadros con
30 de calentamiento por serie. Los tiempos son la mediana de las tres series.

| Escena completa | Mediana antes | Mediana después | P95 antes | P95 después | Dibujos antes / después |
| --------------- | ------------: | --------------: | --------: | ----------: | ----------------------: |
| Entrada         |       25,3 ms |         25,1 ms |   31,1 ms |     31,8 ms |               188 / 193 |
| Proa            |       19,3 ms |         18,9 ms |   25,3 ms |     24,2 ms |               124 / 125 |

En la entrada, la posición final varió 8,5 cm en Z y cambió el conjunto de
objetos visibles. En proa la diferencia fue inferior a 5 mm y se dibujaron
exactamente los 3614 triángulos adicionales. Los resultados son comparables
en este equipo, sin garantía de mantener la misma velocidad en otras GPU.
