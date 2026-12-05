# Especialización LTC difusa — 4 de diciembre de 2026

## Resultado

Se retiró del runtime. La equivalencia de imagen pasó, pero no se obtuvo una
mejora de FPS que justifique conservar la modificación del shader.

| Variante                      | Frente, ms         | Lateral, ms        |
| ----------------------------- | ------------------ | ------------------ |
| Base                          | 30,6 / 30,1 / 30,3 | 29,9 / 28,5 / 28,3 |
| LTC difuso sin base de cámara | 34,6 / 31,4 / 33,8 | 30,4 / 27,8 / 29,2 |
| Control final                 | 31,6 / 32,6 / 32,4 | 29,2 / 29,5 / 29,5 |

Intel UHD, ANGLE/D3 D11, Chromium, 1280×720, DPR1. Tres ventanas de 150 cuadros,
entrada nativa y orientación comprobada. Sin profiling GPU ni tests/builds
concurrentes. Fondo animado, luces y materiales originales.

## Qué se probó

Para el lóbulo difuso, Three llama a LTC_Evaluate con matriz identidad. Se puede
calcular la integral vectorial directamente en espacio de vista y sustituir el
componente Z por -dot(normal, integral). El signo negativo conserva la base
reflejada de Three, cuyo segundo vector es -cross(N,T1). Así se evitan la base
dependiente de cámara y cuatro transformaciones de esquinas por luz rectangular.
El lóbulo especular no cambia. No se crean texturas ni buffers adicionales.

Dos pruebas nuevas verificaron el contrato del chunk y la identidad numérica
para nueve combinaciones de normales/vistas. Los E2 E de paridad pasaron en 22
escenarios (incluyendo cámara perpendicular/rasante, vidrio, normal maps y
clearcoat) y ocho vistas/estados de la cabina real. En estas últimas el máximo
error fue cero (`cabin-parity.json`). Esto no prueba beneficio GPU.

La primera integración falló correctamente las pruebas: usaba un comentario
como ancla, pero el build de Three elimina comentarios. Se corrigió usando la
firma de la función. Se interrumpió ese E2 E inicial y se repitieron correctamente
pruebas unitarias y los cuatro E2 E antes del benchmark válido.

Los datos originales están en `baseline`, `candidate` y `control`. El hook de
producción volvió al estado anterior, preservando la reutilización de texturas
combinadas y las optimizaciones previas.
