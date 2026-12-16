# Traje presurizado y techo del puente

| Antes                                               | Después                                   |
| --------------------------------------------------- | ----------------------------------------- |
| ![Puño anterior en Blender](traje-anterior.png)     | ![Puño presurizado en Blender](traje.png) |
| ![Vigas anteriores en Chromium](techo-anterior.png) | ![Vigas en flecha en Chromium](techo.png) |

Los renders del traje usan el cuadro 59 de la escena de credencial en Blender.
La [tablet](tablet.png), la [radio](radio.png), la [credencial](credencial.png)
y el [puente](puente.png) son capturas de la aplicación.

## Fuentes y exportación

El modelo de manos parte de `astronaut-hands-cuff-finish.blend`. La manga
ensancha el antebrazo, las puntadas se proyectan sobre la tela y el cierre
combina metal, goma y una banda naranja. Se mantiene el esqueleto y la
animación de los dedos. El nuevo GLB pesa 329.872 bytes más que el anterior.
La suma de triángulos de todas las instancias pasa de 363.072 a 375.360.
La aplicación monta solo el gesto activo.

El techo parte de la escena de revisión, con el puente como contexto.
Se integran cuatro parejas de refuerzos en los once lotes existentes.
No se exportan la nave de referencia, las luces de estudio ni las cámaras.
Se conserva el renderizado a dos caras del techo publicado. El archivo
aumenta 403.064 bytes y la geometría suma 2.624 triángulos. El pase de
profundidad vuelve a dibujar 640 de ellos.

Para regenerar en Blender 5.3 desde la raíz del repositorio, con Blender
disponible en PATH, usar una sesión en segundo plano. Los scripts vuelven
a guardar las copias de trabajo. Guardar antes cualquier edición manual.

```powershell
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/build-pressure-cuffs.py
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/export-hand-interactions.py -- --source docs/assets/astronaut-hands/hand-gestures-pressure.blend --hand-source docs/assets/astronaut-hands/astronaut-hands-pressure.blend --report-dir node_modules/.cache/pressure-export --output node_modules/.cache/pressure-export/hands.glb
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/build-swept-ceiling.py
```

Los archivos de salida son `node_modules/.cache/pressure-export/hands.glb`
y `node_modules/.cache/swept.glb`. Después de revisarlos, los destinos en
`public/models` son `cruz-del-sur-hand-interactions.glb` y
`cruz-del-sur-sculpted-ceiling.glb`, respectivamente.

## Rendimiento en la sala completa

Chromium sobre Intel UHD Graphics y D3D11, 1280 × 720, DPR 1, movimiento
reducido. Se recorrió la sala con la prueba de mesa y se añadió una mirada
al techo desde el pasillo antes de acercarse a la mesa. Los puntos de
observación varían ligeramente con el desplazamiento real. Se informa la
mediana de tres tandas de 150 cuadros por vista de mesa. En el techo se
tomó una sola tanda por recorrido.

| Vista                  | Anterior | Primera pasada | Repetición |
| ---------------------- | -------- | -------------- | ---------- |
| Techo desde la entrada | 25,9 ms  | 25,8 ms        | 23,1 ms    |
| Mesa                   | 22,8 ms  | 23,4 ms        | 23,0 ms    |
| Holograma              | 23,1 ms  | 24,1 ms        | 23,3 ms    |

La primera pasada coincidió parcialmente con el inicio del render de Blender.
Se repitió sin ese proceso. La vista de la mesa conserva 178 llamadas de
dibujo y pasa de 1.089.300 a 1.092.564 triángulos. El techo desde la entrada
varía entre 178 y 186 llamadas en la escena completa según la posición.
Las cifras permiten comparar estas vistas, sin garantizar una tasa de cuadros
en otros equipos ni durante las animaciones de las manos.
