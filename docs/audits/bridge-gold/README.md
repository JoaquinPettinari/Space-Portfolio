# Iluminación dorada del puente

| Vista | Antes                                     | Ahora                                            |
| ----- | ----------------------------------------- | ------------------------------------------------ |
| Techo | ![Luminarias anteriores](before-roof.png) | ![Lentes y rejillas](roof.png)                   |
| Sala  | ![Luz anterior](before-room.png)          | ![Reflejos sobre el piso y los marcos](room.png) |

![Vigas y ventilación desde estribor](cross.png)

La referencia de [sala principal](../../referencias/puente/sala-principal.png)
combina luz dorada longitudinal, metal oscuro y acentos cian. Los nuevos
marcos de ventilación, lamas, cierres y rieles siguen la inclinación de cada
tramo. La luz general usa los dos focos existentes del puente. Se mantuvieron
el color de las guías cian y el de la alarma.

## Archivos y reproducción

El [techo editable](../../assets/ceiling-performance/bridge-gold.blend) tiene
una textura de 640 × 768. Las primeras 64 filas del PNG guardan el perfil
de los difusores, con centro amarillo y borde ámbar. El resto almacena la luz
indirecta sobre la chapa. Los paneles mate y las lentes usan el brillo
precalculado. Las vigas y los biseles conservan sus reflejos dependientes
del ángulo de visión. El [piso editable](../../assets/bridge-deck/bridge-deck-gold.blend)
utiliza las posiciones de las luminarias guardadas en la escena del techo.
Las manchas de luz en el acero son fijas.

Desde la raíz, con Blender 5.3 en PATH, estos comandos regeneran las dos
copias editables y los modelos de la aplicación. Conservar aparte cualquier
cambio manual antes de repetirlos.

```powershell
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/finish-swept-ceiling.py
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/build-bridge-deck.py
Copy-Item node_modules/.cache/bridge-gold.glb public/models/cruz-del-sur-sculpted-ceiling.glb
Copy-Item node_modules/.cache/bridge-deck-gold.glb public/models/cruz-del-sur-bridge-deck.glb
```

## Rendimiento

En Chromium con WebGL a 1440 × 810, DPR 1 y movimiento reducido se recorrió
la sala después de la identificación con la credencial. Desde la entrada se
apuntó a `[0, 3.2, -2.5]` para el techo y a `[0, 1.39, -3.1]` para la sala.
Se usaron tres series de 150 cuadros tras 30 de calentamiento por serie con
`measureFrames`. Los datos son medianas de las tres series de la escena completa.

| Vista |   Antes | Primera versión |   Final | P95 antes | P95 final |
| ----- | ------: | --------------: | ------: | --------: | --------: |
| Techo | 21,1 ms |         23,7 ms | 20,6 ms |   24,4 ms |   24,2 ms |
| Sala  | 24,5 ms |         26,6 ms | 24,4 ms |   27,7 ms |   27,8 ms |

La primera versión calculaba los reflejos de todos los paneles en tiempo
real. La versión final reserva ese cálculo para las piezas de metal visibles.
Las cámaras de los recorridos inicial y final quedaron separadas unos 6,5 cm.
La variación entre muestras impide atribuir una ganancia general de FPS.

El techo pasó de 43 684 a 47 322 triángulos y conservó 11 lotes de dibujo.
La vista de la sala registró 205 texturas y 47 programas en ambas versiones.
Los dos GLB juntos aumentaron 178 860 bytes antes de compresión HTTP.
El recorrido final terminó sin errores de consola ni excepciones. La prueba
`bridgeCeilingLight.test.ts` valida la separación de las regiones de textura
y la reducción y recuperación de brillo con la energía de la nave.
