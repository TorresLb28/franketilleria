# Bitácora de Debanhi — iteraciones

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

## D5 HUD de combate 2026-11-29

Técnica de prompting: contexto y restricciones, refinamiento iterativo y consulta a Context7 (MCP) para APIs de Graphics y Text de Phaser.
Prompts usados: 1 (Build) con un refinamiento posterior por feedback.
Qué falló o faltaba: el contador de D3 solo mostraba el tiempo de movimiento; no había vida, nombre de jugadores, turno, fase ni viento en pantalla.
Qué cambié yo a mano: pedí que el HUD solo dibujara los datos recibidos, que la fase llegara desde la escena como «Moviéndote» o «Apuntando» y que los textos fueran Arial con colores claros sobre el cielo oscuro. Revisé que los paneles se dibujen una sola vez y que `setText` solo se llame cuando cambia el valor.
Resultado: `src/scenes/Hud.js` con `Hud(scene)` y `update({ players, currentName, phase, timeLeft, wind })`, barras de vida con hp numérico, turno, fase, tiempo y flecha de viento; `npm run lint`, `npm test` (53/53) y `npm run build` en verde en `debanhi/hud`.
Lo que aprendí: separar la presentación de las reglas permite que el HUD sea reutilizable y que D4 pueda seguir manejando la física sin conocer la interfaz.
Qué sigue: integrar este HUD con el apuntado y el proyectil de D4.

---

## D4 + D5 integrados 2026-11-29

Técnica de prompting: revisión del estado con Git, recuperación de rama, restricciones explícitas de conservación y verificación con lint, tests y build.
Prompts usados: 1 (Build) con feedback de integración: conservar D3/D4, no tocar `LabScene.js`, no implementar daño y compartir el viento con el proyectil.
Qué falló o faltaba: el commit de D4 (`56c86b2`, apuntado/potencia/proyectil) estaba en `debanhi/shooting` y no estaba en la rama de trabajo; además, los textos antiguos de D4 podían solaparse con el HUD nuevo.
Qué cambié yo a mano: creé `debanhi/combat-integration`, recuperé `src/scenes/Projectile.js` y las constantes de D4, fusioné `src/scenes/BattleScene.js` conservando fondo, terreno, criatura, apuntado con mouse/flechas, carga de 1.5 s, disparo con Espacio, gravedad, viento, explosión naranja de 300 ms y evento `explode`. Unifiqué `this.wind` para el HUD y el proyectil, y añadí el límite `y < 0` para que salir del mundo también incluya ir por encima de la pantalla.
Resultado: D2, D3, D4 y D5 funcionando juntos en la misma escena, con la barra de potencia visible solo mientras se mantiene Espacio; `npm run lint`, `npm test` (53/53) y `npm run build` en verde. No se modificó `LabScene.js` ni se añadió daño.
Lo que aprendí: cuando la interfaz y la física necesitan el mismo dato, hay una sola fuente (`this.wind`) para que el HUD no contradiga al proyectil; recuperar código desde otra rama es más seguro que reescribir una mecánica ya probada.
Qué sigue: retirar la lectura inferior duplicada que señaló el feedback visual.

---

## Ajuste visual del HUD 2026-11-29

Técnica de prompting: refinamiento iterativo por feedback visual. No pude ver la imagen adjunta, así que inferí la zona marcada por el contexto de la escena.
Prompts usados: 1 (Build) con una corrección corta.
Qué falló o faltaba: quedaban dos lecturas del mismo estado: el HUD superior y los textos inferiores de D4, y el usuario indicó que con lo de arriba era suficiente.
Qué cambié yo a mano: quité la creación y actualización de `timerText` y `windText` en `src/scenes/BattleScene.js`, y limpié `timerY`, `windY` y `fontSize` del objeto `HUD` en `src/scenes/battleConfig.js`. Conservé `powerText`, la barra de potencia y `Hud.update`.
Resultado: solo el HUD superior muestra vida, turno, fase, tiempo y viento; la barra de potencia aparece al cargar. `npm run lint`, `npm test` (53/53) y `npm run build` en verde.
Lo que aprendí: cuando dos capas muestran lo mismo, conviene quedarse con la que tiene mejor jerarquía visual y eliminar la duplicada en lugar de moverla.
Qué sigue: D6, conectar jugadores reales, daño y turnos desde `core`.

---

## D4 Plan de la mecánica de ataque 2026-11-29

Técnica de prompting: modo Plan con contexto y restricciones; lectura de `AGENTS.md`, `docs/design.md` (sección Combate) y `data/weapons.json`.
Prompts usados: 1 (Plan, solo lectura y sin código).
Qué falló o faltaba: estaba listo el `Fighter` que camina y `data/weapons.json` con cañón, granada y rayo, pero no había diseño de la mecánica de ataque ni implementación.
Qué cambié yo a mano: pedí la propuesta con ángulo desde la boca del arma al mouse (o ↑/↓), barra de potencia de 0 a 1 en 1.5 s, velocidad inicial `potencia * MAX_POWER_SPEED` y actualización con `vy += GRAVITY * weapon.gravity * dt` y `vx += wind * WIND_ACCEL * weapon.windFactor * dt`. También pedí indicar cuándo explota: terreno, criatura o salida del mundo, sin escribir código.
Resultado: propuesta aprobada con una sola acción de ataque por turno, uso de `delta`, daño delegado a D6 y constantes de física ubicadas en `battleConfig.js` para no tocar `src/core/`.
Lo que aprendí: separar la decisión de diseño de la implementación permite validar fórmulas y fronteras antes de mover archivos, y respetar la propiedad de `data/` y `src/core/`.
Qué sigue: implementar apuntado, potencia y disparo del cañón.

---

## D4 Apuntado, potencia y disparo del cañón 2026-11-29

Técnica de prompting: contexto y restricciones, refinamiento iterativo y consulta a Context7 (MCP) para APIs de Phaser (eventos de teclado, `Graphics.lineBetween` y `update(time, delta)`).
Prompts usados: 1 (Build) con valores y límites explícitos.
Qué falló o faltaba: no había línea de apuntado, barra de potencia ni proyectil; `BattleScene` todavía no mostraba el viento de prueba y solo se movía el `Fighter`.
Qué cambié yo a mano: pedí `MAX_POWER_SPEED = 900`, `POWER_CHARGE_TIME = 1.5` y `WIND_ACCEL = 12` en `battleConfig.js`, una línea de 60 px desde la criatura, mouse y ↑/↓ a 60°/s, carga con Espacio y disparo al soltar. Restringí el trabajo a `BattleScene.js`, `Projectile.js` y `battleConfig.js`, con `cannon` de `data/weapons.json` y viento fijo de prueba `4`.
Resultado: `src/scenes/Projectile.js` con posición, velocidad, arma y `update(delta, wind, terrain)`; `BattleScene.js` apunta, carga y dispara con `hasFired` como guardia de un solo ataque. `npm run lint`, `npm test` (53/53) y `npm run build` en verde en `debanhi/shooting`.
Lo que aprendí: consultar Context7 antes de usar eventos de `Key` y `Graphics` evita inventar APIs de Phaser, y pasar `delta` a la física mantiene la velocidad estable aunque cambie el frame rate.
Qué sigue: hacer visible la explosión y emitir el evento para D6.

---

## D4 Explosión visible y evento `explode` 2026-11-29

Técnica de prompting: refinamiento iterativo por feedback, con restricciones de archivos y de alcance.
Prompts usados: 1 (Build) con corrección concreta sobre la explosión y la salida del mapa.
Qué falló o faltaba: el impacto solo destruía el proyectil, no emitía nada para D6; la explosión era amarilla y escalada, y una salida lateral o por debajo de `WORLD_HEIGHT` no quedaba marcada como impacto sin daño.
Qué cambié yo a mano: pedí un círculo naranja del radio de `weapon.radius` que se desvanece en 300 ms, el evento de escena `"explode"` con `{ x, y, weapon }` y `outOfBounds: true` cuando corresponde. Añadí `clearProjectile()` para que no quede un proyectil vivo mientras hay otro en vuelo, sin llamar a `resolveExplosion`.
Resultado: `EXPLOSION` quedó con `durationMs: 300` y color `0xff8c1a`; `Projectile.createImpact` centraliza el payload y `BattleScene.updateProjectile` emite `"explode"` antes de mostrar el círculo. `npm run lint`, `npm test` (53/53) y `npm run build` en verde; el build solo mostró el aviso conocido de chunk >1500 kB.
Lo que aprendí: un evento de escena desacopla la física del daño futuro, y marcar los impactos fuera de límites con una bandera evita que D6 aplique daño a un punto que nunca tocó el campo.
Qué sigue: D6, suscribirse a `"explode"` y conectar `resolveExplosion` con jugadores y turnos reales desde `core`.

---

## D7 Integración completa del combate 2026-11-29

Técnica de prompting: modo Plan en solo lectura para aprobar la máquina de estados y modo Build con restricciones explícitas y refinamiento por feedback. Consulta previa de `AGENTS.md` y `docs/design.md` para respetar la propiedad de archivos y el contrato Lab -> Battle.
Prompts usados: 1 (Plan, sin código) aprobado con MOVE, ATTACK, FLIGHT y RESOLVE; 1 (Build) con jugadores de prueba, TurnManager, viento, daño, agua y pantalla final D7.
Qué falló o faltaba: `BattleScene` seguía usando el cañón fijo, `TEST_WIND` y jugadores de HUD de prueba; `Fighter` dibujaba un rectángulo y duplicaba su propio presupuesto de movimiento; no había daño, muerte por agua ni detección de ganador.
Qué cambié yo a mano: pedí que `init(data)` leyera `data.players` con dos rosters de prueba por defecto, que cada jugador se construyera con `buildCreature` y que el HUD mostrara nombre, vida, turno, fase, tiempo y viento reales. También pedí que las criaturas usaran `createCreatureView` y `setFacing`, que el viento viniera de `nextWind()`, que el daño usara `calcDamage` con `Phaser.Math.Distance.Between` y texto flotante, que caer bajo `WATER_LEVEL` pusiera `hp` a 0 y que `TurnManager` decidiera el fin del combate. Mantuve una sola acción de ataque por turno y no toqué `src/core/` ni `LabScene.js`.
Resultado: `src/scenes/BattleScene.js` quedó integrado con las cuatro fases, el evento `"explode"`, el daño real y la pantalla final D7 como overlay con ganador o empate y regreso al Laboratorio; `src/scenes/Fighter.js` usa las piezas del laboratorio; `src/scenes/battleConfig.js` recibió las constantes de texto de daño y de pantalla final. Decisión clave: reconstruyo `TurnManager` con la lista rotada desde el atacante para que `next()` salte al siguiente combatiente vivo sin repetir reglas de turno en la escena. `npm run lint`, `npm test` (53/53) y `npm run build` en verde; el build solo mostró el aviso conocido de chunk mayor a 1500 kB.
Lo que aprendí: delegar las fórmulas a `core` y dejar que la escena solo entregue distancias y lea estados evita que el HUD, la física y el daño contradigan al mismo turno; rotar la lista antes de crear `TurnManager` conserva el orden alternado incluso cuando el atacante queda fuera.
Qué sigue: probar manualmente una partida completa en el navegador y revisar el rebote de la granada, que `Projectile` todavía no aplica.

---

## D7 Pantalla de resultado con botón 2026-11-29

Técnica de prompting: modo Build con restricciones estrictas de archivo, inspección previa del código y recuperación desde Git. Antes de editar pedí analizar `BattleScene.js`, `TurnManager` y la transición al Laboratorio para no inventar APIs ni tocar escenas compartidas.
Prompts usados: 1 (Plan, solo lectura) para ubicar `isOver`, `winner`, `isDraw` y la limpieza; 1 (Build) para implementar el panel, el botón y las guardas; 1 (Build) para registrar esta iteración en la bitácora.
Qué falló o faltaba: la rama de trabajo estaba en un estado D3 y no contenía el D4/D5/D6 integrado, aunque existía en el commit `9249cf7` de `debanhi/integration`; además, el overlay anterior solo mostraba un texto para volver, sin botón ni protección contra creación repetida, y el listener global de puntero podía duplicar la salida.
Qué cambié yo a mano: recuperé desde Git `src/scenes/Fighter.js`, `src/scenes/Hud.js`, `src/scenes/Projectile.js`, `src/scenes/battleConfig.js` y esta bitácora para conservar las iteraciones previas. Después edité solo `src/scenes/BattleScene.js`: `showFinalScreen()` usa `resultShown` como guardia, lee `turns.isDraw` para «¡Empate!» y `turns.winner.name` para «¡Ganó <nombre>!», y crea un botón «Volver al laboratorio» que llama a `returnToLab()`. Añadí `isLeaving` para no iniciar la escena dos veces, corté `update()` y `checkWaterDeaths()` en `PHASE.END` y desregistré en `shutdown` los listeners de ENTER, Espacio, `explode` y del botón. No creé `ResultScene.js` ni modifiqué `src/main.js`.
Resultado: el fin de combate detectado por `turns.isOver` muestra un panel semitransparente con el resultado real y un botón que vuelve a la escena Lab existente; la partida deja de avanzar y el panel no se recrea. Decisión clave: el botón vive dentro de `BattleScene` porque `src/main.js` solo registra Boot, Controls, Lab y Battle, y tocar ese archivo compartido habría afectado a todo el equipo. Verifiqué `npm run lint` limpio, `npm test` 53/53, `npm run build` correcto con el aviso conocido de chunk mayor a 1500 kB y `git diff --check` sin avisos.
Lo que aprendí: antes de dar por cierta una iteración hay que comprobar el árbol de trabajo real, porque una rama puede no contener commits ya hechos; recuperar la base desde Git es más seguro que reescribir mecánicas probadas. También aprendí que una guardia de salida (`isLeaving`) evita el doble `scene.start` cuando varios controles pueden disparar la misma transición.
Qué sigue: probar manualmente el clic del botón en el navegador con un empate y con un ganador real del Lab, y revisar que no queden timers de Phaser pendientes en escenas vecinas.

---

## D8 Comportamiento de granada y rayo 2026-11-29

Técnica de prompting: modo Build con contexto y restricciones estrictas de archivos; antes de editar pedí revisar el código existente y detectar que la rama estaba en D3. Pregunté una única duda sobre la base a recuperar y el usuario aprobó traer `Fighter.js` y `Hud.js` desde D7 además de los tres archivos permitidos.

Prompts usados: 1 (Build) con los requisitos de `weapon.gravity`, `weapon.windFactor`, rebotes, espoleta y guardia anti doble explosión; 1 (Build) para registrar esta entrada en la bitácora.

Qué falló o faltaba: `debanhi/weapons` no contenía `Projectile.js` ni el daño/turnos de D6, aunque estaban en el commit `e81e51a` de `debanhi/results`; además, el proyectil heredado solo explotaba al primer contacto, así que la granada no rebotaba ni expiraba y el rayo no se distinguía del cañón más que por sus datos.

Qué cambié yo a mano: recuperé desde Git los cinco archivos de escena de D7 para no reescribir mecánicas probadas. En `battleConfig.js` añadí `GRENADE_FUSE = 3` y el objeto `BOUNCE` con los factores `0.6` y `0.8`. En `Projectile.js` guardé `weapon.bounces`, tracé el tipo de impacto para saber si fue terreno, implementé `bounce()` (invierte `vy` con factor `0.6`, reduce `vx` a `0.8`, descuenta un rebote y separa el cuerpo de la superficie) y `explodeAt()` con guardia de `hasExploded` para que una granada nunca explote dos veces. Decisión clave: usé `bounces > 0` como único disparador genérico de rebote y espoleta, sin escribir `cannon`, `grenade` ni `bolt` en la lógica. `BattleScene.js` conservó intacto el evento `"explode"` hacia `calcDamage` y la vida de D6.

Resultado: las tres armas funcionan con los valores de `data/weapons.json`: cañón y rayo explotan al primer contacto, el rayo cae poco e ignora el viento, y la granada rebota dos veces y vence a los 3 s. Probé con arneses temporales fuera del repo tres criaturas armadas desde el Laboratorio (`arms_cannon`, `arms_grenade`, `arms_bolt`), verificando factores de rebote, espoleta, daño positivo y una sola explosión. `npm run lint`, `npm test` (53/53), `npm run build` y `git diff --check` en verde; el build solo mostró el aviso conocido de chunk mayor a 1500 kB.

Lo que aprendí: cuando una mecánica debe salir de los datos, conviene buscar un campo existente que represente la diferencia —aquí `bounces`— en lugar de crear una tabla de nombres en código. Una guardia en el punto de explosión protege tanto al proyectil como al daño de D6, aunque lleguen impactos por rebote, espoleta o fuera de límites.

Qué sigue: probar manualmente en el navegador un turno con cada arma desde el Laboratorio y revisar la interacción de los rebotes con el terreno real, no solo con el terreno plano del arnés.

---

## D9 Efectos, audio y corrección de regresión 2026-11-29

Técnica de prompting: modo Build con contexto y restricciones estrictas de archivos; para la regresión usé comparación con Git (`a272847`, `361e91e`, `8986e4a`, `c293b4f`) y verificación con lint, tests y build. Consulté la documentación oficial de Phaser 3.90 y Vite 6 porque Context7 no estuvo disponible en la sesión.

Prompts usados: 1 (Build) para efectos y sonido; 1 (depuración) para localizar la causa de la pantalla de fondo; 1 (Build) para registrar esta entrada.

Qué falló o faltaba: al entrar a Battle después de D8/D9 solo se veía el fondo. `BattleScene.create()` ejecutaba `this.activeFighter = this.fighters[0]`, pero `activeFighter` es un getter sin setter, por lo que en módulos ES lanza `TypeError` y corta la creación de controles, HUD y turnos. La fusión de D8 también había dejado inicializaciones y métodos duplicados, y Vite 6 rechazaba la opción `caseSensitive` del glob de audio.

Qué cambié yo a mano: quité la asignación inválida y dejé que el getter derive al combatiente activo de `currentIndex`. Reparé el cierre de `showFinalScreen()` y eliminé las copias duplicadas de `update()` y de los métodos de turno y apuntado, sin reescribir D2-D7. En D9 conecté `CombatFx` en `preload()` y `create()`, tracé `weaponKey` desde el Laboratorio hasta el proyectil, añadí el callback de relámpago al fondo, el silencio con `M` y los créditos de sonido. Decisión clave: conservar la escena completa y tocar solo la causa del error, porque el contrato Lab -> Battle y el nombre `Battle` ya eran correctos en `main.js` y `LabScene.js`.

Resultado: vuelven a crearse terreno, criaturas, HUD, controles, turnos, daño y pantalla de resultado; se conservan las armas de D8 y los efectos y audio de D9. Verifiqué `npm run lint` limpio, `npm test` 53/53, `npm run build` correcto con el aviso conocido de chunk mayor a 1500 kB y `git diff --check` sin avisos. El código quedó en el commit local `2478e7e`.

Lo que aprendí: una propiedad con solo getter no se puede asignar ni siquiera desde `create()` de una escena; cuando una escena se queda en el fondo, conviene buscar la primera excepción antes de rehacer funcionalidades. Comparar contra el último commit funcional permitió separar duplicados de fusión de la causa real.

Qué sigue: probar en el navegador una partida completa con las tres armas y completar la procedencia de `shot.wav`, que quedó marcada como pendiente en `docs/credits.md`.
