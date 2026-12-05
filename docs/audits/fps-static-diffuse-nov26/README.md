# Prototipo de iluminación difusa estática

## Resultado y decisión

El horneado parcial funcionó y mantuvo los reflejos dinámicos. En la entrada, el candidato compacto midió **26,9 ms (~37,2 FPS)** frente al control final de **28,7 ms (~34,8 FPS)**: alrededor de 6,7 % más FPS. No se alcanzaron 60 FPS.

**El prototipo no queda activo en la app.** Sus cinco texturas suman 88 MiB adicionales de GPU, más geometría y memoria temporal de horneado. Tampoco implementa invalidación ante cambios de potencia o transformación de las luces. Se conserva como experimento reproducible en `e2e/fixtures/staticAreaBake.ts`, separado del código de producción. Los archivos del renderizador y el E2E de medición se restauraron desde copias previas, sin deshacer otros cambios del proyecto.

## Qué se precalculó

Solo la irradiancia difusa de las cuatro luces rectangulares, sobre acabados estáticos concretos de la cabina: piso de grafito, goma, perfiles y esmalte. El color, metalness y otros términos del material siguen aplicándose en el shader. Se conservan los cálculos especulares originales, el entorno de reflexión y las luces puntuales y focos. Vidrios, personajes y puertas deslizantes quedan fuera del candidato final.

La separación es importante: en esta versión de Three, la contribución difusa puntual incluye un factor Fresnel dependiente de la cámara. Guardarla entera como un color fijo no garantiza conservar su apariencia. El prototipo no sustituye ese término por una aproximación.

Se generaron coordenadas independientes por triángulo, sin reutilizar UV de materiales potencialmente solapadas. El horneado usa el mismo cálculo LTC de Three, normal maps originales y textura RGBA de media precisión en espacio lineal. El candidato compacto usa 16 texeles por metro como objetivo, tamaños de chart limitados y un margen dilatado de un texel; no equivale a esa densidad uniforme en toda la malla. No modifica los GLB ni los archivos Blender.

## Medición

Intel UHD Graphics, ANGLE D3D11, Chromium 1280 × 720, DPR 1. Tres tandas de 150 cuadros con calentamiento, cámara fija en el spawn mirando a la izquierda. Sin consultas GPU, videos, trazas ni builds simultáneos durante las mediciones. Los JSON conservan muestras, pose, recursos y consola.

| Variante                                          | Medianas de las tandas (ms) |
| ------------------------------------------------- | --------------------------- |
| Base inicial                                      | 29,0 / 29,2 / 29,6          |
| Diagnóstico sin difuso directo, sin imagen válida | 24,5 / 24,9 / 24,0          |
| Primer horneado con atlas grandes                 | 27,1 / 27,3 / 27,2          |
| Atlas compactos, solo superficies fijas           | 26,9 / 27,3 / 27,8          |
| Repetición compacta con comparación de píxeles    | 26,9 / 27,2 / 26,9          |
| Control final, renderizador original              | 28,7 / 28,7 / 28,9          |

El diagnóstico sin difuso es únicamente una referencia optimista de costo: omite iluminación y no sirve como candidato visual. El primer horneado incluía accidentalmente materiales compartidos con hojas deslizantes; se excluyeron por nombre antes de las dos mediciones compactas. Ese primer resultado no se generaliza a puertas en movimiento.

Una prueba anterior se interrumpió porque charts cuadrados excedían el límite de 4096. Se corrigió empaquetando según proporción real del triángulo. No se usan tiempos de esa ejecución fallida. El primer lanzamiento de la prueba de paridad no encontró el spec; se agregó a la suite de auditoría y se ejecutó correctamente después.

## Calidad visual

La prueba aislada compara material con normal map, luz rectangular cálida, luz puntual fría y tres cámaras. El candidato compacto obtuvo diferencia máxima de 1/255, RMS entre 0,041 y 0,043 niveles de canal, sin canales por encima de 1. Son comparaciones de buffers lineales de 8 bits, no una garantía matemática de igualdad en cualquier escena.

En la vista real de entrada, antes y después se renderizó el mismo estado de la escena con una cámara de inspección fija: 921.323 píxeles no negros, máximo 1/255, RMS 0,000851, cero canales por encima de 1. La primera comparación con la cámara inicial no se usa como evidencia principal; se repitió con posición y orientación explícitas. También se revisó la captura del candidato.

La prueba aislada verifica además que queda irradiancia almacenada al apagar la fuente y que, sobre un material totalmente metálico sin lóbulo difuso, el reflejo responde al cambio de intensidad. Esto evita que una comparación de imágenes pase por un horneado que no hizo nada. Apagar la fuente después de hornear sirve para verificar el experimento, no es un comportamiento correcto de producción: allí se necesitaría invalidación o escalado compatible.

## Memoria y pendientes antes de integrar

El candidato final conserva dos atlas 2048² y tres 1024² RGBA16F: **88 MiB**, sin contar la geometría desindexada, las capturas ni el target temporal. El atlas grande exploratorio necesitaba 376 MiB solo en texturas. Estos tamaños son memoria GPU, no descarga de archivos.

El prototipo hornea al inicio únicamente para medir viabilidad. No está preparado como pipeline de assets offline y puede causar un pico de carga. Antes de activarlo habría que reducir atlas, exportar los datos previamente, conservar estados de potencia, invalidar datos obsoletos y validar todas las vistas relevantes. El resultado actual demuestra una mejora parcial, no que esta técnica por sí sola alcance 60 FPS.

## Reproducir la prueba aislada

```powershell
npm run test:audit -- e2e/static-area-parity.spec.ts --workers=1
```

Los snapshots `prototype/WarmLightFastPath.tsx.txt` y `prototype/gpu-cost-review.spec.ts.txt` documentan el montaje temporal usado para medir la app. No están conectados al runtime. Para repetir esa integración en una copia de trabajo, el import dinámico del snapshot requiere colocar temporalmente el helper en `src/game/debug/staticAreaBake.ts`; al terminar, restaurar ambos archivos. Usar `GPU_STATIC_BAKE=1`, `GPU_COST_ENTRY_ONLY=1`, `GPU_COST_PHASE=fps-after` y un nuevo `GPU_COST_DIRECTORY`. No publicar esos snapshots: no gestionan cambios de iluminación ni errores de horneado como una función de producto.

## Comprobaciones finales

Pasaron typecheck, lint, 341 pruebas unitarias en 101 archivos, build y los tres E2E de paridad (dos del renderizador vigente y uno del prototipo). La prueba del prototipo registró cambios acumulados de 299.828 niveles de canal para irradiancia almacenada y 790.628 para respuesta especular dinámica, ambos no nulos. El E2E del control final terminó sin errores de consola. Persisten los avisos previos de Three, Rapier, precisión ANGLE y bundle Game grande (~3,76 MB).

Formato dirigido y `git diff --check` aprobados; no se ejecutó el formato global de reportes antiguos. Los hashes de los archivos del runtime restaurados y del E2E de medición coinciden con las copias anteriores al experimento. No se promete paridad en emergencias, recorridos completos ni otras GPU: el prototipo no está integrado.
