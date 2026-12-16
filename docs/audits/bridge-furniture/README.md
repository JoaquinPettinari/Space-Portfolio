# Sombras de contacto en los muebles

Tomé como referencia el [rincón de servicio](../../referencias/interior/rincon-de-servicio.png)
y la [vitrina iluminada](../../referencias/interior/estante-con-planta.png).
Se conservaron los objetos, las fotos, la posición de los equipos y sus colisiones.

| Vista             | Antes                         | Ahora                                 |
| ----------------- | ----------------------------- | ------------------------------------- |
| Cocina            | [Original](antes-cocina.png)  | [Grafito y luz indirecta](cocina.png) |
| Mesada            | [Original](antes-mesada.png)  | [Cafetera y radio](mesada.png)        |
| Vitrina derecha   | [Original](antes-fotos.png)   | [Libros y fotos](fotos.png)           |
| Vitrina izquierda | [Original](antes-plantas.png) | [Plantas y recuerdos](plantas.png)    |

## Cómo se calcula

[Escena editable de Blender](../../assets/furniture/furniture.blend). El
script importa los dos modelos originales a escala real. La escena abre
con la cámara de la cocina y tiene otras dos cámaras para revisar las
vitrinas del pasillo. Los tres bloques
marcados como `Radio / bake only` representan la carcasa y las patas de
la radio interactiva y quedan fuera de la exportación. Si cambia la posición
o escala de la radio, revisar también `galleyLayout.ts` y `ShipRadio.tsx`.

Blender calcula la oclusión con 28 rayos por punto de muestreo y atenúa el
efecto según la distancia al objeto más próximo. El mapa incluye una
aproximación de la luz indirecta de las tiras y de las ventanas, con grano
fino sobre la chapa. Los reflejos amplios permanecen fijos. Las piezas
pequeñas, los tiradores y los biseles conservan materiales físicos que
responden a la cámara. Si se reubican muebles u objetos hay que regenerar
el mapa.

El GLB suma 590 252 bytes de descarga antes de la compresión HTTP. Son 60
triángulos en un lote y una textura de 1024 × 1024 (unos 5,3 MiB en RGBA8
con sus niveles de detalle, estimación sin medir la memoria del controlador).
Los paneles se adelantan 0,65 mm respecto del plano de apoyo, dentro de los
biseles originales. Se dibujan temprano para evitar sombrear los píxeles
ocultos y se atenúan con la energía de la nave. No participan en la selección
con la mirada.

## Reproducir en Blender 5.3

Desde la raíz y con Blender en el PATH. Guardar cualquier edición manual
aparte porque el script regenera la escena de trabajo.

```powershell
blender -b --factory-startup --python-exit-code 1 -P scripts/assets/bake-bridge-furniture.py
Copy-Item node_modules/.cache/furniture.glb public/models/cruz-del-sur-furniture-light.glb
```

## Medición en Chromium

Se entró al puente con los controles reales, con movimiento reducido y
ventana de 1280 × 720 a DPR 1. Se usaron `walkTo`, `lookAt` y `measureFrames`
de los auxiliares de Playwright. Tres series por vista, cada una con 30
cuadros de calentamiento y 150 medidos. La tabla representa la mediana de las
tres medianas, en milisegundos por cuadro. Se incluyen los [datos con la
posición y rotación de la cámara](mediciones.json).

| Vista   | Antes (ms) | Final (ms) | FPS estimados antes | FPS estimados al final | Llamadas de dibujo antes y después |
| ------- | ---------: | ---------: | ------------------: | ---------------------: | ---------------------------------: |
| Vitrina |       42,8 |       37,8 |                23,4 |                   26,5 |                          184 → 185 |
| Cocina  |       54,8 |       33,8 |                18,2 |                   29,6 |                          340 → 341 |
| Mesada  |       65,5 |       28,8 |                15,3 |                   34,7 |                          342 → 342 |

Los FPS se estiman como 1000 dividido por la mediana en milisegundos.
Las cámaras se orientaron hacia las coordenadas (x, y, z) de la vitrina
(1.72, 1.54, 3.6), la cocina (3.48, 1.41, 1.51) y la mesada (3.28, 1.12, 1.36).
Los recorridos fueron sucesivos. El movimiento real deja diferencias de unos
centímetros entre cámaras y no se controló la carga del sistema. Las tres
vistas mejoraron en esta sesión, pero no se puede atribuir toda la diferencia
al material ni extrapolarla a otros equipos. El resultado tampoco mide
el tiempo de carga inicial.

La revisión final comprobó el aviso al apuntar a la cafetera y a la tecla de
reproducción de la radio, la colisión al avanzar contra la mesada y la ausencia
de errores de consola y excepciones de página.
