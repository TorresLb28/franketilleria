# Bitácora de iteraciones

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

## C4 Pulido de combate, terreno y laboratorio 2026-11-30

Técnica de prompting: contexto y restricciones, refinamiento iterativo por rama y revisión de los commits integrados en `main`.

Prompts usados: 3 (Build), uno por rama (`edgar/polish-combat-ui`, `edgar/terrain-and-title`, `edgar/lab-nickname-and-bounds`).

Qué falló o faltaba: la potencia y el ángulo no tenían una guía visual clara, el impacto no dejaba huella en el terreno ni retroalimentación visual suficiente, la portada no usaba el suelo del campo y el laboratorio obligaba a usar los nombres fijos «Jugador 1» y «Jugador 2». Tampoco había audio ambiental ni sonidos propios de la interfaz, y el combatiente podía rebasar los bordes del escenario.

Qué cambié yo a mano: en `edgar/polish-combat-ui` añadí la barra de carga, los puntos guía de la trayectoria parabólica, el daño flotante con sacudida y flash de cámara, el marcador del turno activo, el salto de movimiento con `Tab` y los sonidos procedurales con `AmbientAudio` y `CombatFx`. En `edgar/terrain-and-title` incorporé los cráteres dinámicos en `Terrain` al impactar los proyectiles, la caída por gravedad de los combatientes sobre el terreno ya deformado y el arte/título animado de la portada. En `edgar/lab-nickname-and-bounds` acoté el desplazamiento horizontal en `Fighter.js` con `clampFighterX`, añadí el sintetizador `UiAudio` en `CombatFx.js` y el campo de nickname interactivo en `LabScene.js` (máximo 14 caracteres, con respaldo `Jugador 1`/`Jugador 2`).

Resultado: las tres ramas quedaron fusionadas en `main` mediante las PR #26, #27 y #28; las reglas puras y las 53 pruebas de `core` no se modificaron. La verificación final de lint, tests y build quedó registrada en C5.

Lo que aprendí: el feedback visual debe salir de los mismos datos que la simulación —por ejemplo, los puntos guía usan la física del proyectil— y un `clamp` en el límite del mundo evita corregir la posición después de que la criatura ya salió de pantalla. Además, sintetizar el audio con Web Audio permite tener música, truenos y botones sin añadir archivos ni dependencias.

Qué sigue: C5, despliegue en producción y documentación final.

---

## C5 Despliegue y documentación final 2026-11-30

Técnica de prompting: modo Build con restricción explícita de no tocar `src/` ni `tests/`, limpieza del índice de Git y verificación con lint, tests y build.

Prompts usados: 1 (Build) para el cierre de documentación, el ignore y la limpieza de artefactos.

Qué falló o faltaba: `dist/` seguía rastreando archivos generados por Vite y `respaldo/` tenía dos copias antiguas versionadas; `README.md` no documentaba la demo en Vercel, los controles completos ni la separación entre `core`, datos, renderizado y escenas; `docs/bitacora.md` solo tenía la plantilla y no registraba el cierre del proyecto.

Qué cambié yo a mano: añadí `dist/` y `respaldo/` a `.gitignore`, desrastreé ambos directorios del índice sin borrarlos del disco, reescribí `README.md` en español con instalación, scripts, controles, arquitectura, equipo y demo, y registré C4 y C5 en esta bitácora. Decisión clave: dejar las copias de `respaldo/` en el disco pero fuera de Git, para que el repositorio entregado solo contenga el código fuente y los documentos vigentes.

Resultado: juego publicado en producción en `https://franketilleria.vercel.app` con limpieza de artefactos de build en Git y documentación final actualizada. Verifiqué `npm test` (53 pruebas), `npm run lint` y `npm run build` en verde; el build solo mostró el aviso conocido de chunk mayor a 1500 kB.

Lo que aprendí: añadir un directorio a `.gitignore` no deja de rastrear los archivos que ya estaban en el índice; hace falta `git rm -r --cached <directorio>` para limpiar el historial que se entrega sin perder los archivos locales.

Qué sigue: entrega y presentación; actualizar la URL de la demo si cambia el subdominio de Vercel.
