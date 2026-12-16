# Puente y acceso con credencial

Comparación desde el pasillo con la [sala principal](../../referencias/puente/sala-principal.png)
y el [acceso al puente](../../referencias/puente/acceso-al-puente.png).

| [Antes](antes.png)                                        | [Después](despues.png)                                           |
| --------------------------------------------------------- | ---------------------------------------------------------------- |
| ![Reflejo concentrado en el lateral izquierdo](antes.png) | ![Vigas, rejillas y bordes visibles en ambos lados](despues.png) |

El reflejo frío se centra sobre la proa y los bordes satinados del techo
dispersan el brillo. Una emisión tenue simula luz indirecta en metal y piso.
Las ranuras siguen oscuras. No se añadieron luces, texturas ni geometría.
La referencia todavía muestra reflejos de piso más definidos y una transición
más cálida en el arco de entrada.

## Medición

Chromium, Intel UHD Graphics D3D11, 1280 × 720, DPR 1 y movimiento reducido.
Se usó el recorrido de `e2e/table-room-performance.spec.ts` con una captura
adicional al entrar, antes de caminar a la mesa. Las panorámicas muestran
la composición, no la posición de medición. Los puntos de medición difieren
unos 2,5 cm. Cada tanda incluye 30 cuadros de calentamiento y 150 de muestra.

| Vista     | Medianas antes (ms) | Medianas después (ms) | FPS antes → después | p95 antes → después (ms) |
| --------- | ------------------- | --------------------- | ------------------- | ------------------------ |
| Mesa      | 22,5 / 22,1 / 23,0  | 23,8 / 22,2 / 21,8    | 44,4 → 45,0         | 26,8 → 27,7              |
| Holograma | 23,1 / 22,4 / 22,8  | 22,8 / 22,8 / 22,4    | 43,9 → 43,9         | 25,9 → 25,4              |

FPS calculados a partir de la mediana de las tres medianas. El p95 resume
los cuadros lentos mediante la mediana de los tres percentiles. En ambas
vistas se mantuvieron 178 llamadas de dibujo y 1.089.300 triángulos.
La variación entre tandas impide atribuir una mejora de velocidad al cambio.

## Credencial

La prueba de Chromium `npm run test:e2e -- identity.spec.ts` comprueba que la
tarjeta esté a menos de 2 mm del lector antes y al empezar a leer. Véanse
el [contacto](contacto.png) y la [confirmación](acceso.png).
