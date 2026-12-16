# Cruz del Sur · Luz y color

[Arranque](carga.png) · [Tablet](tablet.png) · [Techo](techo.png) · [Pasillo](pasillo.png) · [Estantes](estantes.png) · [Archivo](archivo.png)

## Carga

La imagen de la [nave en órbita](../../referencias/exterior/perfil-exterior.png)
se sirve en JPEG (248 KiB). La misma imagen se reutiliza en la tablet.
El indicador muestra actividad y respeta la preferencia de movimiento reducido.
Los cambios de etapa corresponden al arranque del módulo, la creación del
lienzo WebGL y el montaje del interior para compilar la iluminación. La
compuerta espera la confirmación original de física y renderizado. No hay
porcentajes simulados ni tiempos mínimos de exposición.

## Acabados

El [techo editable](../../assets/ceiling-performance/bridge-optics.blend)
mantiene los once lotes y suma 930 triángulos en abrazaderas y perfiles.
El mapa de 384 × 384 combina reflejos ámbar y turquesa. Las fotos, las hojas
y los libros reutilizan las texturas de los objetos originales para reflejar la
luz de la repisa. Se ajustó la luz existente del pasillo sin sumar focos.

Para regenerar el techo desde la escena de vigas anterior, ejecutar desde
la raíz con Blender 5.3. El script vuelve a escribir la copia de ópticas,
por lo que cualquier edición manual debe guardarse aparte.

```powershell
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/finish-swept-ceiling.py
Copy-Item node_modules/.cache/bridge-optics.glb public/models/cruz-del-sur-sculpted-ceiling.glb
```

## Comparación en Chromium

| Vista    | Anterior                    | Actual                |
| -------- | --------------------------- | --------------------- |
| Tablet   | [Antes](antes-tablet.png)   | [Ahora](tablet.png)   |
| Techo    | [Antes](antes-techo.png)    | [Ahora](techo.png)    |
| Estantes | [Antes](antes-estantes.png) | [Ahora](estantes.png) |
| Archivo  | [Antes](antes-archivo.png)  | [Ahora](archivo.png)  |

Recorrido con teclado y mouse a 1440 × 810. Desde la entrada del puente
se apuntó a (0, 2,8, −3) y se registraron 150 cuadros después de 30 de
calentamiento con `measureFrames`. La mediana pasó de 27 a 25,5 ms y el
percentil 95 de 37,4 a 32,8 ms. Ambas vistas usaron 179 llamadas de dibujo.
La posición exacta varía por el desplazamiento real. Una sola serie por
versión permite detectar cambios grandes, sin garantizar una mejora general
de FPS ni medir el tiempo de descarga.
