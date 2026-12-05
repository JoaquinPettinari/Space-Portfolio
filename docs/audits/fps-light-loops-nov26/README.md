# Renderizado: bucles y términos compartidos de iluminación

No se obtuvo una mejora grande ni se alcanzaron 60 FPS. Se retiraron los prototipos del runtime: las diferencias pequeñas no justifican añadir complejidad al shader sin más evidencia. Se mantienen materiales, luces, resolución, antialias y las optimizaciones anteriores.

## Método

Chromium, Intel UHD Graphics / ANGLE D3D11, 1280 × 720, DPR 1. Cámara fija en la entrada, tres tandas de 150 cuadros después de calentamiento. Sin consultas GPU ni builds simultáneos durante las mediciones de cuadros. Los JSON incluyen muestras, pose, recursos, errores y advertencias.

| Variante                                                   | Medianas de las tres tandas (ms) |
| ---------------------------------------------------------- | -------------------------------- |
| Base inicial                                               | 28,9 / 28,3 / 28,7               |
| Bucle compacto de luces rectangulares                      | 28,0 / 28,0 / 29,0               |
| Bucles compactos de luces rectangulares, puntuales y focos | 28,1 / 28,3 / 28,1               |
| Canvas opaco, shader original                              | 28,8 / 29,0 / 29,3               |
| Términos de material LTC compartidos antes del bucle       | 27,9 / 28,1 / 28,0               |
| Control final con runtime original                         | 29,8 / 28,6 / 28,6               |

El mejor prototipo ronda 35,7 FPS frente a unos 35 del control. No se realizó una serie intercalada suficiente para atribuir esa diferencia pequeña al código. Los experimentos no alteraron los valores de las luces; tampoco se conserva una aproximación visual para ganar rendimiento.

La primera versión de bucles compactos falló al compilar por un índice de expansión de Three que seguía en el bucle dinámico. Se corrigió antes de la medición válida; los tiempos de la ejecución fallida no se usan. Todas las mediciones de esta tabla terminaron sin errores de consola. Persisten advertencias previas de Three, Rapier y precisión de ANGLE.

## Decisión y siguiente investigación

Se restauraron `zeroContributionLights.ts` y `Game.tsx` desde las copias anteriores al experimento, preservando el resto del trabajo existente. Los prototipos quedan en artifacts, fuera del runtime. No se afirma paridad visual de los prototipos: no se integraron.

Para llegar de unos 28,6 a 16,7 ms hace falta reducir aproximadamente el 42 % del tiempo de cuadro. Las pruebas actuales no respaldan que reorganizar estos bucles alcance ese objetivo. Una siguiente investigación distinta sería precalcular iluminación difusa estática, conservando reflejos y luces dinámicas. Esto requiere UV/lightmaps, integración de materiales y comparación visual; no está implementado ni se promete equivalencia visual sin medirla.

## Reproducción

```powershell
$env:GPU_COST_DIRECTORY='docs/audits/fps-light-loops-nov26/recheck'
$env:GPU_COST_PHASE='fps-before'
$env:GPU_COST_ENTRY_ONLY='1'
npm run test:audit -- e2e/gpu-cost-review.spec.ts --workers=1
```

El control final pasó el E2E de medición. Esta vista no representa todos los recorridos ni otras GPU.

## Verificación final

Pasaron `npm run typecheck`, `npm run lint`, `npm run test` (341 pruebas, 101 archivos) y `npm run build`. Formato del informe y `git diff --check` aprobados. Se revisó la captura de entrada del control. Los hashes de los dos archivos restaurados coinciden con sus copias anteriores al experimento. No se repitió el formato global de reportes antiguos. Persiste el aviso de bundle Game grande (~3,76 MB).
