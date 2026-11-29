# Bitácora de Mike — iteraciones

Una entrada por iteración importante. Sirve como evidencia de refinamiento iterativo y de dirección de la IA.

## Plantilla

**Fecha / integrante:**
**Objetivo:**
**Prompt o técnica usada** (ej. few-shot, cadena de pensamiento, rol):
**Resultado de la IA:**
**Qué estaba mal o faltaba:**
**Ajuste que hice (prompt o código):**
**Resultado final:**

---

## M1 Preparación <fecha 2026-11-26>

Técnica de prompting: few-shot
Prompts usados: Uno, para resumir el proyecto y entender el contexto
Qué falló o faltó: Nada
Qué cambié yo a mano: Solo hice el prompt a mano
Resultado:
Proyecto: juego 2D por turnos estilo Worms donde dos jugadores ensamblan criaturas en el laboratorio de Víctor Frankenstein y combaten con cañón, granada o rayo en un campo gótico pixel art (Phaser 3 + Vite + Vitest).
Reglas duras: trabajar siempre en rama <nombre>/<tarea> (nunca main), mantener src/core/ puro (sin Phaser, DOM ni aleatoriedad sin inyectar), dejar el balance en data/\*.json y las constantes en constants.js, y no debilitar tests ni añadir dependencias sin permiso.
Convenciones: seguir TDD con nombres de tests en español, pasar lint + test + build antes de dar por terminado, respetar la propiedad de archivos de cada miembro, consultar Context7 antes de usar APIs dudosas y responder en español.
Lo que aprendí: El contexto del proyecto.
Qué sigue:Guia de sprites

---

## M2 Guía de sprites 2026-11-26

Técnica de prompting: contexto y restricciones, con formato de refinamiento iterativo
Prompts usados: 1 (Build)
Qué falló o faltó: El archivo generado cumplió con prácticamente todas las especificaciones y restricciones desde la primera iteración. El único detalle menor es que los nombres de archivo de ejemplo (`head_eye.png`, `torso_tesla.png`, etc.) fueron inferidos por el modelo al no tener el contenido exacto de `data/parts.json` en el contexto.
Qué cambié yo a mano: Ningún cambio estructural necesario; solo verificar que los ejemplos de nombres (`head_eye.png`, `torso_tesla.png`, `arms_cannon.png`, `legs_iron.png`) coincidan exactamente con los valores `sprite` definidos en `data/parts.json`.
Resultado: docs/sprites.md de una página; PR mike/sprite-guide
Lo que aprendí: Estandarizar un lienzo base de 32 × 32 px y definir puntos de unión centrados de 8 px (x = 12…19) con fondo transparente permite apilar y combinar modularmente cualquier cabeza, torso, brazos y piernas sin desfases visuales ni retoques manuales. Además, dar un prompt estructurado con feedback técnico preciso y restricciones claras evita tener que hacer múltiples iteraciones.
Qué sigue: M3 creatureView y selectores.

---

## M3 creatureView y selectores del Laboratorio 2026-11-24

Técnica de prompting: contexto y restricciones, con formato de refinamiento iterativo, consulta a Context7 (MCP) y revisión con subagente
Prompts usados: 6 (A1 Plan, A2 Build, A3 Build, B1 Plan, B2 Build + 1 subagente revisor en Build)
Qué falló o faltó: La revisión del subagente detectó un bloqueante en `LabScene.js` (el botón «Listo» solo hacía `console.warn` y faltaba el flujo de dos jugadores hacia `Battle`); se corrigió de inmediato y quedaron pendientes los puntos marcados como «conviene corregir» y «opcional».
Qué cambié yo a mano: Revisé los diffs en VS Code y probé el laboratorio en el navegador; el subagente aplicó la corrección del bloqueante en `LabScene.js` (flujo para Jugador 1 y Jugador 2 con `this.scene.start('Battle', { players })` usando solo `name` y `partIds`).
Resultado: `src/ui/creatureView.js` y `src/scenes/LabScene.js` listos con refinamiento iterativo #1 (A2 → A3) y bloqueante resuelto; lint, pruebas (53/53) y build en verde; PR `mike/lab-selection`
Lo que aprendí: Apilar piezas en un `Container` desde el centro de los pies y separar la vista de `LabScene` permite reutilizar `createCreatureView` y `setFacing` en el combate sin duplicar lógica, y revisar con un subagente ayuda a detectar a tiempo contratos incompletos entre escenas.
Qué sigue: M4 panel de estadísticas en el Laboratorio.

---

## M4 Panel de estadísticas 2026-11-25

Técnica de prompting: contexto y restricciones, con formato de refinamiento iterativo
Prompts usados: 1 (Build)
Qué falló o faltó: Se me olvidó correr las pruebas (`npm test`); en lo funcional el panel mostró Vida, Movilidad, Resistencia en porcentaje, Daño como multiplicador y el nombre del arma actualizándose en tiempo real desde la primera ejecución.
Qué cambié yo a mano: Nada; solo probé cambiar partes en el navegador y comparé los valores mostrados contra el cálculo manual.
Resultado: Panel de estadísticas y nombre del arma integrados en `src/scenes/LabScene.js` usando `computeStats` y `data/weapons.json`; lint y build en verde (pruebas pendientes de correr); PR `mike/lab-stats`
Lo que aprendí: Delegar el cálculo de estadísticas a `computeStats` en `core` mantiene `LabScene.js` enfocada solo en la interfaz y evita duplicar reglas del juego, además de que no debo olvidar correr `npm test` como parte de la verificación.
Qué sigue: M5 flujo de 2 jugadores hacia el Combate.

---

## M5 Flujo de 2 jugadores hacia el Combate 2026-11-25

Técnica de prompting: contexto y restricciones, con formato de refinamiento iterativo y consulta a Context7 (MCP)
Prompts usados: 1 (Build)
Qué falló o faltó: Nada en el código ni en las verificaciones (`npm run lint`, `npm test` 53/53 y `npm run build` pasaron); quedó pendiente la prueba manual en el navegador.
Qué cambié yo a mano: Nada; se aplicó la lectura de `data.players ?? []` en `init`, los textos y botones para Jugador 1 ("Listo") y Jugador 2 ("¡A pelear!"), el reinicio con los `partIds` del primero y el arranque de `Battle` con ambos jugadores, guardando `partIds` para confirmados y `selectedIndices` para el jugador activo unificados por `getPartIds`.
Resultado: Flujo de dos jugadores implementado en `src/scenes/LabScene.js` respetando el contrato `{ name, partIds }`; lint, pruebas (53/53) y build en verde (falta prueba manual en navegador); PR `mike/lab-flow`
Lo que aprendí: El flujo se resolvió reiniciando la escena con los `partIds` del Jugador 1 y unificando confirmados con la selección activa vía `getPartIds` sin pasar `stats` ni sprites; Context7 confirmó `restart(data)`.
Qué sigue: M6 pantalla de controles y M7 sprites finales.

---

## M6 Pantalla de controles 2026-11-26

Técnica de prompting: contexto y restricciones, con formato de refinamiento iterativo
Prompts usados: 1 (Build)
Qué falló o faltó: Nada; se creó `ControlsScene.js`, se registró en `main.js`, `BootScene` redirige a `"Controls"`, el avance con clic o Enter hacia `"Lab"` funcionó, y la validación con gente externa confirmó que los controles se entienden sin ayuda.
Qué cambié yo a mano: Nada en el código; solo probé el flujo completo en el navegador y le pedí a personas externas que leyeran la pantalla para verificar que se entendiera.
Resultado: Pantalla de controles implementada en `src/scenes/ControlsScene.js` y conectada en `src/main.js` y `src/scenes/BootScene.js`; lint y build en verde; PR `mike/controls-screen`
Lo que aprendí: Presentar las reglas de movimiento (8 s), ataque (15 s), viento y condición de victoria en textos breves y claros permite que alguien sin contexto entienda cómo jugar de inmediato.
Qué sigue: M7 sprites finales y carga de texturas.

---

## M7 Sprites finales y carga de texturas 2026-11-26

Técnica de prompting: contexto y restricciones, con formato de refinamiento iterativo
Prompts usados: 1 (Build)
Qué falló o faltó: Los PNG aún no estaban listos porque los sprites en pixel art se delegaron a Ale Chacon; el juego siguió funcionando con los rectángulos de respaldo gracias al listener `loaderror` y al `console.warn`.
Qué cambié yo a mano: Delegué el dibujo de los sprites a Ale Chacon y dejé lista la carpeta `public/assets/sprites/` para que cuando se agreguen los PNG se carguen sin modificar código.
Resultado: Precarga desde `data/parts.json` con manejo de `loaderror` en `src/scenes/BootScene.js` y carpeta `public/assets/sprites/` preparada; lint y build en verde; PR `mike/sprites`
Lo que aprendí: Escuchar `loaderror` en `preload()` y mantener piezas de respaldo desacopla el avance de código de la entrega de arte y permite sumar los PNG después sin cambios adicionales.
Qué sigue: M8 ajuste de balance y pulido.

## M7 Sprites finales y carga de texturas (prueba con PNG) 2026-11-26

Técnica de prompting: contexto y restricciones, con formato de refinamiento iterativo
Prompts usados: 1 (Build) en la implementación base (sin cambios de código al entrar los PNG)
Qué falló o faltó: En la primera pasada los PNG todavía no existían y se usaban rectángulos de respaldo con aviso de `loaderror`; ya con los archivos PNG colocados en `public/assets/sprites/`, se probó de nuevo y las texturas cargaron correctamente en lugar de los respaldos.
Qué cambié yo a mano: Coloqué los sprites PNG en `public/assets/sprites/` y verifiqué en el juego que las piezas se cargan y encajan con los sprites reales.
Resultado: Carga de sprites PNG probada y funcionando en `BootScene` y `createCreatureView` sin modificar código adicional; PR `mike/sprites`
Lo que aprendí: Dejar lista la precarga con respaldo desde el inicio permite incorporar los PNG finales y validar el resultado visual sin rehacer la lógica de carga.
Qué sigue: Cierre del proyecto, QA, reporte y presentación.

---

## M8 Ajuste de balance y pulido 2026-11-26

Técnica de prompting: contexto y restricciones, con formato de refinamiento iterativo y uso de skill (`add-part`)
Prompts usados: 1 (Build)
Qué falló o faltó: El reporte inicial de `npm run balance` marcó con `REVIEW` a `arms_cannon` (+18.4%), `torso_stitched` (+18.2%), `arms_bolt` (-17.1%) y `torso_light` (-22.8%), y no contemplaba la movilidad; tras aplicar el prompt respetando los rangos de `add-part`, la regla de compensación y el cuidado sobre `torso_light`, el balance quedó correcto y las pruebas pasaron.
Qué cambié yo a mano: Nada en el código; solo corrí `npm run balance` para obtener el reporte y verifiqué `npm test` y `npm run balance` tras el ajuste.
Resultado: `data/parts.json` ajustado con pruebas en verde y `npm run balance` sin desvíos críticos pendientes; PR `mike/balance-polish`
Lo que aprendí: Revisar el balance numérico con `npm run balance` y la skill `add-part` ayuda a equilibrar partes atípicas sin perder de vista la regla de bonos/penalizaciones ni la movilidad que el script no evalúa.
Qué sigue: C1 Pantalla de titulo

---

## C1 Pantalla de título 2026-11-26

Técnica de prompting: contexto y restricciones, con formato de refinamiento iterativo y revisión con subagente
Prompts usados: 2 (Plan, Build) + 1 subagente revisor en Build (más prompt de corrección de hallazgos)
Qué falló o faltó: La revisión del subagente no marcó bloqueantes, pero señaló puntos de mejora (duplicación de `SLOTS`, números mágicos de animación sin nombrar, posible doble disparo entre clic y Enter, un `return` sin uso en `createShowcaseCreature` y un cambio ajeno en la bitácora) que se mandaron corregir; la precarga de sprites y los 12 `loaderror` esperados siguieron funcionando sin tocar `background.js` ni `creatureView.js`.
Qué cambié yo a mano: Probé la portada en el navegador y solicité la corrección de los hallazgos del subagente en `BootScene.js`, manteniendo fuera del PR los cambios ajenos.
Resultado: `BootScene.js` rediseñado como portada animada con fondo reutilizado vía `createBackground`, dos criaturas mirándose con `createCreatureView` y `setFacing`, tweens, acceso a `Controls` con clic o Enter, limpieza en `shutdown` y observaciones del revisor atendidas; lint y build en verde; PR `mike/title-screen`
Lo que aprendí: Reutilizar `createBackground` en `BootScene` conectando su `update(delta)` y `destroy()` al ciclo de vida de la escena permite animar el escenario sin duplicar lógica ni tocar `background.js`, y pasar el código por `@code-reviewer` ayuda a pulir detalles antes de cerrar el PR.
Qué sigue: Cierre del proyecto, QA, reporte y presentación.
