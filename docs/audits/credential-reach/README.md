# Credencial desde distintos ángulos

[Antes desde la izquierda](before.png) · [Izquierda](left.png) · [Frente](front.png) · [Derecha](right.png)

El lector está en X = 2 m. La cámara encuadra el panel de la misma forma en
los tres casos. El brazo conserva el ángulo desde el que se pulsó E. El
antebrazo puede girar más que la mano, con compensación en la muñeca para
que la pinza no resbale. El extremo de la manga se ajusta al encuadre.

## Comprobación en el juego

Chromium en desarrollo, 1440 × 810 y DPR 1. En cada recorrido se restauró la
energía, se caminó al lector, se apuntó al panel y se pulsó E. Se comprobó la
distancia al lector durante el apoyo, el estado de acceso concedido y la
recuperación del bloqueo del puntero al salir de la terminal. No se registraron
excepciones ni errores de consola. Las coordenadas son las de la cámara justo
antes de entrar en la terminal.

| Entrada            |    X / Z (m) | Cuadros | Tiempo central (ms) | Máximo (ms) | Llamadas de dibujo de la escena en el cuadro central |
| ------------------ | -----------: | ------: | ------------------: | ----------: | ---------------------------------------------------: |
| Izquierda anterior | 0,76 / 13,54 |      17 |                52,4 |      1534,5 |                                                  408 |
| Izquierda actual   | 0,82 / 13,46 |      16 |                45,8 |      1153,4 |                                                  409 |
| Frente             | 2,09 / 13,71 |      36 |                36,2 |        99,1 |                                                  408 |
| Derecha            | 2,51 / 13,31 |      21 |                57,8 |       153,9 |                                                  408 |

Se tomó el elemento central superior de los tiempos de cuadro ordenados
entre 0,05 y 1,46 s del gesto. Hubo una captura en cada recorrido. La primera
lectura de cada serie tuvo un pico al llegar al apoyo. Las muestras son cortas
y no aíslan la causa del pico ni establecen una diferencia sostenida de FPS.

## Costo de animación

Se compararon en Node el muestreo original con el GLB anterior y el nuevo
con su GLB, sin renderizado. Se alternaron 11 tandas de 5.000 poses por
versión tras 4.000 de calentamiento, avanzando a pasos de 1/60 s y cambiando
el ángulo cada 92 poses. Con Vitest en curso, la diferencia entre medianas
fue de 3,87 µs por pose. Terminadas las demás tareas, el tiempo pasó de
15,21 a 17,18 µs por pose, unos 0,002 ms adicionales en cada cuadro del gesto.
La medición cubre el cálculo de la pose en CPU y excluye el trabajo de la GPU.

La credencial con el guante conserva 18.720 triángulos y 6 primitivas. El GLB
compartido pasó de 4.011.900 a 3.829.220 bytes. La prueba de
`handInteractionModel.test.ts` comprueba la pinza sobre la geometría exportada,
el apoyo plano de la tarjeta, el final de la manga fuera del cuadro, la
reentrada y el movimiento reducido en formato horizontal y vertical.

[Regeneración y validación del modelo en Blender](../eva-actions/README.md#regeneración)

## Primera lectura

[Contacto en el lector](first-contact.png) · [Acceso concedido](verified.png)

Chromium en desarrollo, 1440 × 810, DPR 1, sin capturas durante la medición.
Se abrió el juego desde cero, se restauró la energía y se caminó hasta
X ≈ 0,85 y Z ≈ 13,4 antes de apuntar al lector y pulsar E. Se repitió el
recorrido en otra página del mismo proceso de Chromium. El primer recorrido
de cada versión comenzó con un navegador nuevo y sin abrir la tablet.

Se registró `performance().frameMs` en cada cuadro con gesto activo y se
observó WebGL desde el navegador. Antes, la primera aparición aumentaba los
programas de 47 a 48. Tras `linkProgram`, la consulta `getProgramInfoLog`
bloqueó el hilo principal durante 1.016 ms. El reloj del gesto limita el avance
al primer contacto para evitar saltarlo, por eso el indicador mostraba el
pico a los 0,5 s aunque la espera empezaba al aparecer el guante.

`PrepareCredential` incluye los materiales compartidos en la preparación de
luces y en el único dibujo oculto de `InteriorReady`. En otra prueba con
traza de GPU, Chromium aún tardó 278 ms en pintar la interfaz 2D. Al aislar
los estilos del lector, los fondos superpuestos y las sombras difuminadas
resultaron costosos al primer uso. El panel ahora usa bordes y un fondo
WebP de 96 × 96 (1.202 bytes) con sus tres degradados originales. El barrido
mantiene la animación de posición y opacidad.

| Lectura             | Cuadros del gesto | Tiempo central (ms) | Máximo (ms) | Desde E hasta la mano (ms) | Programas nuevos |
| ------------------- | ----------------: | ------------------: | ----------: | -------------------------: | ---------------: |
| Primera anterior    |                25 |                32,6 |     1.158,4 |                      1.962 |                1 |
| Primera actual      |                45 |                35,1 |       100,4 |                        826 |                0 |
| Repetición anterior |                42 |                36,0 |       101,0 |                        891 |                1 |
| Repetición actual   |                44 |                34,0 |       115,4 |                        888 |                0 |

Los cuatro recorridos dieron 408 llamadas de dibujo como valor central.
La primera lectura actual llegó a pantalla sin crear programas ni subir
las geometrías del guante por primera vez. La preparación adelanta el uso
de esas geometrías y de una textura a la carga oculta del interior.
Los datos son muestras cortas y no prueban FPS idénticos en todas las GPU
ni miden por separado la duración de la carga inicial.

Para comprobar el acceso desde el juego, ejecutar
`npm run test:e2e -- e2e/identity.spec.ts`. Esta prueba abre la tablet antes
del lector y comprueba que la cantidad de programas no crezca durante el
gesto, el contacto antes de verificar, el acceso y el retorno al recorrido.
