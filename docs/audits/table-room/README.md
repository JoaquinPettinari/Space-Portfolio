# Rendimiento de la sala completa mirando la mesa

Medición con Chromium, Intel UHD Graphics (ANGLE D3D11), 1280 × 720 y DPR 1.
La sala completa permanece activa. Se llega caminando con entrada real y se
comprueba la orientación de cámara y el indicador de interacción con la mesa.
Movimiento reducido activado para estabilizar el fondo y el holograma.

Cada vista tiene tres tandas de 150 cuadros, precedidas por 30 de calentamiento.
Los resultados siguientes usan la mediana de las tres medianas, sin perfilador
GPU activo. FPS = 1000 / tiempo de cuadro; no es un promedio de FPS instantáneos.

| Variante                          | Mirando superficie de mesa | Mirando holograma  |
| --------------------------------- | -------------------------- | ------------------ |
| Original                          | 31,5 ms / 31,7 FPS         | 27,9 ms / 35,8 FPS |
| Holograma optimizado              | 28,5 ms / 35,1 FPS         | 26,7 ms / 37,5 FPS |
| Holograma + profundidad selectiva | 23,5 ms / 42,6 FPS         | 24,6 ms / 40,7 FPS |

La mediana de los p95 pasó de 41,3 a 31,7 ms mirando la mesa y de 36,7 a
32,6 ms mirando el holograma. Sigue sin alcanzar 60 FPS en esta GPU.

## Cambio de renderizado

El perfil identificó el metal de la mesa y un lote del techo como superficies
costosas. `bridgeDepthPrepass` reutiliza `installOpaqueDepthProxy` para tres lotes
opacos medidos: metal y grafito de la mesa y `APPROVED_CEILING_7`. Primero escribe
su profundidad sin color; el sombreado completo evita parte de los píxeles que
terminarían tapados. Conserva geometría, materiales, texturas, luces y resolución.
Se instala antes de los hooks de iluminación y se limpia al desmontar, también
con StrictMode. No afecta raycasting ni dispone geometrías compartidas.

El pase añade tres llamadas y 19.968 triángulos baratos respecto del holograma
optimizado: la captura final registra 178 llamadas y 1.089.300 triángulos.
Reducir triángulos no es el único objetivo: evitar sombreado repetido puede
compensar ese pequeño trabajo geométrico adicional.

Las ejecuciones separadas `*-gpu.json` muestran estas medianas por dibujo:

| Superficie y vista          | Antes    | Después  | Profundidad adicional |
| --------------------------- | -------- | -------- | --------------------- |
| Metal de mesa, mirando mesa | 4,202 ms | 2,172 ms | 0,169 ms              |
| Techo 7, mirando holograma  | 2,168 ms | 1,178 ms | 0,235 ms              |

El perfilador introduce pausas: sus FPS no se usan en la comparación principal.
La suma de medianas de dibujos tampoco equivale a una mediana de cuadro.

## Evidencia y límites

- `original.json`, `optimized.json`, `final.json`: muestras completas sin perfilador.
- `*-gpu.json`: consultas GPU separadas; los dos primeros archivos se generaron
  antes de añadir el campo `profiling`, pero contienen las consultas en `gpu`.
- `*.png`: capturas de ambas vistas; revisión visual sin cambios intencionales
  de iluminación o materiales. No constituye una comparación pixel a pixel.
- Las seis ejecuciones finalizaron sin errores de consola ni excepciones.
- Las posiciones reales se conservan en cada muestra. La navegación física
  produjo unos 4,3 cm de diferencia entre original y final, y hasta 16 cm en
  la captura intermedia. Son resultados aproximados, no poses idénticas ni
  garantía de rendimiento para otros equipos, resoluciones o toda trayectoria.

## Repetir la medición

```powershell
$env:TABLE_PERF_VARIANT='final'
npm run test:audit -- table-room-performance.spec.ts
$env:TABLE_GPU_PROFILE='1'
npm run test:audit -- table-room-performance.spec.ts
```

`TABLE_PERF_VARIANT=original` sustituye únicamente el GLB del holograma por la
geometría original reconstruida; no desactiva las optimizaciones del código.
Las capturas original e intermedia se hicieron antes de instalar el pase nuevo.
Para repetir ese antes/después hay que comparar también esas versiones de código
en un checkout aislado. No hay atajos de rendimiento activos en producción.
