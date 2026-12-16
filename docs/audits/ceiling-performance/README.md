# Revisión del techo en Blender: candidata no integrada

Se importaron los GLB actuales de puente y techo en una escena nueva de Blender.
El archivo de revisión es
`docs/assets/ceiling-performance/bridge-ceiling-review.blend`.
Es una revisión técnica de esos dos modelos, no un reemplazo del master completo.
Las luces REVIEW son de previsualización y no forman parte del export candidato.

## Qué se comprobó

El puente ya usa descarte de caras posteriores en sus sólidos. El techo usa
materiales de doble cara. Una auditoría en copias temporales de las mallas del
techo encontró 629 componentes cerrados; varios tienen orientación invertida.
Se conservó doble cara en los lotes 5, 6, 7, 8 y 9. Los lotes 0–4 y 10 tienen
orientación exterior consistente y se prepararon con descarte de cara posterior.

El script `scripts/assets/review-ceiling-culling.py` verifica aristas, orientación
y volumen de cada componente. La soldadura de 1 micrómetro solo se usa en la
copia de auditoría para reconstruir las costuras del GLB. No modifica la malla
real. La candidata cambia únicamente seis propiedades `doubleSided` del JSON:
el bloque binario de vértices, normales, UV y texturas permanece idéntico.
No cambia las luces ni la cantidad de triángulos.

## Calidad visual

`npm run test:audit -- ceiling-culling.spec.ts` compara seis vistas interiores
con cámaras y materiales PBR idénticos. Diferencia máxima: dos píxeles de
307.200 por vista con diferencia superior a 8/255. Error medio máximo por canal:
0,0001574/255. Se inspeccionó `comparison.png`; no se observaron huecos nuevos.
Es una comparación aislada del techo, no una garantía para cualquier cámara.

## Rendimiento y decisión

Chromium / Intel UHD D3D11, 1280 × 720, DPR 1, movimiento reducido. Tres tandas
de 150 cuadros por vista, 30 de calentamiento. Sala completa con entrada real.

| Ejecución                                  | Mesa: mediana ms / FPS | Holograma: mediana ms / FPS |
| ------------------------------------------ | ---------------------- | --------------------------- |
| Control inicial (`before/final.json`)      | 20,7 / 48,3            | 21,1 / 47,4                 |
| Candidata (`candidate/final.json`)         | 23,0 / 43,5            | 23,8 / 42,0                 |
| Control repetido (`before/optimized.json`) | 22,7 / 44,1            | 23,2 / 43,1                 |

Los nombres `final` y `optimized` identifican capturas: ambos controles tienen
el mismo código y el holograma optimizado. Solo la ruta de techo cambia entre
control y candidata. Las poses reales figuran en cada JSON; la navegación no
produce posiciones idénticas. El perfil GPU aislado también resultó variable
(pocas consultas por vista, influencia del estado energético de la GPU).

**No hay evidencia de una mejora de FPS. La candidata no se copió a `public` y
la app conserva su techo anterior.** No se atribuye el cambio entre 43 y 48 FPS
a una optimización nueva. La lección es que descartar caras de sólidos ya
ocultas por profundidad aporta poco aquí; no justifica tocar el modelo publicado.

## Verificación y repetición

```powershell
$env:TABLE_CEILING_VARIANT='before' # o candidate
$env:TABLE_PERF_VARIANT='final'
npm run test:audit -- table-room-performance.spec.ts
npm run test:audit -- ceiling-culling.spec.ts
npm run test -- src/game/world/ceilingCullingAsset.test.ts
```

La prueba de integridad comprueba que solo cambien las seis propiedades previstas.
La comparación visual terminó sin errores de consola. El primer intento falló
por el favicon inexistente de la página de prueba; se agregó un favicon vacío.
Un control se interrumpió por una recarga de Vite al editar una fixture durante
la navegación; se repitió sin ediciones concurrentes y pasó. No se usan esos
intentos fallidos como evidencia de rendimiento.
