# Franken Tillería

Juego 2D de artillería por turnos estilo *Worms*, construido con **Phaser 3** y **Vite 6**, en el que dos jugadores ensamblan una criatura en el laboratorio de Víctor y combaten sobre un campo con terreno destructible. Proyecto final de la materia Programación Asistida por Inteligencia Artificial.

## Demo en línea

La versión de producción está publicada en [https://franketilleria.vercel.app](https://franketilleria.vercel.app).

## Requisitos

Node 22.13 o superior (`node -v`). Con nvm: `nvm install 22`.

## Instalación y scripts

```bash
npm install
npm run dev       # servidor local de Vite
npm test          # pruebas unitarias y de simulación con Vitest
npm run lint      # ESLint: estilo y reglas del proyecto
npm run build     # genera dist/ para Vercel
npm run preview   # sirve dist/ localmente para comprobar el build
```

Scripts adicionales: `npm run test:watch` (Vitest en modo observación) y `npm run balance` (reporte de balance de `data/parts.json`).

## Cómo jugar

El flujo es **Controles → Laboratorio (Jugador 1 y Jugador 2) → Batalla → Ganador → Laboratorio**. Cada jugador elige cabeza, torso, brazos y piernas; las piezas definen la vida, la movilidad, la resistencia, el daño y el arma.

- **Movimiento:** `←`/`→` o `A`/`D` durante los 8 segundos de la fase de movimiento.
- **Omitir movimiento:** `Tab` pasa directamente a la fase de ataque.
- **Apuntado:** `↑`/`↓` o `W`/`S` (también se puede apuntar con el ratón).
- **Disparo:** mantén `Espacio` para cargar la potencia y suelta para lanzar el proyectil; hay una sola acción de ataque por turno.
- **Audio:** `M` silencia o reactiva la música y los efectos.
- **Nickname:** opcional en el laboratorio, con un máximo de 14 caracteres; si se deja vacío se usa `Jugador 1` o `Jugador 2`.
- **Terreno:** los impactos abren cráteres dinámicos y las criaturas caen por gravedad sobre la superficie resultante.

Cada turno muestra el viento, el tiempo restante y la vida de ambos combatientes. El viento se aplica a la trayectoria salvo en el rayo, y el daño de la explosión tiene en cuenta la distancia al centro, la resistencia del objetivo y el multiplicador de daño del atacante.

## Arquitectura

- `src/core/`: simulación pura (`stats`, `creature`, `damage`, `turns`, `wind` y el orquestador `battle`), sin Phaser, DOM ni estado global; se ejecuta en Node.
- `data/`: `parts.json` y `weapons.json` con todos los valores de balance, nunca en código.
- `src/ui/`: renderizado procedural de sprites y vista reutilizable de criaturas.
- `src/scenes/`: escenas e interfaz (`Boot`, `Controls`, `Lab`, `Battle`), HUD, terreno, combatientes, proyectiles y efectos de audio.
- `tests/`: suite de 53 pruebas unitarias y de simulación en Vitest, con *fixtures* en línea para que el rebalanceo no rompa los tests.

La escena del laboratorio inicia el combate con `this.scene.start('Battle', { players })` y envía solo nombres e ids de piezas. La batalla reconstruye cada criatura con `buildCreature(partIds, partsData, weaponsData)` del núcleo, sin pasar estadísticas ni sprites entre escenas.

## Equipo

- **Edgar:** `src/core/`, `tests/`, arquitectura, CI/CD, integración y pulido.
- **Mike:** `LabScene` y lógica de UI/audio.
- **Debanhi:** `BattleScene`, terreno destructible, `Fighter` y `CombatFx`.

## Despliegue

Vercel ejecuta `npm run build` y publica el contenido de `dist/`. Los artefactos de build y las copias de `respaldo/` están excluidos del repositorio mediante `.gitignore`.

## Documentación

- `AGENTS.md`: instrucciones para los agentes de IA.
- `docs/design.md`: reglas del juego y contratos entre escenas.
- `docs/workflow.md`: ramas, commits y pull requests.
- `docs/plan.md`: reparto y calendario.
- `docs/bitacora.md` y bitácoras individuales: iteraciones con la IA.
- `docs/credits.md`: licencias y procedencia de recursos.
