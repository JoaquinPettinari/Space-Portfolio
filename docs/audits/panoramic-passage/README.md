# Pasillo panorámico

| Antes                                     | Después                         |
| ----------------------------------------- | ------------------------------- |
| ![Pasillo original](antes.png)            | ![Hacia el puente](puente.png)  |
| ![Abertura sobre los estantes](hueco.png) | ![Encuentro cerrado](union.png) |

![Techo de vidrio y luces](techo.png)

![Regreso hacia la cabina](regreso.png)

## Blender

El [módulo editable](../../assets/panoramic-bay/panoramic-bay-v3.blend) parte de
V2. Para reproducirlo desde la raíz del proyecto con Blender 5.3, ejecutar

```sh
blender -b docs/assets/panoramic-bay/panoramic-bay-v2.blend -P scripts/assets/finish-panoramic-bay.py
```

El script guarda V3 y exporta `public/models/cruz-del-sur-panoramic-bay.glb`.
Las luces son superficies emisivas. Se reutilizan nueve materiales, sin luces
dinámicas ni texturas nuevas. Las piezas de la cabina y los remates alrededor
de los estantes son únicos y están fuera del módulo repetido.

## Comprobaciones

Se recorrió el pasillo desde la cabina al puente y de regreso en Chromium
con WebGL, movimiento reducido y resolución de 1440 × 810. Las capturas se
tomaron con controles reales. El muestreo de rendimiento se hizo mirando al
puente desde la entrada, tras 30 cuadros de calentamiento y durante 150 cuadros.
También pasó la prueba con animación normal, bloqueo previo a la identificación
y cruce de regreso con `npm run test:e2e -- e2e/bulkhead.spec.ts -g "credential-controlled"`.
No se registraron excepciones ni errores de consola en los recorridos.

| Métrica                              |    Antes |  Después |
| ------------------------------------ | -------: | -------: |
| Tamaño del GLB en bytes              |  488 176 |  350 092 |
| Triángulos por módulo                |     8304 |     5888 |
| Llamadas de dibujo de toda la escena |      367 |      365 |
| Texturas / programas                 | 233 / 46 | 233 / 46 |
| Tiempo mediano por cuadro            |  40,2 ms |  38,7 ms |
| Percentil 95                         |  49,4 ms |  41,7 ms |

Las paradas con teclado difirieron unos 16 cm en profundidad. Una muestra
por versión sirve para detectar cambios grandes, sin garantizar los mismos
FPS en otra GPU.

El barrido geométrico contó el vidrio como superficie y buscó rayos que
salieran sin tocar el casco. Se revisaron 281 secciones a intervalos de
3,3 cm desde Z = 2,11 m, con 720 direcciones por sección, y 10 080 rayos
oblicuos desde siete posiciones. Tras cerrar las esquinas del umbral no
quedaron fallos en esas muestras. Los tests de `sceneryPerformance`,
`panoramicBayAsset` y `passageLayout` cubren el cristal, la base, el paso
libre, el encuentro con los estantes y el presupuesto de geometría.
