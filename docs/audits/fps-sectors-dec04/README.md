# Partición por sectores y oclusión de entrada — 04/12/2026

## Resultado y decisión

Se consiguió descartar aproximadamente **502.000 triángulos (23,6 %)** en la vista frontal de la entrada, conservando geometría, materiales y cantidad de llamadas de dibujo. **No se consiguió mejorar los FPS.** Se retiró el prototipo del runtime y se guardó en `prototype/`; no se añaden sus cálculos, buffers o dependencia a la versión publicada.

| Vista / variante final               | Mediana de cuadro | FPS derivados |          Triángulos | Dibujos |
| ------------------------------------ | ----------------: | ------------: | ------------------: | ------: |
| Entrada frontal, original de control |           30,5 ms |          32,8 |           2.125.378 |     411 |
| Entrada frontal, sectores            |           31,5 ms |          31,7 | 1.623.614–1.623.638 | 411–412 |
| Ventanal de entrada, original        |           28,6 ms |          35,0 |     762.465–766.433 | 108–109 |
| Ventanal de entrada, sectores        |           29,8 ms |          33,6 |     762.465–766.433 | 108–109 |

Las variaciones pequeñas de dibujos y triángulos provienen de objetos dinámicos / efectos ya existentes. La reducción frontal de unas 502.000 primitivas es consistente. La diferencia de FPS no justifica mantener la implementación: en estas pruebas resulta ligeramente más lenta, no más rápida. Reducir geometría oculta no equivale automáticamente a reducir el coste total de cada cuadro. No se atribuye toda la diferencia a una causa GPU o CPU sin un perfil adicional.

## Qué se probó

1. Partición espacial de los triángulos estáticos, conservando vértices, normales, UV, materiales y orden original de los triángulos.
2. Compactación de los índices visibles en el mismo lote de material, evitando una llamada de dibujo por cada sector. Los buffers de atributos permanecían compartidos e inmutables; solo cambiaban los índices propios.
3. Cobertura conservadora contra caras opacas reales de pared y puerta. No se usaron colisiones invisibles ni envolventes convexas que taparan huecos. Las cajas de los sectores contenían cada triángulo completo, incluso los que cruzaban límites de sector.
4. Verificación de caras trianguladas en abanico mediante recorte poligonal: un rectángulo solo se consideraba opaco si quedaba completamente cubierto por triángulos reales. Las pruebas incluían un hueco pequeño y triángulos superpuestos que no debían certificar cobertura completa.
5. Restauración de la geometría original al abandonar `closed`, antes de abrir la puerta. Luces, sombras, física, modelos animados y fondo exterior no se ocultaban. La interacción seguía usando la geometría original y su BVH.
6. Caché conservadora dentro de un entorno de cámara de 5 mm: se comprobaban los extremos de proyección para todo ese entorno, evitando recalcular ante la deriva microscópica del cuerpo en reposo sin ignorar movimientos que pudieran descubrir superficies.

La primera variante generó avisos de BVH por instalarse antes de que este se construyera. Se corrigió el orden y se separó la geometría de renderizado de la usada por el raycast; los avisos no aparecen en las tandas finales. Las variantes intermedias se conservan únicamente como mediciones, no como versiones activas.

## Evidencia y límites

- `cached/fps-after.json` y `control/fps-before.json`: comparación final con la misma orientación verificada, resolución 1280×720 y DPR 1, Chromium / Intel UHD / ANGLE D3D11. Tres tandas de 150 cuadros, con 30 cuadros de calentamiento por tanda; sin consultas GPU, tracing, video ni builds simultáneos. FPS = 1000 / mediana de las medianas de cuadro.
- `pixel-parity.json`: **diferencia máxima de canal 0 en ocho vistas** de una escena determinista con los GLB reales de cabina, hojas de puerta y puente. Se comparó antes/después y también tras restaurar la geometría. Incluye vistas laterales, hacia ventanas, cámara elevada, proximidad al umbral y cámara al otro lado. Es una prueba geométrica y de materiales de esos assets; no una certificación visual de cada posible recorrido de toda la app.
- E2E real `bulkhead.spec.ts`, caso `credential-controlled`: aprobado con el prototipo activo. Verifica bloqueo de puerta cerrada, credencial, fases y desplazamiento de hojas, colisiones y cruce de ida y vuelta usando controles reales, sin errores de consola.
- Cuatro pruebas unitarias aprobadas: conservación de atributos e índices, restauración, exclusión de geometrías parciales / multimaterial, cobertura opaca sin rellenar agujeros y seguridad de la caché en las esquinas del entorno permitido de cámara.
- `baseline/fps-before.json` **no se usa como referencia frontal**: la orientación registrada estaba desviada hacia un lateral, pese al nombre de la vista. Se reforzó el benchmark para corregir orientación antes de cada tanda y rechazar la medición si la orientación final no coincide con el objetivo. La comparación válida usa `control`.

No se llegó a 60 FPS. Las capturas frontales del candidato se revisaron, pero una captura no prueba movimiento. El experimento se retiró; el juego conserva sus reglas anteriores de visibilidad y no incorpora una regresión de coste por sectores.

## Reproducir

```powershell
$env:GPU_COST_DIRECTORY='docs/audits/fps-sectors-dec04/recheck'
$env:GPU_COST_PHASE='fps-before'
$env:GPU_COST_ENTRY_ONLY='1'
$env:GPU_COST_ENTRY_FRONT='1'
npm run test:audit -- e2e/gpu-cost-review.spec.ts --workers=1
```

Este comando mide el runtime vigente, sin el prototipo. `prototype/manifest.json` enumera las rutas originales de las fuentes archivadas como `.txt`. Para reconstruir el experimento hay que restituirlas, registrar el spec de paridad en la suite audit y montar `SectorVisibility` al final de `GameWorld`, pasando `bulkheadPhase`; no está habilitado mediante una opción oculta de producción.

El cambio conservado en código es la validación de orientación del benchmark. No se modificaron los GLB ni los archivos de Blender.

## Verificación de entrega

`npm run typecheck`, `npm run lint`, `npm run build`, Prettier dirigido y `git diff --check` terminaron correctamente. El build mantiene el aviso previo por el tamaño del chunk Game (~3,76 MB). No se repitió toda la suite de regresión: se ejecutaron las pruebas del experimento, la comparación visual, los benchmarks y el recorrido de puerta descritos arriba. No queda código de partición importado desde `src` o `e2e`.
