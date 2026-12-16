# Piso del puente

[Antes](antes.png) · [Placas y mesa](piso.png) · [Entrada](puente.png) · [Lateral](lateral.png)

Se usaron [acceso al puente](../../referencias/puente/acceso-al-puente.png)
y [sala principal](../../referencias/puente/sala-principal.png) como referencia.
Las guías de luz van junto a las rejillas para dejar visibles los travesaños.
El cerco octogonal sigue la base de la mesa. Las sombras de contacto y los
reflejos amplios están pintados en el mapa de luz. Los perfiles sí responden
al movimiento del observador. Si cambia la posición de la mesa o las luces,
hay que regenerar el mapa.

## Reproducción

Desde la raíz, ejecutar con Blender 5.3 en segundo plano y con el proyecto
instalado. El script abre la escena guardada del techo y reemplaza la copia
de trabajo del piso. Guardar aparte cualquier retoque manual antes de repetirlo.

```powershell
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/build-bridge-deck.py
Copy-Item node_modules/.cache/bridge-deck.glb public/models/cruz-del-sur-bridge-deck.glb
```

[Escena editable](../../assets/bridge-deck/bridge-deck.blend). El GLB pesa
1,31 MiB y contiene cuatro mallas con 9558 triángulos en total, incluidas
las placas originales. La escena web usa el mapa de emisión como color de
las placas para evitar calcular la iluminación por píxel en todo el piso.
La vista de materiales de Blender conserva el acabado metálico de autoría.

## Rendimiento

Chromium, Intel UHD Graphics, 1280 × 720, DPR 1, movimiento reducido.
Recorrido con los controles reales de Playwright y las funciones de
`e2e/helpers/game.ts` y `e2e/helpers/performance.ts`. En cada vista se
tomaron tres series con 30 cuadros de calentamiento y 150 medidos. La tabla
muestra la mediana de los tres tiempos medianos, en milisegundos por cuadro.
Los FPS se estiman dividiendo 1000 por ese tiempo. Las posiciones de cámara
varían entre recorridos, lo que también modifica los objetos visibles.
[Mediciones, posiciones y llamadas de dibujo](mediciones.json).

| Vista     | Anterior (ms) | Metal completo (ms) | Final (ms) | FPS antes | FPS final |
| --------- | ------------: | ------------------: | ---------: | --------: | --------: |
| Entrada   |          23,5 |                27,9 |       21,9 |      42,6 |      45,7 |
| Placas    |          25,5 |                38,1 |       21,6 |      39,2 |      46,3 |
| Lateral   |          25,6 |                34,7 |       23,5 |      39,1 |      42,6 |
| Mesa      |          21,8 |                23,3 |       22,1 |      45,9 |      45,2 |
| Holograma |          21,8 |                22,8 |       22,1 |      45,9 |      45,2 |

En la vista de las placas, la cámara final quedó 15 cm más atrás. En mesa
y holograma se mantuvieron las 178 llamadas de dibujo y el percentil 95
de 26,7 y 26,3 ms, respectivamente. Los intentos en que la cámara perdió
la orientación se descartaron. El recorrido final completó las cinco vistas
sin errores de consola. Esta medición cubre fluidez en una GPU, sin medir
tiempo de carga ni memoria de GPU.
