import {
  DEPTHS,
  GRAVITY,
  PROJECTILE,
  WIND_ACCEL,
  WORLD_HEIGHT,
  WORLD_WIDTH
} from './battleConfig.js';

function clampToWorld(x, y) {
  return {
    x: Math.min(WORLD_WIDTH - 1, Math.max(0, x)),
    y: Math.min(WORLD_HEIGHT - 1, Math.max(0, y))
  };
}

export class Projectile {
  constructor(scene, { x, y, vx, vy, weapon, targets = [], owner = null }) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.weapon = weapon;
    this.targets = targets;
    this.owner = owner;
    this.age = 0;
    this.hasExploded = false;
    this.isDestroyed = false;
    this.body = scene.add.circle(x, y, PROJECTILE.radius, PROJECTILE.color)
      .setDepth(DEPTHS.projectile);
  }

  update(delta, wind, terrain) {
    if (this.hasExploded) {
      return null;
    }

    const dt = delta / 1000;
    this.age += dt;
    this.vy += GRAVITY * this.weapon.gravity * dt;
    this.vx += wind * WIND_ACCEL * this.weapon.windFactor * dt;

    const nextX = this.x + this.vx * dt;
    const nextY = this.y + this.vy * dt;
    const distance = Math.hypot(nextX - this.x, nextY - this.y);
    const steps = Math.max(1, Math.ceil(distance / PROJECTILE.maxStepPx));

    for (let step = 1; step <= steps; step += 1) {
      const ratio = step / steps;
      const sampleX = this.x + (nextX - this.x) * ratio;
      const sampleY = this.y + (nextY - this.y) * ratio;
      const impact = this.getImpact(sampleX, sampleY, terrain);

      if (impact) {
        this.x = sampleX;
        this.y = sampleY;
        this.explode();
        return impact;
      }
    }

    this.x = nextX;
    this.y = nextY;
    this.syncBody();
    return null;
  }

  createImpact(x, y, outOfBounds = false) {
    return {
      x,
      y,
      weapon: this.weapon,
      ...(outOfBounds ? { outOfBounds: true } : {})
    };
  }

  getImpact(x, y, terrain) {
    if (x < 0 || x >= WORLD_WIDTH || y < 0 || y >= WORLD_HEIGHT) {
      const point = clampToWorld(x, y);
      return this.createImpact(point.x, point.y, true);
    }

    if (terrain.isSolid(x, y)) {
      return this.createImpact(x, y);
    }

    for (const target of this.targets) {
      if (target === this.owner && this.age < PROJECTILE.ownerGraceSeconds) {
        continue;
      }

      const halfWidth = target.width / 2 + PROJECTILE.radius;
      const top = target.y - target.height - PROJECTILE.radius;
      const bottom = target.y + PROJECTILE.radius;

      if (Math.abs(x - target.x) <= halfWidth && y >= top && y <= bottom) {
        return this.createImpact(x, y);
      }
    }

    return null;
  }

  syncBody() {
    this.body.setPosition(this.x, this.y);
  }

  explode() {
    this.hasExploded = true;
    this.destroy();
  }

  destroy() {
    if (this.isDestroyed) {
      return;
    }

    this.isDestroyed = true;
    this.body.destroy();
  }
}
