# Coste GPU de la entrada — 26/11/2026

## Entorno y método

Intel UHD Graphics, ANGLE Direct3D11, Chromium, 1280×720, DPR 1, antialias activado. Tres tandas de 150 cuadros después de 30 de calentamiento por vista. Sin grabación de video ni tracing. Comparación de frame time sin GPU timers separada del perfil GPU por objeto.

Los recorridos usan entradas reales y conservan la física; no hay teletransportes ni ajustes de calidad. Las vistas del recorrido admiten pequeños desvíos de posición (hasta unos 10 cm). Se añadió una confirmación desde el spawn sin caminar: posición Z 17.065000534, altura y cuaternión idénticos; la deriva residual X es menor a una millonésima de metro entre variantes. El exterior sigue animado, por lo que sus draw calls/triángulos pueden variar ligeramente.

## Resultado

Mediana de las tres medianas, milisegundos por cuadro; FPS equivalente = 1000/ms.

| Vista                     | Antes ms | Después ms | FPS antes → después |
| ------------------------- | -------: | ---------: | ------------------: |
| Entrada, spawn controlado |     29,2 |       27,4 |         34,2 → 36,5 |
| Entrada, ventanal         |     28,5 |       27,0 |         35,1 → 37,0 |
| Proa                      |     26,5 |       23,9 |         37,7 → 41,8 |
| Pasillo                   |     20,2 |       18,9 |         49,5 → 52,9 |

La mejora controlada de entrada es aproximadamente 6,6% en FPS (6,2% menos tiempo por cuadro). Es moderada: no alcanza 60 FPS en este equipo.

## Qué consume

En la entrada, el perfil GPU inicial arroja mediana de cuadro 28,96 ms. Los lotes más caros por dibujo son:

- Esmalte grafito: promedio 4,17 ms.
- Rieles estructurales: 3,90 ms.
- Vidrio de la vitrina EVA: 2,67 ms.
- Vidrio presurizado: 2,00 ms.
- Goma: 1,80 ms.

El perfil CPU posterior registró ~2,52 s de idle sobre 3,39 s. El principal límite observado es GPU, no React. El perfil GPU posterior de entrada arroja 24,99 ms de mediana; es una vista de recorrido y no se confunde con la comparación controlada del spawn.

## Cambio retenido

Se extiende el hook existente de iluminación de contribución nula:

1. Antes de evaluar los reflejos directos, se comprueba si la irradiancia es cero porque la normal mira en sentido opuesto a la luz. El barniz usa su propia normal; no se descarta si todavía recibe luz.
2. En luces rectangulares, se adelanta la misma comprobación de cara posterior que ya hace LTC_Evaluate de Three, antes de consultar sus tablas y evaluar sus lóbulos.

No se cambian colores, intensidades, cantidad de luces, mapas, roughness, metalness, geometría, sombras, DPR ni fondo. El caché de programas distingue la nueva variante; se preservan hooks anteriores y cleanup. Las comprobaciones del shader fallan explícitamente si una actualización de Three cambia los fragmentos esperados.

La variante intermedia solo con normales está en facing-only.json; no se agrega una segunda ruta al runtime.

## Validación

- E2E de paridad: dos pruebas, ocho escenarios cada una (standard/physical, normal maps, clearcoat, sombras, distancias finitas/infinitas y luces rectangulares delante, detrás y cruzando superficies). Tolerancia máxima 1/255 por canal; ningún canal sobre tolerancia.
- Auditorías de entrada, proa y pasillo antes/después: aprobadas, sin errores de consola. Persisten warnings previos de Three y precisión del shader.
- Revisión visual de capturas antes/después.
- TypeScript, lint, build y 341 pruebas en 101 archivos: aprobados. Formato de archivos modificados y git diff --check: aprobados. El build mantiene el aviso previo del chunk Game (~3,76 MB).

## Reproducir

PowerShell:

```powershell
$env:GPU_COST_DIRECTORY='docs/audits/fps-entry-nov26/recheck'
$env:GPU_COST_PHASE='fps-after'
$env:GPU_COST_ENTRY_ONLY='1'
npm run test:audit -- e2e/gpu-cost-review.spec.ts --workers=1
```

Quitar GPU_COST_ENTRY_ONLY para las tres vistas. Usar fase after para GPU timers; GPU_COST_CPU=1 recoge CPU en arrival-port. No ejecutar builds ni otros benchmarks simultáneamente durante las mediciones.
