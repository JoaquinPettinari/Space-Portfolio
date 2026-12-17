# Pulsación lateral de la radio

[Antes desde la derecha](before.png) · [Derecha](right.png) · [Frente](front.png) · [Izquierda](left.png)

El guante pivota alrededor del centro de la tecla durante la aproximación, la
pulsación y la retirada. Al alcanzar la radio desde la derecha, la mano se
inclina para dejar pasar los dedos recogidos bajo las demás teclas. La
muñeca compensa el giro del puño sin alterar la trayectoria del índice.
Se reutilizan el modelo, las animaciones y los materiales existentes.

## Comprobación de la geometría

`npm test -- src/game/world/handSleeve.test.ts src/game/world/handInteractionModel.test.ts`

La prueba carga el GLB real y coloca la radio con la escala y orientación del
juego. Para cada botón mide el contacto a los 0,50, 0,54, 0,58, 0,70 y 0,72 s.
La cámara se desplaza 80 cm a ambos lados del eje y vuelve al punto inicial
con el mismo tiempo de animación. Se comprueban el giro del puño y la mano,
el recorrido de 18 mm y la distancia entre la yema y el centro de la tecla
con una tolerancia de 0,5 mm. Durante la pulsación máxima se comprueba que los
vértices del guante no entren en las cajas de las teclas vecinas desde los lados.

## Comprobación en el juego

Chromium en desarrollo, 1440 × 810, DPR 1. Se entró por la puerta de la
tripulación y se caminó hasta la radio. Se usó el mouse para apuntar a
Play / pausa y se pulsó E tres veces en cada posición, con captura en la
primera pulsación. Las nueve acciones se completaron sin errores de consola
ni excepciones. Se comprobó la separación entre los marcadores de la yema
y la tecla durante el contacto. En los nueve casos quedó por debajo de 0,001 mm.

| Vista     | Posición final aproximada (X, Z) | Antes, ms por cuadro | Después, ms por cuadro |
| --------- | -------------------------------- | -------------------- | ---------------------- |
| Derecha   | 2,31 / 0,67                      | 41,2 / 44,7 / 41,2   | 36,9 / 38,6 / 36,6     |
| Frente    | 3,41 / 0,59                      | 34,3 / 36,0 / 38,3   | 35,2 / 35,8 / 36,6     |
| Izquierda | 3,82 / 0,58                      | Sin muestra          | 36,4 / 37,7 / 36,2     |

Los valores son el elemento central superior de los tiempos ordenados de
cada pulsación entre 0,03 y 0,98 s. Son muestras cortas. La posición exacta
de llegada cambia con el movimiento y también la cantidad de escena visible.
En la primera pasada el destino de la izquierda quedaba detrás del mueble.
Se repitió el recorrido con un destino accesible. No se atribuye la variación
de tiempos únicamente al ajuste de la mano.
