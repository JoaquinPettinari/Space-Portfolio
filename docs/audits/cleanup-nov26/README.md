# Limpieza y eficiencia — 26 de noviembre de 2026

## Alcance y evidencia

Se revisaron imports desde src/main.tsx, referencias en src/scripts/e2e/docs y archivos públicos. No se eliminó un asset solo por no encontrar su URL literal: hay manifiestos, rutas construidas y fuentes necesarias para exportar desde Blender.

- Retirados 20 archivos de implementación/pruebas de componentes reemplazados: MissionChecklist, MissionTablet, ArrivalOutfitting, ArrivalServiceDetails, EVAEquipment, BridgeThroatFrame y su geometría, RoofFrames y sus matrices, y los antiguos materiales/texturas de llegada e interior.
- Las pruebas eliminadas cubrían exclusivamente esas implementaciones retiradas. Se preservaron las pruebas del HUD/tablet actuales, assets, colisiones y materiales activos.
- Eliminados los estilos exclusivos de la tablet modal y checklist antiguos, incluidos un selector de foco sin consumidor y reglas duplicadas.
- Retirados cinco archivos públicos: sci-fi-hallway.glb y los videos/posters docking y hangar. La app utiliza circular-arrival; sus originales Blender y scripts de render permanecen.
- Fuentes de Inter, Rajdhani y Share Tech Mono limitadas al subset latino que utiliza el contenido actual. Incluye español e inglés; no cambia familia ni pesos.

## Medición reproducible

Comparación de dist antes/después de npm run build, suma de tamaños de archivo sin compresión HTTP:

| Métrica             |     Antes |   Después |
| ------------------- | --------: | --------: |
| Archivos publicados |       157 |       120 |
| Bytes publicados    | 432997864 | 391373417 |
| Archivos de fuentes |        42 |        10 |
| Bytes de fuentes    |    833372 |    189224 |

Reducción publicada: 41624447 bytes (~39,7 MiB). Las 25 eliminaciones suman 41022783 bytes en el workspace.
Esto reduce el paquete de publicación; los assets no referenciados no se descargaban durante el juego. No representa una mejora medida de FPS. El subconjunto de fuentes elimina archivos de publicación y CSS de alfabetos no usados; el navegador ya seleccionaba sus fuentes por unicode-range.

## Conservado deliberadamente

- Maestros, versiones de trabajo y backups de Blender, fotografías personales, atribuciones y evidencias históricas.
- GLB intermedios aún usados por exportadores, verificaciones o scripts de modelado.
- Contratos matemáticos y pruebas de assets utilizados en el proceso de autoría, aunque no sean imports del runtime.
- Cambios sin confirmar anteriores a esta limpieza.
- La escena actual, luces, materiales, colisiones, misiones y distribución visual.

Los informes anteriores pueden mencionar componentes retirados: son evidencia histórica, no la arquitectura actual.

## Verificación

- npm run test: 340 pruebas aprobadas en 101 archivos.
- npm run typecheck y npm run lint: aprobados.
- npm run build: aprobado; continúa el aviso del chunk Game de aproximadamente 3,76 MB.
- npm run format:check: detecta 25 JSON de auditorías previas sin formato; no se reescriben varios MB de evidencia para esta limpieza.
- Formato de archivos modificados y git diff --check: verificados.
- E2E del puente: aprobado (1,2 min), con recorrido, colisiones, mesa, ausencia de errores de consola y capturas de la interfaz.

No se cambió calidad ni resolución para obtener estas reducciones. El coste GPU requiere otra medición comparativa antes de modificar renderizado.
