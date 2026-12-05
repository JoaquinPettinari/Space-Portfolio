# Materiales y vidrios de entrada — 26/11/2026

## Resultado

No se retiene ninguna modificación adicional del shader. Se conserva la optimización v3 existente, sin cambiar luces, materiales, transparencia, mapas, geometría, resolución ni antialias. No se obtuvo una mejora nueva demostrable ni se alcanzaron 60 FPS.

## Medición

Intel UHD Graphics / ANGLE D3D11, Chromium, 1280×720, DPR 1. Misma posición de spawn y orientación hacia el ventanal; tres tandas de 150 cuadros tras calentamiento. Sin GPU timers, video ni tracing; sin builds simultáneos.

| Variante                                              | Mediana de las tres medianas (ms) | FPS equivalente |
| ----------------------------------------------------- | --------------------------------: | --------------: |
| Base v3 inicial                                       |                              27,5 |            36,4 |
| Caché LTC entre luces rectangulares (descartado)      |                              29,9 |            33,4 |
| Descarte temprano por radio finito (descartado)       |                              30,4 |            32,9 |
| Especialización de atenuación cuadrática (descartada) |                              28,9 |            34,6 |
| Base v3 restaurada, control final                     |                              29,6 |            33,8 |

El control final evidencia variación entre ejecuciones de la GPU/sistema. No se puede atribuir toda la diferencia a cada variante, ni afirmar que la especialización cuadrática sea mejor que la base. Se descartan por falta de beneficio reproducible, evitando complejidad adicional. Los JSON registran posición, DPR, draw calls, recursos, muestras y consola. El exterior permanece animado.

## Pruebas conservadas

Se amplía la prueba de paridad WebGL de 8 a 14 escenarios: varias luces rectangulares, vidrio transparente de doble cara con una pasada, focos con distancia finita e ilimitada y exponente de decaimiento distinto de dos. Se conservan los escenarios de normales, clearcoat, sombras y luces tras las superficies.

Las dos pruebas E2E (iluminación y profundidad) pasan: ningún canal supera 1/255 de diferencia respecto de Three sin optimización. Las cinco ejecuciones de medición pasan sin errores de consola. Persisten advertencias previas de Three y precisión del compilador de shaders. Captura de control final revisada visualmente.

## Reproducir

PowerShell:

```powershell
$env:GPU_COST_DIRECTORY='docs/audits/fps-entry-materials-nov26/new-control'
$env:GPU_COST_PHASE='fps-before'
$env:GPU_COST_ENTRY_ONLY='1'
npm run test:audit -- e2e/gpu-cost-review.spec.ts --workers=1
npm run test:audit -- e2e/point-light-parity.spec.ts --workers=1
```

Para la siguiente optimización conviene medir el trabajo oculto por geometría y la cobertura de los lotes transparentes. No eliminar caras de vidrio ni reducir resolución como supuesto cambio gratuito: puede alterar opacidad y reflejos.

## Comprobaciones de código

Typecheck, lint, 341 pruebas en 101 archivos y build aprobados. Formato de los archivos de código revisados y git diff --check aprobados. El build conserva el aviso de chunk Game grande (~3,76 MB).

El formato global detectó 30 archivos: se corrigieron los 5 JSON nuevos de esta auditoría y su comprobación dirigida pasó; quedan 25 reportes previos fuera de este alcance. No se volvió a ejecutar el barrido global.
