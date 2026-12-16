# Acceso al puente y techo de la cabina

El marco cubre los dos alojamientos de las hojas y el canal superior. La junta
móvil cubre la unión central. Los indicadores del dintel conservan los estados
del lector. Las vigas, rejillas y bandas cálidas del techo comparten los
materiales existentes, sin luces adicionales.

| Antes                                        | Después                                |
| -------------------------------------------- | -------------------------------------- |
| ![Vista anterior desde la cabina](antes.png) | ![Marco y junta cerrados](cerrada.png) |

| Guía vista desde el umbral              | Paso al puente                                            |
| --------------------------------------- | --------------------------------------------------------- |
| ![Guía vista desde el umbral](guia.png) | ![Paso al puente tras validar la credencial](abierta.png) |

![Vigas, difusores y ventilación del techo](techo.png)

En Chromium con WebGL a 1440 × 810 se activó la energía, se validó la
credencial y se cruzó el pasillo en ambos sentidos. Sin errores de consola
ni excepciones. Se usó movimiento reducido para comparar las posiciones
finales. La prueba geométrica de `cabinMasterAsset.test.ts` comprueba la
junta cerrada, la apertura parcial, el paso libre y los laterales del carril.
También pasó `npm run test:e2e -- e2e/bulkhead.spec.ts -g "credential-controlled"`
con animación normal. El recorrido verifica el bloqueo antes de acreditar,
el desplazamiento de ambas hojas y el regreso a la cabina.

Medición orientada al techo desde el centro de la cabina, con 30 cuadros
de calentamiento y 150 de muestra por versión.

| Muestra | Mediana | Percentil 95 | Llamadas de dibujo |
| ------- | ------: | -----------: | -----------------: |
| Antes   | 24,3 ms |      32,7 ms |                262 |
| Después | 24,1 ms |      30,5 ms |                262 |

Una medición por versión no permite establecer una mejora de velocidad.
Los dos GLB de cabina suman 3548 triángulos y 246 264 bytes adicionales.
Se mantienen 76 lotes fijos y 12 móviles.
