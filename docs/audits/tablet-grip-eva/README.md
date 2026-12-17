# Guantes de la tablet

[Antes](before.png) · [Puente](bridge.png) · [Vista vertical](portrait.png) · [Referencia](../../referencias/interfaz/guantes-y-tablet.png)

Los pulgares apoyan sobre el bisel y los demás dedos rodean la carcasa.
La muñeca izquierda lleva el visor y la derecha lleva un cierre estriado.
El traje combina tejido marfil, costuras, una franja naranja y un aro de presión.
Las dos manos conservan su pose relativa durante la subida y la bajada.
El movimiento viene de la animación original del conjunto.

## Medición local

Chromium con WebGL en desarrollo, 1440 × 810, DPR 1. Se compararon el GLB
anterior y el nuevo en la misma versión de la app. Tras usar la credencial,
se avanzó hasta el puente, cerca de (0, 1.25) en el plano XZ, mirando hacia
(0, 1.7, -7.8). Con movimiento reducido y la tablet abierta, se dejó estabilizar
la escena 2,5 s y se tomaron tres series consecutivas de 150 cuadros del
indicador de rendimiento. Los contadores de las capturas son instantáneos.

| Métrica                               |              Antes | Con los guantes nuevos |
| ------------------------------------- | -----------------: | ---------------------: |
| Medianas por serie (ms)               | 32,4 / 32,9 / 32,4 |     32,4 / 32,1 / 32,8 |
| Percentil 95 por serie (ms)           | 41,8 / 41,9 / 41,7 |     41,4 / 42,4 / 39,5 |
| Llamadas de dibujo de la escena       |                244 |                    236 |
| Triángulos de la escena               |          1.457.192 |              1.317.172 |
| Primitivas de ambas manos             |                 16 |                      8 |
| Triángulos de ambas manos             |            178.948 |                 38.928 |
| GLB completo de interacciones (bytes) |         17.115.852 |             10.863.468 |

La mediana de las tres medianas se mantuvo en 32,4 ms. Las cifras describen
esta vista y este equipo. No miden la carga inicial ni la memoria de GPU.
Se comprobó también la apertura y el cierre con T con animaciones normales,
el recorrido desde la credencial y el encuadre a 430 × 860. En vertical los
bordes de las mangas quedan fuera del cuadro.

## Regeneración

Desde la raíz con Blender 5.3. El primer comando reconstruye
`hand-gestures-eva.blend` desde `hand-gestures-pressure.blend`. Para conservar
retoques manuales en la versión EVA, ejecutar solo la exportación y las pruebas.

```powershell
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/build-tablet-grip.py
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/export-hand-interactions.py -- --source docs/assets/astronaut-hands/hand-gestures-eva.blend --hand-source docs/assets/astronaut-hands/astronaut-hands-pressure.blend --report-dir node_modules/.cache/grip/export
node docs/assets/astronaut-hands/validate-runtime-export.mjs public/models/cruz-del-sur-hand-interactions.glb node_modules/.cache/grip/export/validate.json
npm test -- src/game/world/handInteractionModel.test.ts --testTimeout=30000
```

La prueba mide el contacto de los diez dedos sobre los triángulos de la
carcasa con una tolerancia de 4 mm. También controla el tamaño de las
muñecas, los colores del tejido, la geometría de ambos guantes y la
continuidad entre los clips de subida y bajada.
