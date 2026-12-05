# Campo geométrico de luces rectangulares por vértice

Experimento del 4 de diciembre de 2026. Alternativa a los atlas de 88 MiB del
prototipo de iluminación difusa anterior.

## Técnica y alcance

Se guarda la integral vectorial geométrica LTC de cada una de las cuatro luces
rectangulares en espacio mundo, sin color, intensidad ni normal de superficie.
El shader interpola estos cuatro campos, conserva el normal map original y
calcula el recorte de horizonte. El color y la intensidad vienen de los uniforms
actuales; la contribución especular conserva LTC original. La interpolación no
es una identidad matemática: requiere comparación de imagen.

El candidato usa solo esmalte, techo, piso de grafito y perfiles de la cabina
estática: 101.721 vértices. Los campos suman 4.882.608 bytes; con los buffers de
geometría clonados, 8.459.520 bytes (8,07 MiB). No agrega texturas ni descarga de
assets, y conserva posiciones/índices, proxies de profundidad y BVH de raycast.

Se comprueba que las cuatro luces y sus uniforms mantienen orden, dimensiones,
transformaciones, visibilidad y layers. Si la superficie o las luces se mueven,
se usa el cálculo original. La actualización de color/intensidad no requiere
rehacer el campo. Cleanup restaura geometrías/hooks y dispone solo clones.

## Comparación visual inicial

Ocho vistas reales de entrada × dos estados de materiales, con PMREM real y
las cuatro luces rectangulares. Máximo un nivel por canal de ocho bits, ningún
canal por encima de esa tolerancia. `cabin-parity.json` contiene los resultados
y contadores que prueban que el cálculo precalculado estuvo activo.
La captura final usa el framebuffer del canvas con ACES y salida sRGB a
960×540: no un render target lineal que omita el tone mapping.

La primera ejecución detectó que las reinstalaciones reutilizaban uniforms de
una instalación anterior; validDraws era cero en vistas posteriores. Se corrigió
la clave de caché por instalación y se repitió. No se usa esa ejecución fallida
como evidencia de paridad.

El primer candidato de tres materiales necesitaba 3,54 MiB completos y también
pasó. Después se agregaron perfiles por ser el lote de mayor coste observado.

## Medición

Chromium/Intel UHD/ANGLE D3 D11, 1280×720, DPR1. Mismas poses y tres ventanas de 150
cuadros. Sin GPU timers ni builds/tests paralelos. La integración experimental
registra stats pasivos para comprobar activación en la app completa.

| Variante                       | Frente, mediana ms | Lateral, mediana ms |
| ------------------------------ | -----------------: | ------------------: |
| Control previo LTC             |               32,4 |                29,5 |
| Campo con rama uniforme        |               32,2 |                27,0 |
| Control intercalado            |               31,3 |                27,3 |
| Campo con variantes compiladas |               29,3 |                26,4 |
| Integración final              |               28,5 |                25,7 |

La primera aparente mejora lateral del 9% se redujo al repetir el control; no se
presenta como ganancia garantizada. Las variantes compiladas comparadas contra
el control intercalado reducen tiempo de cuadro en 6,4% frontal y 3,3% lateral
(aproximadamente 31,9→34,1 y 36,6→37,9 FPS). No se alcanzan 60 FPS.

También se midieron 12 pares GPU A/B y B/A alternados dentro de la misma escena,
sin reiniciar navegador ni mover cámara. El primer registro a 960×540 dio 12,118
→11,292 ms frontal y 15,151→14,280 ms lateral. Son tiempos de la cabina aislada, no
FPS de toda la app ni valores comparables directamente con 1280×720. El archivo
`paired-gpu.json` guarda la repetición final y las 24 muestras de cada vista.

La repetición final con ACES/sRGB dio **12,590 → 11,775 ms** de GPU frontal
(6,5%) y **15,246 → 14,527 ms** lateral (4,7%). La app integrada registró
28,5/28,3/28,7 ms de frente y 25,7/25,7/25,8 ms de lado, aproximadamente
35 y 39 FPS. La variación entre ejecuciones impide atribuir toda la diferencia
de FPS al shader; la comparación GPU intercalada es la evidencia más fuerte.

Una primera captura de la app se descartó porque la cámara recibió un delta
tardío del mouse; falló la aserción de orientación. No se usaron esos tiempos ni
se relajó la aserción. La repetición válida confirmó 4.980 dibujos con campo activo
y solo 4 fallbacks iniciales en el último snapshot de la variante uniforme.

## Integración

Se conserva `src/game/rendering/staticAreaDiffuse.ts` en producción, montado por
`WarmLightFastPath`. No quedan imports del runtime hacia fixtures ni flags URL
para mutar el render. El shader rápido elimina mediante define el cálculo difuso
que reemplaza; la variante original queda disponible para invalidaciones. No se
tocaron luces, normal maps, texturas, roughness, metalness, reflejos ni exterior.

El coste de preparación medido en 16 instalaciones fue 62–79 ms (una vez al montar,
no por cuadro). La primera activación/invalidation puede compilar una variante;
posteriores cambios reutilizan caché. Los contadores son datos locales al módulo,
no una interfaz global modificable. Los métodos de BVH y su referencia se
conservan junto con posiciones e índices; los colliders físicos no se modifican.

La paridad ampliada cubre 16 vistas/estados a 960×540 y 17 casos de cambios en luces,
layers y transforms con una única instalación. Los casos confirman actividad,
fallback y restauración de hooks/material/geometry al limpiar. No equivalen a
una prueba de igualdad matemática en todas las posiciones ni en assets futuros.

## Verificación final

- `npm run typecheck`, `npm run lint` y `npm run build`: correctos. Build
  mantiene el aviso de chunk grande de Game; no equivale a coste GPU por cuadro.
- `npm run test -- src/game/rendering --maxWorkers=1`: 19 pruebas, 7 archivos,
  correctos después del último cambio.
- `npm run test:e2e -- e2e/airlock.spec.ts e2e/bridge-transition.spec.ts --workers=1`:
  dos pruebas correctas con entrada real, apertura, recorrido, colisiones y mesa.
- Auditorías de paridad de canvas (16 casos), invalidación (17 casos), FPS
  integrados y GPU intercalada: correctas. Sin errores de consola; persisten
  advertencias previas de deprecación y precisión del compilador ANGLE.
- Formato comprobado en archivos del cambio y `git diff --check` correcto.
- La suite completa `npm run test -- --maxWorkers=1` quedó sin emitir resultados
  y se interrumpió. **Verificación global pendiente**; no se presenta como aprobada.

Las capturas integradas permiten revisar composición y materiales, pero no
sustituyen las pruebas funcionales anteriores. La cobertura visual se limita a
las poses registradas; al reexportar geometrías se debe repetir esta auditoría.
