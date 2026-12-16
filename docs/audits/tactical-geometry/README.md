# Miniatura de la mesa táctica

La miniatura fusionaba 114 mallas de la nave y la cabina, incluyendo muebles,
plantas y traje EVA. Al entrar en cámara se dibujaban 482.752 triángulos y
841.410 vértices. El borde de hover es independiente y no duplica la nave.

Se conserva todo el contenido y los 10.790 segmentos de contorno. La exportación
ahora suelda posiciones idénticas, simplifica la superficie con tolerancia cero
y compacta los vértices referenciados. No cambia materiales, luces, transparencia,
escala, animación ni geometría de la nave real. `meshoptimizer` queda declarado
como dependencia de desarrollo para este procesamiento offline; ya estaba
presente transitivamente. No se ejecuta el simplificador en el navegador.

| Recurso de la miniatura |      Antes |   Después |
| ----------------------- | ---------: | --------: |
| Triángulos              |    482.752 |   419.751 |
| Vértices de superficie  |    841.410 |   232.677 |
| Segmentos de contorno   |     10.790 |    10.790 |
| Draw calls              |          2 |         2 |
| GLB, bytes              | 16.150.468 | 8.089.756 |
| Gzip, bytes             |  5.155.534 | 3.123.815 |

## Medición y límites

La prueba aislada reproduce los materiales de `TacticalStation`, compara seis
ángulos superiores/inferiores a 600×450 y usa consultas GPU reales. Las medianas
por ángulo fueron 1,17–1,40 ms antes y 0,69–0,76 ms después, con tres muestras
GPU válidas por modelo y ángulo. Es una medición del holograma aislado, **no una
mejora porcentual de FPS de toda la app**. El hardware, resolución, oclusión y
resto de la escena afectan el resultado final.

Ningún píxel difirió más de 8/255 en un canal; el error medio máximo fue
0,000040/255. Los dos modelos se renderizan con las mismas líneas y cámara.
La comparación no cubre todas las orientaciones posibles ni todos los equipos.

- Datos: `measurement.json`.
- Comparación original/optimizada: `comparison.png`.
- Regeneración: `node scripts/assets/prepare-tactical-display.ts`.
- Auditoría reproducible: `npm run test:audit -- tactical-performance.spec.ts`.
- Pruebas: `tacticalDisplayAsset.test.ts`, `tacticalShipModel.test.ts` y
  `tacticalSurfaceOptimization.test.ts`. Verifican procedencia, contornos exactos,
  recursos originales intactos, reducción, límites e intersecciones de caras.

La auditoría genera su propia referencia sin optimizar desde las fuentes
actuales, en `test-results/tactical-benchmark/`, sin modificar el modelo activo.
