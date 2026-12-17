# Computadoras del puente

Recorrido local con Chromium y WebGL a 1440 × 810, escala 1. Desde la entrada se pasó por la mesa táctica, el archivo, el panel de relés, comunicaciones, el escritorio personal y recreación. Se usó Skip en comunicaciones y se volvió a caminar con captura real del cursor tras cerrar los diálogos.

- [Objetivo en fase tenue](pulse-low.png), [señal dorada fija con movimiento reducido](beacon.png) y [puntero en el monitor](aim.png).
- [Archivo](archive.png), [comunicaciones](comm.png), [puesto personal](personal.png) y [terminal recreativa](arcade.png).

Al alternar la preferencia de movimiento en la misma escena se comprobó el pulso en siete capturas sucesivas. La vista general del archivo y el formulario inicial de contacto quedaron sin desplazamiento vertical. El recorrido no registró excepciones ni errores de consola. Se observaron avisos de precisión de shaders y API obsoletas de Three y física.

## Coste observado

En la vista del objetivo desde el lado izquierdo de la mesa, antes y después se registraron 144 llamadas de dibujo, 388 geometrías, 206 texturas y 47 programas. Los triángulos visibles pasaron de 621 968 a 622 064. Cada uno de los dos monitores visibles pasó de 2 a 50 triángulos, con un solo material por monitor. La textura compartida sigue midiendo 1536 × 1024. El archivo servido pasó de 147 966 a 229 708 bytes. No se añadieron luces ni pases de renderizado. Estos contadores no demuestran equivalencia de FPS.

Para repetir la comparación, seguir el recorrido de `e2e/journey.spec.ts` hasta cerrar la mesa, caminar a X −2,4 y Z −3,6 y mirar hacia (−1,35, 1,7, −6,8). Leer `window.__GAME_DEBUG__.snapshot()` en desarrollo con movimiento reducido y sin apuntar al archivo. El encuadre, los recursos cargados y los contadores pueden variar durante el recorrido.

## Interfaces activas

Se compararon los monitores con las referencias de [perfil y proyectos](../../referencias/interfaz/perfil-y-proyectos.png) y [comunicaciones](../../referencias/interfaz/comunicaciones.png). Las capturas de pantalla completa muestran el encuadre del juego. Las vistas de detalle muestran los componentes a tamaño nativo.

| Puesto | Puente                                         | Detalles                                                                                                                                   |
| ------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| SYS 01 | [Archivo central](interface/game-archive.png)  | [Perfil](interface/profile.png), [proyecto](interface/detail.png), [experiencia](interface/work.png), [formación](interface/education.png) |
| SYS 02 | [Comunicaciones](interface/game-comm.png)      | [Mensaje y estado del relé](interface/comm.png)                                                                                            |
| SYS 03 | [Puesto personal](interface/game-personal.png) | [Aplicaciones](interface/personal.png), [CV](interface/cv.png), [galería](interface/gallery.png)                                           |
| SYS 04 | [Recreación](interface/game-arcade.png)        | [Consola](interface/arcade.png), [señal resuelta](interface/solved.png)                                                                    |

En Chromium a 1440 × 810 y escala 1 se recorrió el puente con teclado y mouse, siguiendo la ruta de `e2e/journey.spec.ts` y terminando en el cuarto puesto como en `e2e/recreation.spec.ts`. Se revisaron cuatro secciones del archivo, se conectaron los tres circuitos, se eligió Skip sin enviar mensajes y se descargó el CV. Se comprobó el cierre de las cinco misiones, el comando de ayuda, la resolución del puzzle y la recuperación del cursor. No hubo errores de consola ni excepciones. La prueba registró cero solicitudes a la API de contacto.

Las nueve vistas muestreadas dentro del puente no desbordaron su panel principal. En otra pasada se revisaron los componentes de forma aislada, incluidas las dos fichas de proyecto, los cuatro empleos, las ventanas personales, el estado de omisión del mensaje, la salida de la consola y los canales de señal. Los textos largos de los proyectos, el historial y las imágenes ampliadas conservan desplazamiento interno.

Las vistas del archivo registraron 102 llamadas de dibujo de WebGL. Comunicaciones registró 110, el puesto personal 117 y recreación 108. Se observaron 51 programas WebGL en los cuatro puestos. Las cámaras y la visibilidad de la escena cambian de un puesto a otro. Estos contadores no miden la rasterización del DOM ni demuestran una tasa de cuadros sostenida. El rediseño no añade geometría, luces, pases WebGL ni bucles de animación.
