# CDS-R4 — Relay Patch Panel

## Integrado en la app

El panel empieza OFFLINE con tres puntas libres. E aparece y abre la inspección
física únicamente después de revisar los archivos;
arrastrar cada punta a su conector del mismo canal confirma el circuito.
La inspección conserva el modelo de Blender: el enchufe y su cable 3D siguen
al cursor, con las puntas sueltas estacionadas junto al origen izquierdo.
También admite conexión con teclado. La reparación se desbloquea después de
revisar los archivos. Los tres circuitos habilitan Earth Communications automáticamente,
sin botón Restore. Salir con E/Escape conserva el progreso durante la sesión.
Las curvas y conectores al caminar son los mismos que durante la inspección.
El enchufe sigue el punto agarrado, se eleva ligeramente y se alinea antes de
entrar en el socket. El circuito se confirma al finalizar esa inserción de 0,28 s.
El montaje en la app adelanta el panel 0,70 m y cierra sus laterales y fondo,
alineándolo con el mueble de fotografías también desde vistas oblicuas.
El conector se resalta al apuntarlo o arrastrarlo; una entrega fuera de su toma
muestra un aviso rojo breve y devuelve la punta al origen. El recorrido queda
limitado para no plegar el cable sobre su salida. Los halos interpolan sin luces
adicionales y respetan movimiento reducido. La ayuda pasa al borde inferior en
pantallas estrechas para dejar libre el indicador de audio.
Al agarrar una punta, su toma de destino aumenta el contraste antes de llegar
a la zona de encaje. El indicador inferior muestra POWER, SIGNAL y SYNC con
casillas que se marcan al completar cada conexión; comparte la misma textura
de estado, sin añadir mallas ni luces.

Verificación del último ajuste de indicadores: 13 pruebas específicas aprobadas,
TypeScript y lint correctos. Dos intentos E2E se detuvieron antes de inspeccionar
el panel por falta de entrega del movimiento nativo del mouse en Chromium.
La revisión visual de estos últimos indicadores queda pendiente; los resultados
E2E anteriores documentados abajo corresponden al pulido previo.

Verificación de esta revisión: reglas de progresión, buffers y destinos de
cables, alternativa de teclado y geometría exportada. El recorrido Playwright
utiliza arrastre real proyectado sobre los conectores 3D. No se realizó una
nueva medición comparativa de FPS.

Revisión del 4 de diciembre de 2026: 29 pruebas específicas aprobadas,
typecheck, lint y build correctos. Los dos recorridos E2E pasaron en ejecuciones
separadas (bloqueo inicial y reparación 3D completa). El recorrido completo
comprueba destino incorrecto, salida/reentrada, tres conexiones y comunicaciones.
Hubo intentos fallidos por un selector antiguo del test y por preparación inicial
superior a 60 segundos; el selector se corrigió y la espera inicial del recorrido
completo se amplió a 120 segundos. La suite global se interrumpió al no finalizar;
el formato de los archivos modificados pasó, y el chequeo global señaló documentos
históricos ajenos a este cambio antes de interrumpirse.

Pulido posterior: 37 pruebas específicas y el recorrido E2E completo aprobados.
El recorrido comprueba que E no aparece antes de los archivos, registra una vista
lateral cercana, conecta los tres cables con inserción y verifica la reapertura
y las comunicaciones. Se corrigió el anclaje de la ayuda HTML al desplazar el
montaje: debe estar delante de la cámara aunque su disposición sea de pantalla
completa. Las pruebas del asset cubren 135 líneas de visión desde cinco posiciones.

## Exportación para integración

`scripts/assets/export-relay-runtime.py` genera el panel público
`cruz-del-sur-relay-panel.glb` desde la revisión desconectada, sin guardar cambios
en el maestro. Exporta coordenadas mundiales Y-up, sin offset: 1.161.448 bytes,
25.065 triángulos y 24 lotes. Conserva formas y colores PBR, metal y rugosidad;
reduce redondeos subpíxel y convierte la tipografía en geometría plana.
El microrelieve procedural de Blender no se exporta. No incorpora luces,
cámaras, animaciones ni las curvas de muestra.

Las puntas móviles se exportan sentadas en sus enchufes, identificadas por
`userData.relay_channel` (`power`, `signal`, `sync`). Cada canal tiene cuatro
lotes de material. La posición suelta y el desplazamiento al arrastrar se calculan
en la app; la geometría del enchufe permanece compartida.

`scripts/assets/prepare-relay-clearance.ts` genera
`cruz-del-sur-clean-bridge-relay-ready.glb`, retirando los sólidos completos del
viejo remate que cruzaban el borde derecho del panel. Conserva los elementos
estructurales que atraviesan la zona y las imágenes originales. El informe está
en `bridge-clearance.json`; la prueba de visibilidad cubre también ese borde.

`cruz-del-sur-transition-relay-ready.glb` deriva del asset vigente de estantes:
retira 30 componentes completos (6.220 triángulos) correspondientes al nicho
archivado. No recorta triángulos de objetos que atraviesan sus límites. Mantiene
los 64 recursos de imagen, UV, atributos y materiales sin recodificación. La
versión previa queda disponible. Informe: `export.json`.

Validación automatizada: `relayAsset.test.ts` verifica los tres canales, ausencia
de cámaras/luces, presupuesto de geometría, imágenes idénticas y rayo de acceso
desde la pose de inspección sin obstrucción del antiguo nicho. Esta comprobación
no sustituye la revisión funcional/visual de la interacción en el navegador.

## Revisión 2 — ubicación en la entrada izquierda (histórica)

El usuario sustituyó la propuesta junto a comunicaciones por el nicho angosto
con dos cajas, a la izquierda al entrar desde el puente. La composición nueva
está en `cruz-del-sur-relay-port-placement.blend`, abierta en Blender; captura
`relay-port-placement.png`. Es una revisión de autoría, **no integrada en la app**.

Se archivaron y ocultaron 30 piezas del nicho izquierdo, sin borrar la fuente.
Una pared lisa local de 1,43 m cierra ese hueco y recibe el panel a escala 0,70
(aproximadamente 1,29 × 1,02 m). No se repone la antigua pared general detrás
del mueble de la foto. Se conservaron los objetos PORT CORNER, sus UV y fotografías,
los estantes del pasillo y el nicho del lado opuesto.

La tapa abre hacia el lado de la foto, con la bisagra al borde del panel, para
liberar la vista de los tres cables desde el pasillo. El cierre y los colliders
deberán validarse al integrar; no se afirma una prueba física en el navegador.

`cruz-del-sur-relay-panel-v2.blend` conserva además la versión independiente.
Incluye anillos de bayoneta, sellos, estrías de agarre, marcas de cierre,
metal cepillado procedural, acabado más mate y luces cálidas empotradas de estudio.
Los cables conservan su caída central de 7 mm antes de escalar. La fuente v1,
el archivo original de la cabina y los assets públicos no se sobrescribieron.

Generador: `scripts/assets/polish-relay-panel.py`. Importa únicamente colecciones
de estantes y foto del maestro para esta revisión y conserva el resto por separado.
Se revisaron ambos renders y la estructura: tres cables, seis conectores, foto
con UV y colección antigua oculta. Textos y botón siguen siendo una maqueta.

## Primera propuesta (histórica)

Propuesta independiente en `cruz-del-sur-relay-panel-v1.blend`, basada en la
referencia del usuario. Abierta en Blender para revisión; la nave y la app no
se modifican. `relay-panel-preview.png` es el render revisado.

## Ubicación propuesta

Junto al puesto de comunicaciones del lado de estribor, orientado al pasillo.
Preferir un módulo de mantenimiento integrado en el mueble para conservar los
ventanales. La ubicación y escala definitivas deben comprobarse en la escena
completa antes de exportar: este archivo presenta el objeto, no un montaje ya
validado en la nave. Carcasa de estudio: 1,84 × 1,46 m, con profundidad de 17 cm;
se puede ajustar su escala al hueco de la consola.

## Organización

- Housing: carcasa escalonada, junta, tornillería y tapa con pivote de bisagra.
- Socket modules: seis terminales y conectores independientes.
- Patch cables: tres curvas con etiquetas POWER, SIGNAL y SYNC; solo 7 mm de
  caída en el centro, sin ondas ni simulación física.
- Service internals: costillas, mazos secundarios y abrazaderas.
- Interface mockup: textos, estado y botón, separados de la geometría funcional.
- Presentation: pared de prueba, cámara e iluminación; excluir del asset final.

La maqueta muestra los tres cables conectados y el enlace todavía OFFLINE,
pendiente de confirmar RESTORE LINK, como en la referencia. No es aún jugable.

## Propuesta inicial de integración (histórica)

El usuario propone reparar tres circuitos antes de poder enviar una comunicación.
La lógica deberá vivir en TypeScript, compartida con las reglas de la misión;
Blender aporta carcasa, conectores, materiales y pivote de tapa. Los cables
interactivos sustituirán las curvas de muestra y los textos/botones podrán ser
DOM/React accesible. Usar etiquetas además del color. La fase de conexiones
incorrectas o desconectadas debe diseñarse antes de activar el bloqueo real.

Los detalles procedurales del material necesitan horneado o adaptación PBR al
exportar a glTF. No se afirma que el shader de Blender se traslade directamente
a Three. Revisar presupuesto de triángulos, mapas, luces y agrupación estática
antes de cargarlo en la app; el render de estudio no mide FPS del juego.

Generador reproducible: `scripts/assets/build-relay-panel.py`. Conserva una copia
de seguridad si la sesión original tiene cambios sin guardar, crea una escena
separada y guarda el proyecto independiente. Validación de estructura en
`validation.json`: tres curvas de cable y seis conectores separados.

## Estado inicial desconectado en Blender (histórico)

Archivo: cruz-del-sur-relay-port-disconnected.blend. Tres puntas libres, OFFLINE y 0/3; RESTORE LINK inactivo. Los controles RELAY / [canal] drag control deforman sus curvas mediante drivers y desplazan el conector completo. La interacción real de arrastrar y soltar en la app está pendiente; los drivers de Blender no se exportan como lógica de juego. Vista: relay-disconnected.png. Generador: scripts/assets/disconnect-relay-cables.py.
