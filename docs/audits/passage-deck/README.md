# Piso del pasillo panorámico

| Piso V3             | Piso V4              |
| ------------------- | -------------------- |
| ![Antes](antes.png) | ![Después](piso.png) |

![Rejillas, marcas y reflejos de las guías](rejilla.png)

![Vista hacia la cabina](regreso.png)

## Modelo y materiales

La referencia principal es [Transición al puente](../../referencias/interior/transicion-al-puente.png).
Cada tramo combina una placa ciega, una rejilla central y cuatro laterales.
Las barras tienen relieve y las aberturas dejan ver el fondo de la bandeja.
Las guías cian y los remates ámbar usan materiales emisivos.

El [archivo editable](../../assets/panoramic-bay/panoramic-bay-v4.blend)
conserva las piezas por separado. Para regenerarlo desde la raíz del proyecto
y exportar el GLB que carga la app, usar Blender 5.3.

```sh
blender -b docs/assets/panoramic-bay/panoramic-bay-v3.blend -P scripts/assets/finish-passage-deck.py
```

El acero combina el mapa de entorno de la cabina con una textura de 768 × 512
que contiene las marcas, el cepillado y la luz indirecta de las guías.
El brillo cambia según el ángulo de la cámara. Los reflejos representan la
iluminación de la nave y no incluyen réplicas en tiempo real de los objetos.

## Comprobaciones

Un barrido vertical sobre los tres módulos cubrió el piso cada centímetro,
más las dos juntas exactas y puntos a 0,1 mm de cada lado. Los 195 272 rayos
encontraron superficie. Las alturas visibles quedaron entre −31 mm y +7 mm.
El plano de colisión sigue en Y = 0.

Se recorrió la escena en Chromium con WebGL a 1440 × 810 y DPR 1, con
movimiento reducido y controles de teclado y mouse. Se midió mirando al piso
hacia el puente desde la entrada. Cada versión tuvo tres series de 150 cuadros
precedidas por 30 cuadros de calentamiento. La tabla resume la mediana de las
tres series. El tiempo y las llamadas de dibujo corresponden a la escena completa.

| Métrica               |       V3 |       V4 |
| --------------------- | -------: | -------: |
| Mediana por cuadro    |  46,7 ms |  45,9 ms |
| Percentil 95          |  54,6 ms |  53,1 ms |
| Llamadas de dibujo    |      363 |      361 |
| Texturas / programas  | 232 / 46 | 233 / 47 |
| Triángulos por módulo |     5888 |     6458 |
| GLB en bytes          |  350 092 |  493 772 |

La primera prueba de V4 dio 54,8 ms por cuadro. Se adelantó el dibujo de
las placas y se eliminó una superficie que duplicaba la bandeja. Las tres
medianas finales fueron 46,7, 45,8 y 45,9 ms frente a 46,3, 46,8 y 46,7 ms en V3.
Las posiciones de la cámara difirieron 5,6 cm en profundidad. No se detectó
una caída de rendimiento en esta vista. El resultado puede variar en otras GPU.
