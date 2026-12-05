# Visibilidad de la entrada — 26/11/2026

## Hallazgo

Se añadieron consultas conservadoras ANY_SAMPLES_PASSED_CONSERVATIVE al observador GPU de desarrollo. Se consultan de forma asíncrona junto con el tiempo del dibujo, sin bloquear la GPU ni ocultar objetos. Solo se activan con gpuProfile; no forman parte del build de producción.

En el spawn mirando al ventanal, 34 de 110 dibujos identificados dieron cero muestras en todas sus mediciones. Su coste medio acumulado fue 0,925 ms. Entre ellos aparecen el casco inferior, partes de la esclusa y detalles tapados. El más caro es el lote de bordes del casco inferior (~0,163 ms).

Cero muestras prueba que el dibujo no pasa el test de profundidad/recorte. Un resultado positivo no prueba visibilidad final: puede incluir superficies tapadas posteriormente, pasadas sin escritura de color o lotes parcialmente visibles. Este método no cuantifica todas las partes ocultas dentro de un lote visible. El coste observado no justifica implementar un sistema complejo de oclusión temporal con riesgo de aparición tardía de objetos.

## Experimentos

Intel UHD Graphics / ANGLE D3D11, Chromium 1280×720, DPR 1. Tres tandas de 150 cuadros tras 30 de calentamiento, misma posición de spawn. Mediciones FPS sin instrumentación GPU, sin video/tracing y sin builds simultáneos. Los tiempos instrumentados se mantienen separados.

| Variante                              | Mediana ms | Draw calls aproximadas | Triángulos aproximados |
| ------------------------------------- | ---------: | ---------------------: | ---------------------: |
| Base                                  |       27,8 |                    109 |                766.433 |
| Lotes opacos por celdas de 3 m        |       29,1 |                    223 |                556.485 |
| Celdas de 6 m y profundidad selectiva |       36,1 |                    116 |                523.578 |
| Profundidad conjunta sin índices      |       29,8 |                     72 |                803.739 |
| Profundidad conjunta con índices      |       29,3 |                     72 |                803.739 |

La división espacial conserva triángulos y atributos, pero añade demasiadas llamadas. La reducción de pasadas de profundidad aumenta el sombreado innecesario. Agrupar la profundidad reduce llamadas, pero amplía límites de descarte y trabajo de vértices. Ninguna variante mostró una ganancia suficiente para retenerla. Se restauraron los archivos de runtime anteriores; los experimentos quedan fuera de src, en artifacts ignorados por Git.

**No se obtuvo una nueva mejora de FPS ni se alcanzaron 60.** Se conservan luces, materiales, transparencia, geometría visible, controles y colisiones. No se ocultan habitaciones a mano ni objetos que podrían aparecer por los vidrios.

## Cambio conservado

- Diagnóstico GPU tipado y de solo lectura que identifica dibujos sin muestras, con limpieza de ambas consultas y descarte de resultados disjoint.
- E2E que exige resultados booleanos reales de la GPU, dibujos visibles e invisibles y ausencia de errores de consola.
- Evidencia JSON por variante y resumen por objeto en visibility-summary.json.

## Reproducir

```powershell
$env:GPU_COST_DIRECTORY='docs/audits/fps-entry-visibility-nov26/recheck'
$env:GPU_COST_PHASE='before'
$env:GPU_COST_ENTRY_ONLY='1'
npm run test:audit -- e2e/gpu-cost-review.spec.ts --workers=1
```

Usar fps-before en la fase para medir cuadros sin consultas. Una vista no representa todos los recorridos ni todas las GPU. Persisten advertencias previas de Three y precisión de shaders.

## Validación

Typecheck, lint, 341 pruebas en 101 archivos y build aprobados. E2E de medición y control aprobados, con resultados reales de las consultas y sin errores de consola. Captura de control revisada. El campo visibleSamples no aparece en los JS de producción. Formato dirigido y git diff --check aprobados; no se repitió el barrido global de los reportes antiguos. El build mantiene el aviso previo de chunk Game grande (~3,76 MB).
