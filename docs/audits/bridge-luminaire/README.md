# Techo del puente · vigas y luz indirecta

La [referencia de la sala](../../referencias/puente/sala-principal.png) marca
un eje longitudinal cálido, con reflejos sobre las juntas de metal y guías
cian más cortas. En el [puente completo](puente.png) se conserva la silueta de
las vigas en flecha y se añaden seis tramos de luminarias con difusores opalinos.

| Antes                          | Después                                      |
| ------------------------------ | -------------------------------------------- |
| ![Vigas originales](antes.png) | ![Vigas con difusores y reflejos](techo.png) |

## Modelo

El archivo de [Blender](../../assets/ceiling-performance/bridge-luminaire.blend)
incluye el puente para revisar la escala. Solo se exportan los once lotes del
techo. Una imagen de 384 × 384 compartida por seis acabados representa la luz
reflejada sobre la chapa. Su intensidad responde a la energía de la nave.
No se incorporan luces dinámicas ni sombras adicionales.

Para regenerar la copia desde la raíz del proyecto con Blender 5.3 en PATH,
guardar primero cualquier edición manual en otro archivo. El script parte de
`bridge-swept-ribs.blend` y vuelve a escribir `bridge-luminaire.blend`.

```powershell
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/finish-swept-ceiling.py
```

El resultado se guarda en `node_modules/.cache/luminaire.glb`. Su destino en
la app es `public/models/cruz-del-sur-sculpted-ceiling.glb`. Se reconstruyeron
las uniones y las normales antes de eliminar segmentos de bisel por error
cuadrático. Los 771 componentes del GLB exportado tienen volumen positivo.
Esto permite descartar caras posteriores en sólidos cerrados.

| Recurso del techo       |  Anterior |    Actual |
| ----------------------- | --------: | --------: |
| Tamaño del GLB en bytes | 5.304.608 | 1.609.656 |
| Vértices exportados     |   152.310 |    31.050 |
| Triángulos              |    93.868 |    42.754 |
| Lotes de dibujo         |        11 |        11 |

## Rendimiento

Se midieron dos recorridos consecutivos en Chromium con Intel UHD Graphics
(D3D11), 1280 × 720, DPR 1 y movimiento reducido. Primero se cargó la versión
nueva y después el GLB anterior mediante una ruta de Playwright. Se usó el
recorrido de `e2e/table-room-performance.spec.ts` con una vista adicional
al entrar al puente, apuntando a (0, 3,2, −2,5) en coordenadas XYZ.
Cada vista tiene tres tandas de 150 cuadros tras 30 de calentamiento.
Los FPS equivalen a 1000 dividido por la mediana de las tres medianas en ms.

| Vista     | FPS antes | FPS después | p95 antes → después (ms) |
| --------- | --------: | ----------: | -----------------------: |
| Techo     |      42,9 |        47,8 |              28,2 → 27,5 |
| Mesa      |      43,7 |        45,2 |              27,8 → 26,2 |
| Holograma |      43,5 |        46,3 |              27,8 → 25,8 |

Las [mediciones](mediciones.json) incluyen la posición de cámara. Al caminar
hay diferencias de unos 9 cm en la entrada y 5 cm en la mesa. La vista de
entrada varió entre 179 y 181 llamadas de dibujo de la sala completa. Las
vistas de mesa conservaron 178. El p95 indica el tiempo por debajo del cual
se dibujó el 95 % de los cuadros de una tanda. Se muestra la mediana de las
tres tandas. Una medición anterior del control dio 45,0, 47,8 y 47,6 FPS,
respectivamente. La variación entre recorridos impide garantizar una mejora
en todas las posiciones o equipos.
