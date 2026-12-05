# Coste GPU y texturas combinadas — 4 de diciembre de 2026

## Alcance y método

Intel UHD Graphics, ANGLE/D3D11, Chromium, 1280×720, DPR 1 y antialiasing activo.
Entrada real con Pointer Lock; se verifica la orientación de la cámara después
de cada muestra. Tres ventanas de 150 cuadros por vista. Las mediciones de FPS
no activan consultas GPU. No se ejecutan builds o suites en paralelo con ellas.

Los perfiles instrumentados sirven para localizar costes, no como benchmark de
FPS: consultar `profile/before.json` y `profile-after/after.json`. El historial del
observador de desarrollo se amplió de 4.000 a 16.000 muestras porque unos 411
dibujos por cuadro expulsaban las muestras de FRAME antes de acabar la captura.
La primera ejecución falló por esa insuficiencia y se repitió sin reducir las
aserciones. El observador solo se activa explícitamente en desarrollo.

## Qué consume

En la vista frontal inicial, el tiempo GPU medio de FRAME fue 30,84 ms. Los siete
dibujos principales de materiales de la cabina sumaron aproximadamente 14,4 ms:
perfiles estructurales 4,07; esmalte de paredes 2,58; techo 2,11; metal del piso
1,64; antideslizante 1,45; goma 1,31; metal mecanizado 1,25 ms. Las agrupaciones
por nombre son costes de dibujos, no costes exclusivos de una operación shader.

El fondo no fue el coste dominante. Se inspeccionó también la geometría duplicada:
`audit-geometry.mjs` solo encontró ocho triángulos exactamente duplicados en el
esmalte; eliminarlos no justificaría regenerar el asset.

## Experimento

glTF combina rugosidad (canal G) y metal (B) en una misma textura. Se probó
reutilizar su lectura en el shader, incluyendo AO (R) cuando comparte exactamente
el mismo objeto Texture. No se fusionan texturas distintas aunque compartan
imagen; pueden tener otras UV, transformaciones o filtros. Los materiales con
hooks personalizados conservan sus lecturas independientes.

No se modificaron intensidades, colores, normales, reflejos, geometrías, fondo,
resolución ni DPR. Se conservan todos los factores físicos del material.

## Comprobación visual

- Fixture WebGL: 20 escenarios de iluminación/materiales, incluyendo sombras,
  clearcoat, vidrio, mapas separados y UV1 transformadas; ambas variantes de
  `point-light-parity.spec.ts` pasaron con tolerancia máxima de 1/255 por canal.
- Modelo real de cabina: 24 materiales elegibles; cuatro vistas y dos niveles
  de potencia, con reflejo PMREM real. Las ocho comparaciones dieron diferencia
  máxima **cero**. Datos en `cabin-parity.json`.
- Las ejecuciones completas de la app verifican errores de consola y excepciones;
  se conservan las advertencias previas de Three.Clock, Rapier y el compilador ANGLE.

Las comparaciones de píxeles prueban estas vistas y estados, no toda combinación
posible de cámara/material. No sustituyen pruebas de controles o colisiones.

## Datos de rendimiento

Los JSON originales y capturas están en `baseline`, `packed`, `control-repeat`
y `packed-repeat`. `node docs/audits/fps-gpu-dec04/summarize.mjs` genera el resumen
reproducible, sin mezclar los perfiles instrumentados con los FPS.

| Pasada     | Frente control → optimizado | Lateral control → optimizado |
| ---------- | --------------------------- | ---------------------------- |
| Inicial    | 32,7 → 30,7 ms              | 29,5 → 28,5 ms               |
| Repetición | 33,9 → 33,5 ms              | 30,6 → 30,1 ms               |

Se conserva la reutilización exacta de muestras por su bajo alcance y paridad
visual. La repetición solo muestra un 1,2–1,6% menos tiempo de cuadro; está cerca
de la variación entre pruebas y **no demuestra una mejora estable de FPS**. No
se debe anunciar el 6% de la primera pasada como resultado garantizado. El perfil
GPU posterior dio 33,61 ms de frente frente a 30,84 ms iniciales: tampoco prueba
una reducción del tiempo total GPU. Las frecuencias/carga del equipo no están
bloqueadas. Los datos no justifican prometer 60 FPS (16,67 ms).

Esta optimización evita trabajo redundante; el siguiente salto necesita reducir
el coste dominante del sombreado PBR de grandes superficies, preservando la
respuesta especular y verificando visualmente cualquier precálculo.

## Validación de entrega

- `npm run typecheck` y `npm run lint`: sin errores.
- `npm run test -- src/game/rendering/packedMaterialSamples.test.ts src/game/rendering/zeroContributionLights.test.ts --maxWorkers=1`: seis pruebas aprobadas.
- `npm run test:audit -- e2e/point-light-parity.spec.ts --workers=1`: dos pruebas aprobadas, 20 escenarios por variante.
- `npm run test:audit -- e2e/cabin-material-parity.spec.ts --workers=1`: una prueba aprobada, ocho comparaciones reales.
- `npm run build`: aprobado; permanece la advertencia del chunk Game de unos 3,76 MB sin comprimir.
- Prettier sobre los archivos modificados y `git diff --check`: aprobados.
- `npm run test -- --maxWorkers=2`: interrumpido después de varios minutos sin avanzar tras un fallo de la prueba de mangas (5.369 ms). No se declara aprobada la suite completa. La repetición aislada `npm run test -- src/game/world/handSleeve.test.ts --maxWorkers=1` aprobó sus dos pruebas sin modificar código ni aumentar timeouts. La suite global queda pendiente; el fallo bajo carga no se atribuye al cambio de shader.
- `npm run format:check`: detectó formato pendiente en siete JSON anteriores de `docs/assets/bridge-ceiling-study` y `docs/assets/cabin-master/assembly.json`; se interrumpió el recorrido global. No se reformatearon archivos ajenos.

No se ejecutó nuevamente el recorrido de misiones/colisiones completo: el cambio
es exclusivamente de compilación de materiales y observación GPU en desarrollo.
