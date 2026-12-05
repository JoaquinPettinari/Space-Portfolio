# Entrada: perfil posterior y ampliación descartada

## Resultado

No se integró una nueva optimización de runtime. Se conserva el campo difuso
validado de cuatro materiales, con las luces, materiales y reflejos anteriores.
La ampliación no produjo una mejora de FPS que compense su coste. No se alcanzan
60 FPS: el control actual dio aproximadamente 34 FPS frontal y 38 FPS lateral.

## Perfil actualizado

Intel UHD / ANGLE D3D11, Chromium, 1280×720, DPR 1, antialias activo.
`profile/before.json` contiene consultas GPU por dibujo y FRAME. Son mediciones
instrumentadas, distintas del benchmark de presentación sin consultas.

Frontal: FRAME medio 28,21 ms. Los principales dibujos fueron perfiles
estructurales (3,45 ms), paredes de esmalte (2,27), techo (1,79), antideslizante
(1,32), piso de grafito (1,28), goma (1,25) y metal mecanizado (1,25).
En la vista lateral aparecen también el vidrio de la vitrina EVA (2,18 ms),
el traje (1,99) y el vidrio del ventanal (1,60).

Estos son costes de dibujos completos, no atribuciones exclusivas a un lóbulo
del shader. `summarize.mjs` agrupa por objeto **y** material para no mezclar
hojas móviles y lotes estáticos con un mismo nombre de material.

Se revisó además la exclusión de luces por AABB en CPU. Existe una exclusión
segura para el rebote puntual del puente, pero las grandes mallas de la cabina
limitan el resto. No se añadió infraestructura de variantes para ese caso sin
evidencia de que compense.

## Experimento descartado

Se extendió `staticAreaDiffuse` al antideslizante y al metal mecanizado. La goma
se excluyó al detectar que el material es compartido: la protección del módulo
desactivó el primer intento, y la prueba lo detectó por `validDraws = 0`.
No se relajó esa protección.

La versión de seis materiales pasó 16 comparaciones de imagen con ACES/sRGB y
PMREM real (error máximo 1/255). Datos: `expanded-parity.json`.
Subió de 101.721 a 232.046 vértices precalculados y de 8.459.520 a 19.930.720
bytes de buffers propios: **10,94 MiB adicionales**. Preparación: 145–200 ms,
frente a los 62–79 ms registrados anteriormente con cuatro materiales.

Tres ventanas de 150 cuadros por vista, sin consultas GPU ni builds concurrentes:

| Variante                     | Frente, ms         | Lateral, ms        |
| ---------------------------- | ------------------ | ------------------ |
| Control de cuatro materiales | 29,3 / 29,0 / 29,1 | 26,1 / 28,1 / 25,7 |
| Ampliación a seis            | 29,0 / 29,1 / 29,0 | 25,6 / 25,6 / 25,9 |

Medianas: 29,1 → 29,0 ms y 26,1 → 25,6 ms. Las diferencias son pequeñas y
compatibles con variación entre ejecuciones; no prueban una mejora grande.

Una fixture incremental intentó mantener cuatro materiales precalculados y
alternar los otros dos. Falló la comparación visual (92/255 y 86/255), aunque
la fixture de seis materiales contra el original había pasado. Por ello
**`paired-gpu.json` NO es evidencia válida de mejora**. No se atribuye el fallo
a una causa no demostrada ni se conservan esa fixture o la ampliación en runtime.
Los prototipos quedan como `.ts.txt`, fuera de compilación y producción.

## Restauración y comprobaciones

Se restauró el módulo exacto previo desde la copia tomada al comenzar, sin
revertir otros cambios del repositorio. La paridad WebGL de cuatro materiales
se repitió después y pasó en las 16 vistas/estados. Los benchmarks de control
y candidato verificaron orientación de cámara y ausencia de errores de consola.
Persisten advertencias anteriores de deprecación y precisión del shader ANGLE.

La suite global volvió a quedarse sin emitir resultados, incluso fuera del
sandbox: sigue pendiente, no se declara aprobada. Los resultados de las pruebas
dirigidas se registran por separado. Esta investigación no incluye nuevos cambios
de controles, colisiones o misiones.

Comprobaciones finales aprobadas: `npm run typecheck`, `npm run lint`,
`npm run test -- src/game/rendering --maxWorkers=1` (19 pruebas, 7 archivos),
`npm run build`, Prettier dirigido y `git diff --check`. El build conserva el
aviso previo de chunk Game grande. El hash SHA-256 del módulo restaurado coincide
con la copia inicial: `505CFBEC4228EAFCCA75117B7F234A7A88E90E4377C0CC0325375A03113CF601`.
