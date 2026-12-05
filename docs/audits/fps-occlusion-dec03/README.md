# Descarte detrás de la puerta de entrada — 03/12/2026

## Alcance

Se probó ocultar lotes estáticos completamente tapados por las superficies opacas de la pared y de la puerta cerrada. Se preservaron ranuras, ventanas y vistas laterales: la caja completa del lote debía quedar cubierta por la unión de caras opacas verificadas. No se usaron colisiones invisibles como oclusores. El controlador se desactivaba al salir de la fase `closed`, antes de mover las hojas, y restauraba la visibilidad al desmontarse.

El prototipo conservaba luces, geometrías, materiales, reflejos y física. Excluía instancias, animaciones esqueléticas, morph targets y emisores de sombras. Calculaba la cobertura con buffers reutilizados, sin actualizar React por cuadro.

## Decisión

**El descarte no se conserva en la aplicación.** Solo elimina aproximadamente cuatro llamadas y 5.574 triángulos en la vista frontal: un 0,26 % de unos 2,13 millones de triángulos. Los lotes grandes abarcan zonas ocultas y potencialmente visibles; descartarlos enteros no sería seguro. Añadir comprobaciones por cuadro para esta reducción no tiene una ganancia demostrada.

Los tres archivos `prototype*.txt` documentan el experimento y no se importan ni compilan en la aplicación. Las pruebas unitarias iniciales verificaron cobertura completa, vistas laterales, ranuras estrechas, exclusión de transparencia y restauración de visibilidad (3 pruebas aprobadas). No se certificó paridad visual de todo el recorrido del prototipo: se retiró al comprobar su escaso ahorro, antes de ampliar esa validación.

## Medición

Chromium, Intel UHD / ANGLE D3D11, 1280×720, DPR 1. Tres tandas de 150 cuadros con 30 cuadros de calentamiento por tanda. Entrada con controles reales, misma posición y orientación; sin consultas GPU, tracing, video ni builds simultáneos. Los FPS se calculan como 1000 / mediana del tiempo de cuadro; no representan una garantía para otras máquinas.

| Variante                    | Frontal, ms | Hacia el ventanal, ms | Dibujos frontales | Triángulos frontales |
| --------------------------- | ----------: | --------------------: | ----------------: | -------------------: |
| Original inicial            |        34,3 |                  30,0 |           411–412 |  2.125.378–2.125.402 |
| Pared opaca                 |        30,5 |                  28,1 |           407–408 |  2.119.804–2.119.828 |
| Pared y hojas agrupadas     |        32,0 |                  29,5 |           407–408 |  2.119.804–2.119.828 |
| Original repetido (control) |        32,3 |                  29,6 |           411–412 |  2.125.378–2.125.402 |

La vista lateral no elimina una cantidad significativa de geometría, pero también fluctúa entre ejecuciones. Por tanto, la diferencia de tiempos entre estas tandas por sí sola no demuestra una mejora causada por el descarte.

El control posterior original da 32,3 ms (~31,0 FPS) frente a 32,0 ms (~31,3 FPS) con el prototipo completo: diferencia de menos del 1 %, dentro de la variabilidad observada. No se consiguió un incremento robusto de FPS ni se alcanzaron 60.

Los directorios `baseline`, `candidate`, `candidate-leaves` y `control` contienen mediciones JSON y capturas. Los controles de consola exigen cero errores; subsisten advertencias anteriores de Three, Rapier y precisión de shaders.

## Reproducir la medición del runtime vigente

```powershell
$env:GPU_COST_DIRECTORY='docs/audits/fps-occlusion-dec03/recheck'
$env:GPU_COST_PHASE='fps-before'
$env:GPU_COST_ENTRY_ONLY='1'
$env:GPU_COST_ENTRY_FRONT='1'
npm run test:audit -- e2e/gpu-cost-review.spec.ts --workers=1
```

Se conserva la opción `GPU_COST_ENTRY_FRONT` del benchmark para medir también la vista hacia la puerta, además del ventanal. El juego no incorpora un nuevo sistema de ocultación.

## Validación final

- Las cuatro ejecuciones del benchmark terminaron correctamente, sin errores de consola.
- `npm run typecheck`, `npm run lint` y `npm run build`: aprobados. Persiste el aviso anterior de chunk Game grande (~3,76 MB).
- Prettier dirigido al benchmark y este informe, y `git diff --check`: aprobados.
- Se revisaron las capturas frontales del candidato y del control. No equivalen a validar movimiento, colisiones ni todos los ángulos. Como el prototipo se retiró, no se introduce una nueva regla de visibilidad en el runtime.
- No se repitió la suite completa de regresión; el cambio conservado consiste en la opción de medición frontal y esta evidencia.
