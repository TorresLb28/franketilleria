import {
  BACKGROUND_SCROLL,
  CASTLE,
  CLOUD_LOBES,
  CLOUD_SHAPE,
  CLOUDS,
  COLORS,
  DEPTHS,
  LIGHTNING,
  RAIN,
  STORM,
  TEXTURE_KEYS,
  WATER,
  WATER_LEVEL,
  WORLD_HEIGHT,
  WORLD_WIDTH
} from './battleConfig.js';

const BACKGROUND_TEXTURE_KEYS = Object.freeze([
  TEXTURE_KEYS.sky,
  TEXTURE_KEYS.castle,
  CLOUDS.far.key,
  CLOUDS.near.key
]);

function createCanvasTexture(scene, key, width, height, draw) {
  if (scene.textures.exists(key)) {
    scene.textures.remove(key);
  }

  const texture = scene.textures.createCanvas(key, width, height);

  if (!texture) {
    throw new Error(`Could not create texture: ${key}`);
  }

  draw(texture.getContext());
  texture.refresh();
  return texture;
}

function drawSky(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  gradient.addColorStop(0, COLORS.skyTop);
  gradient.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const glow = ctx.createRadialGradient(
    STORM.moonX, STORM.moonY, 0,
    STORM.moonX, STORM.moonY, STORM.glowRadius
  );
  glow.addColorStop(0, COLORS.moonGlow);
  glow.addColorStop(1, COLORS.glowFade);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(STORM.moonX, STORM.moonY, STORM.glowRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.moon;
  ctx.beginPath();
  ctx.arc(STORM.moonX, STORM.moonY, STORM.moonRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = COLORS.rain;
  ctx.lineWidth = RAIN.lineWidth;
  ctx.beginPath();
  for (let index = 0; index < RAIN.count; index += 1) {
    const x = (index * RAIN.xStep + RAIN.xOffset) % WORLD_WIDTH;
    const y = (index * RAIN.yStep + RAIN.yOffset) % WATER_LEVEL;
    ctx.moveTo(x, y);
    ctx.lineTo(x - RAIN.slantX, y + RAIN.slantY);
  }
  ctx.stroke();

  ctx.fillStyle = COLORS.water;
  ctx.fillRect(0, WATER_LEVEL, WORLD_WIDTH, WORLD_HEIGHT - WATER_LEVEL);
  ctx.strokeStyle = COLORS.waterHighlight;
  ctx.lineWidth = WATER.lineWidth;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += WATER.waveStep) {
    const y = WATER_LEVEL + Math.sin(x * WATER.waveFrequency) * WATER.waveAmplitude;
    if (x === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
}

function drawBattlements(ctx, x, topY, width) {
  const step = CASTLE.battlement * 2;

  for (let blockX = x; blockX < x + width; blockX += step) {
    ctx.fillRect(blockX, topY - CASTLE.battlement, CASTLE.battlement, CASTLE.battlement);
  }
}

function drawTower(ctx, x, topY, width, height) {
  ctx.fillStyle = COLORS.castle;
  ctx.fillRect(x, topY, width, height);
  drawBattlements(ctx, x, topY, width);

  ctx.fillStyle = COLORS.castleHighlight;
  ctx.fillRect(x, topY, width, CASTLE.highlightHeight);

  ctx.fillStyle = COLORS.castle;
  ctx.beginPath();
  ctx.moveTo(x - CASTLE.roofOverhang, topY - CASTLE.battlement);
  ctx.lineTo(x + width / 2, topY - CASTLE.battlement - CASTLE.roofHeight);
  ctx.lineTo(x + width + CASTLE.roofOverhang, topY - CASTLE.battlement);
  ctx.closePath();
  ctx.fill();
}

function drawWindows(ctx, x, topY, columns, rows) {
  ctx.fillStyle = COLORS.window;
  const spacingX = CASTLE.windowWidth * CASTLE.windowSpacingXFactor;
  const spacingY = CASTLE.windowHeight * CASTLE.windowSpacingYFactor;

  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      ctx.fillRect(
        x + column * spacingX,
        topY + row * spacingY,
        CASTLE.windowWidth,
        CASTLE.windowHeight
      );
    }
  }
}

function drawCastle(ctx) {
  const keepX = CASTLE.x + (CASTLE.width - CASTLE.keepWidth) / 2;
  const keepTop = CASTLE.baseY - CASTLE.keepHeight;
  const towerTop = CASTLE.baseY - CASTLE.towerHeight;

  drawTower(ctx, CASTLE.x, towerTop, CASTLE.towerWidth, CASTLE.towerHeight);
  drawTower(ctx, CASTLE.x + CASTLE.width - CASTLE.towerWidth, towerTop, CASTLE.towerWidth, CASTLE.towerHeight);

  ctx.fillStyle = COLORS.castle;
  ctx.fillRect(keepX, keepTop, CASTLE.keepWidth, CASTLE.keepHeight);
  drawBattlements(ctx, keepX, keepTop, CASTLE.keepWidth);

  ctx.beginPath();
  ctx.moveTo(keepX - CASTLE.roofOverhang, keepTop - CASTLE.battlement);
  ctx.lineTo(keepX + CASTLE.keepWidth / 2, keepTop - CASTLE.battlement - CASTLE.roofHeight);
  ctx.lineTo(keepX + CASTLE.keepWidth + CASTLE.roofOverhang, keepTop - CASTLE.battlement);
  ctx.closePath();
  ctx.fill();

  drawWindows(
    ctx,
    CASTLE.x + CASTLE.towerWindowX,
    towerTop + CASTLE.towerWindowY,
    CASTLE.towerWindowColumns,
    CASTLE.towerWindowRows
  );
  drawWindows(
    ctx,
    CASTLE.x + CASTLE.width - CASTLE.towerWidth + CASTLE.towerWindowX,
    towerTop + CASTLE.towerWindowY,
    CASTLE.towerWindowColumns,
    CASTLE.towerWindowRows
  );
  drawWindows(
    ctx,
    keepX + CASTLE.keepWindowX,
    keepTop + CASTLE.keepWindowY,
    CASTLE.keepWindowColumns,
    CASTLE.keepWindowRows
  );
}

function drawCloud(ctx, centerX, centerY, radius, wrapWidth) {
  for (const offset of [-wrapWidth, 0, wrapWidth]) {
    const x = centerX + offset;

    for (const [dx, dy, scale] of CLOUD_LOBES) {
      ctx.beginPath();
      ctx.arc(x + radius * dx, centerY + radius * dy, radius * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCloudLayer(ctx, config) {
  ctx.clearRect(0, 0, config.width, config.height);
  ctx.fillStyle = config.color;

  for (let index = 0; index < config.count; index += 1) {
    const jitter = Math.sin(index * CLOUD_SHAPE.phaseStep) * CLOUD_SHAPE.jitter;
    const centerX = ((index + 0.5) * config.width) / config.count + jitter;
    const spread = ((index * CLOUD_SHAPE.hashStep) % CLOUD_SHAPE.spreadRatio) / CLOUD_SHAPE.percentDivisor;
    const centerY = config.height * (CLOUD_SHAPE.centerRatio + spread);
    const radius = CLOUD_SHAPE.radiusBase
      + ((index * CLOUD_SHAPE.radiusStep) % CLOUD_SHAPE.radiusRange);
    drawCloud(ctx, centerX, centerY, radius, config.width);
  }
}

function createLightning(scene, onLightning) {
  const overlay = scene.add.rectangle(
    WORLD_WIDTH / 2,
    WORLD_HEIGHT / 2,
    WORLD_WIDTH,
    WORLD_HEIGHT,
    LIGHTNING.color
  )
    .setAlpha(0)
    .setDepth(DEPTHS.lightning)
    .setScrollFactor(BACKGROUND_SCROLL.sky);

  let nextFlashTimer = null;
  let hideFlashTimer = null;

  function flash() {
    overlay.setAlpha(LIGHTNING.alpha);
    hideFlashTimer = scene.time.delayedCall(LIGHTNING.durationMs, () => overlay.setAlpha(0));
    onLightning?.();
    scheduleFlash();
  }

  function scheduleFlash() {
    const delay = LIGHTNING.minDelayMs
      + Math.random() * (LIGHTNING.maxDelayMs - LIGHTNING.minDelayMs);
    nextFlashTimer = scene.time.delayedCall(delay, flash);
  }

  scheduleFlash();

  return {
    destroy() {
      nextFlashTimer?.remove();
      hideFlashTimer?.remove();
      overlay.destroy();
    }
  };
}

export function createBackground(scene, { onLightning } = {}) {
  createCanvasTexture(scene, TEXTURE_KEYS.sky, WORLD_WIDTH, WORLD_HEIGHT, drawSky);
  createCanvasTexture(scene, TEXTURE_KEYS.castle, WORLD_WIDTH, WORLD_HEIGHT, drawCastle);
  createCanvasTexture(scene, CLOUDS.far.key, CLOUDS.far.width, CLOUDS.far.height, (ctx) => {
    drawCloudLayer(ctx, CLOUDS.far);
  });
  createCanvasTexture(scene, CLOUDS.near.key, CLOUDS.near.width, CLOUDS.near.height, (ctx) => {
    drawCloudLayer(ctx, CLOUDS.near);
  });

  const sky = scene.add.image(0, 0, TEXTURE_KEYS.sky)
    .setOrigin(0, 0)
    .setDepth(DEPTHS.sky)
    .setScrollFactor(BACKGROUND_SCROLL.sky);
  const castle = scene.add.image(0, 0, TEXTURE_KEYS.castle)
    .setOrigin(0, 0)
    .setDepth(DEPTHS.castle)
    .setScrollFactor(BACKGROUND_SCROLL.castle);
  const farClouds = scene.add.tileSprite(
    WORLD_WIDTH / 2,
    CLOUDS.far.y + CLOUDS.far.height / 2,
    WORLD_WIDTH,
    CLOUDS.far.height,
    CLOUDS.far.key
  )
    .setDepth(DEPTHS.farClouds)
    .setAlpha(CLOUDS.far.alpha)
    .setScrollFactor(BACKGROUND_SCROLL.farClouds);
  const nearClouds = scene.add.tileSprite(
    WORLD_WIDTH / 2,
    CLOUDS.near.y + CLOUDS.near.height / 2,
    WORLD_WIDTH,
    CLOUDS.near.height,
    CLOUDS.near.key
  )
    .setDepth(DEPTHS.nearClouds)
    .setAlpha(CLOUDS.near.alpha)
    .setScrollFactor(BACKGROUND_SCROLL.nearClouds);
  const lightning = createLightning(scene, onLightning);

  return {
    update(deltaMs) {
      const deltaSeconds = deltaMs / 1000;
      farClouds.setTilePosition(
        (farClouds.tilePositionX + CLOUDS.far.speed * deltaSeconds) % CLOUDS.far.width,
        0
      );
      nearClouds.setTilePosition(
        (nearClouds.tilePositionX + CLOUDS.near.speed * deltaSeconds) % CLOUDS.near.width,
        0
      );
    },
    destroy() {
      sky.destroy();
      castle.destroy();
      farClouds.destroy();
      nearClouds.destroy();
      lightning.destroy();

      for (const key of BACKGROUND_TEXTURE_KEYS) {
        if (scene.textures.exists(key)) {
          scene.textures.remove(key);
        }
      }
    }
  };
}
