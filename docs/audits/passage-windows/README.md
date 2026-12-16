# Ventanas del pasillo panorámico

| Laterales V4        | Laterales V5          |
| ------------------- | --------------------- |
| ![Antes](antes.png) | ![Después](casco.png) |

![Vista oblicua del ventanal y el casco](lateral.png)

![Los tres módulos en dirección al puente](pasillo.png)

## Construcción

Las referencias son [Transición al puente](../../referencias/interior/transicion-al-puente.png)
y [Pasillo lateral](../../referencias/interior/pasillo-lateral.png). Las placas
inclinadas, las cubiertas con relieve y las balizas quedan fuera del vidrio.
Las esquinas biseladas y las tapas de los montantes están del lado de la cabina.
El [modelo V5](../../assets/panoramic-bay/panoramic-bay-v5.blend) conserva las
piezas editables y el piso y el techo de V4.

Desde la raíz del proyecto, este comando regenera V5 y el GLB de la aplicación con Blender 5.3.

```sh
blender -b docs/assets/panoramic-bay/panoramic-bay-v4.blend -P scripts/assets/finish-passage-windows.py
```

El cristal lateral usa una sola superficie de doble cara. El color de los
vértices da un tinte frío a las juntas y simula una línea de luz cálida.
La opacidad a la altura de los ojos queda por debajo del 3 %. Los reflejos
son fijos. Los marcos y el blindaje comparten una textura de 768 × 512 con
ocho zonas para metal, ranuras, fijaciones y marcas de servicio. Las balizas
reutilizan el difusor ámbar sin sumar fuentes de luz ni sombras dinámicas.

## Verificación

En Chromium se completó el acceso con la credencial y se recorrió el pasillo
en ambos sentidos con teclado y mouse. Se revisaron las dos bandas de ventanas
desde el centro y en diagonal. El barrido de la sección desde el eje del
pasillo a 1,70 m de altura encontró superficie en los 202 320 rayos transversales
y los 10 080 oblicuos, contando el cristal como cierre. El test del GLB comprueba
el orden de las superficies, la opacidad interpolada y la vista libre a través
del cristal en ambos lados de los tres módulos.

Se midió la escena completa con WebGL a 1440 × 810, DPR 1 y movimiento reducido.
Desde el módulo central se apuntó al casco derecho en (2,65, 0,38, 7,50).
Cada dato de tiempo resume la mediana de tres series de 150 cuadros,
con 30 cuadros de calentamiento antes de cada serie.

| Métrica                           |       V4 |       V5 |
| --------------------------------- | -------: | -------: |
| Mediana por cuadro                |  30,5 ms |  26,7 ms |
| Percentil 95                      |  37,5 ms |  31,8 ms |
| Llamadas de dibujo de la escena   |      131 |      134 |
| Texturas / programas de la escena | 233 / 47 | 234 / 47 |
| Lotes del pasillo                 |        9 |        9 |
| Triángulos por módulo             |     6458 |     7550 |
| GLB en bytes                      |  493 772 |  656 560 |

Las medianas individuales fueron 30,0 / 30,5 / 30,6 ms en V4 y
27,2 / 26,2 / 26,7 ms en V5. El recorrido dejó la cámara en posiciones
ligeramente distintas (Z ≈ 8,08 y 8,11 m), lo que cambia las mallas visibles
de la escena. La prueba no detectó pérdida de fluidez en esa vista. La
diferencia no demuestra una mejora general de FPS ni predice el resultado en
otras GPU.
