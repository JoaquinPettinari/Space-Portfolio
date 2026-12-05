# Sombreado de superficies visibles — 26/11/2026

## Cambio retenido

La luz puntual cabin-alarm tenía intensidad cero en funcionamiento normal, pero seguía incluida en el listado de luces de Three. El shader de cada superficie aún recorría esa luz, calculaba su dirección y atenuación y recién después descartaba su contribución.

CabinLighting ahora aplica visible={emergency} a esa luz. No cambia ningún color, intensidad activa, distancia, decaimiento, material ni textura. En emergencia continúa visible con su pulso anterior; fuera de emergencia deja de ocupar un lugar en el shader. La lente visual no se elimina. La transición puede necesitar una variante de shader con distinta cantidad de luces; ambas variantes quedan bajo la caché normal de Three.

No se retuvieron nuevas modificaciones de shader. zeroContributionLights conserva exactamente su versión anterior.

## Mediciones

Intel UHD Graphics / ANGLE D3D11, Chromium 1280×720, DPR 1, antialias activado. Spawn y orientación iguales, tres tandas de 150 cuadros tras calentamiento. Sin GPU timers, video/tracing ni builds simultáneos. El exterior continúa animado.

| Comparación    | Base ms | Alarma apagada excluida ms | FPS equivalente |
| -------------- | ------: | -------------------------: | --------------: |
| Primera        |    29,2 |                       28,6 |     34,2 → 35,0 |
| Repetición A/B |    29,0 |                       28,7 |     34,5 → 34,8 |

Son mejoras pequeñas (~1–2% en estas mediciones), no una garantía estadística para todos los equipos. Una tanda del segundo ensayo optimizado dio 30,1 ms; se conservan todas las muestras. No se alcanzan 60 FPS. Los JSON separan las dos comparaciones y registran cámara, recursos y errores.

## Experimentos descartados

- Límites conservadores por material calculados en el fragment shader: 30,2 ms frente a base 29,2 ms. La comprobación extra costó más de lo que ahorró.
- Misma comprobación trasladada a vértices con máscaras: 31,4 ms. La primera ejecución se interrumpió por un error de compilación al expandir índices del bucle de Three; se corrigió y la medición válida no mejoró el resultado. Todo el experimento fue retirado del runtime.

No se repiten los intentos previos de caché LTC, recortes de radio por fragmento, división espacial ni agrupado de profundidad.

## Validación visual

La prueba WebGL compara contra el sombreado original en 16 escenarios: metales, normal maps, clearcoat, vidrio, sombras, varias luces rectangulares, focos, distancias finitas e ilimitadas, cámara desplazada y exclusión de una luz de intensidad cero. Los dos E2E de paridad pasaron; ningún canal supera 1/255 de diferencia. La captura de entrada final fue revisada. El fondo animado impide tratar capturas completas tomadas en momentos distintos como igualdad de píxeles.

El estado de emergencia conserva la rama de intensidad y el pulso existentes; no se afirma haber recorrido manualmente una emergencia en la app, cuya entrada actual ya tiene alimentación online.

## Reproducir

```powershell
$env:GPU_COST_DIRECTORY='docs/audits/fps-shading-bounds-nov26/new-control'
$env:GPU_COST_PHASE='fps-after'
$env:GPU_COST_ENTRY_ONLY='1'
npm run test:audit -- e2e/gpu-cost-review.spec.ts --workers=1
npm run test:audit -- e2e/point-light-parity.spec.ts --workers=1
```

## Comprobaciones finales

Typecheck, lint, 341 pruebas en 101 archivos y build aprobados. Pasaron los 2 E2E de paridad y el E2E de alimentación/entrada. Este último falló inicialmente por una expectativa obsoleta de ambiente 0,5: se actualizó a 0,38, valor que Game ya tenía antes del cambio, y pasó al repetirlo. La iluminación no se modificó para satisfacer el test. Formato dirigido y git diff --check aprobados. No se repitió el barrido global de los reportes antiguos. El build mantiene el aviso previo del chunk Game (~3,76 MB).
