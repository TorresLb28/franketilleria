import {
  COLORS,
  CRATER,
  DEPTHS,
  TERRAIN,
  TEXTURE_KEYS,
  WATER_LEVEL,
  WORLD_HEIGHT,
  WORLD_WIDTH
} from './battleConfig.js';

function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export class Terrain {
  constructor(scene) {
    this.scene = scene;
    this.mask = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT);
    this.surfaceHeights = new Float32Array(WORLD_WIDTH);
    this.texture = null;
    this.image = null;
  }

  create() {
    this.generateMask();
    this.createTexture();
    this.image = this.scene.add.image(0, 0, TEXTURE_KEYS.terrain).setOrigin(0, 0).setDepth(DEPTHS.terrain);
  }

  calculateSurfaceY(x) {
    return TERRAIN.baseY
      + Math.sin(x * TERRAIN.waveA.frequency) * TERRAIN.waveA.amplitude
      + Math.sin(x * TERRAIN.waveB.frequency + TERRAIN.waveB.phase) * TERRAIN.waveB.amplitude;
  }

  surfaceY(x) {
    if (!Number.isFinite(x)) {
      throw new Error(`Invalid terrain x: ${x}`);
    }

    const pixelX = Math.min(WORLD_WIDTH - 1, Math.max(0, Math.floor(x)));
    return this.surfaceHeights[pixelX] ?? this.calculateSurfaceY(pixelX);
  }

  generateMask() {
    for (let x = 0; x < WORLD_WIDTH; x += 1) {
      const surface = this.calculateSurfaceY(x);
      this.surfaceHeights[x] = surface;

      for (let y = Math.ceil(surface); y < WATER_LEVEL; y += 1) {
        this.mask[y * WORLD_WIDTH + x] = 1;
      }
    }
  }

  carveCrater(x, y, radius) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius)) {
      throw new Error(`Invalid crater: ${x}, ${y}, ${radius}`);
    }

    const craterRadius = Math.min(CRATER.maxRadius, radius * CRATER.radiusFactor);

    if (craterRadius <= 0) {
      return;
    }

    const left = Math.max(0, Math.floor(x - craterRadius));
    const right = Math.min(WORLD_WIDTH - 1, Math.ceil(x + craterRadius));
    const floorY = WATER_LEVEL - CRATER.minSoilDepth;
    let changed = false;

    for (let px = left; px <= right; px += 1) {
      const dx = px - x;

      if (Math.abs(dx) > craterRadius) {
        continue;
      }

      const depth = Math.sqrt(craterRadius ** 2 - dx ** 2);
      const current = this.surfaceHeights[px];
      const next = Math.min(y + depth, floorY);

      if (next <= current) {
        continue;
      }

      for (let py = Math.ceil(current); py < Math.ceil(next) && py < WATER_LEVEL; py += 1) {
        this.mask[py * WORLD_WIDTH + px] = 0;
      }

      this.surfaceHeights[px] = next;
      changed = true;
    }

    if (changed) {
      this.paintTexture();
    }
  }

  createTexture() {
    if (this.scene.textures.exists(TEXTURE_KEYS.terrain)) {
      this.scene.textures.remove(TEXTURE_KEYS.terrain);
    }

    this.texture = this.scene.textures.createCanvas(TEXTURE_KEYS.terrain, WORLD_WIDTH, WORLD_HEIGHT);

    if (!this.texture) {
      throw new Error(`Could not create texture: ${TEXTURE_KEYS.terrain}`);
    }

    this.paintTexture();
  }

  paintTexture() {
    const context = this.texture.getContext();
    const imageData = context.createImageData(WORLD_WIDTH, WORLD_HEIGHT);
    const soil = hexToRgb(COLORS.soil);
    const grass = hexToRgb(COLORS.grass);

    for (let y = 0; y < WORLD_HEIGHT; y += 1) {
      for (let x = 0; x < WORLD_WIDTH; x += 1) {
        const index = y * WORLD_WIDTH + x;

        if (this.mask[index] !== 1 || y >= WATER_LEVEL) {
          continue;
        }

        const surface = Math.ceil(this.surfaceHeights[x]);
        const color = y < surface + TERRAIN.grassDepth ? grass : soil;
        const offset = index * 4;
        imageData.data[offset] = color[0];
        imageData.data[offset + 1] = color[1];
        imageData.data[offset + 2] = color[2];
        imageData.data[offset + 3] = 255;
      }
    }

    context.putImageData(imageData, 0, 0);
    this.texture.refresh();
  }

  isSolid(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return false;
    }
    if (x < 0 || x >= WORLD_WIDTH || y < 0 || y >= WORLD_HEIGHT) {
      return false;
    }

    return this.mask[Math.floor(y) * WORLD_WIDTH + Math.floor(x)] === 1;
  }

  destroy() {
    this.image?.destroy();

    if (this.scene.textures.exists(TEXTURE_KEYS.terrain)) {
      this.scene.textures.remove(TEXTURE_KEYS.terrain);
    }
  }
}
