import {
  BOUNCE,
  DEPTHS,
  GRAVITY,
  GRENADE_FUSE,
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

export function predictTrajectory({ x, y, vx, vy, weapon, wind, terrain, count, stepSeconds }) {
  const points = [];
  let nextX = x;
  let nextY = y;
  let velocityX = vx;
  let velocityY = vy;

  for (let step = 0; step < count; step += 1) {
    velocityY += GRAVITY * weapon.gravity * stepSeconds;
    velocityX += wind * WIND_ACCEL * weapon.windFactor * stepSeconds;
    nextX += velocityX * stepSeconds;
    nextY += velocityY * stepSeconds;

    if (nextX < 0 || nextX >= WORLD_WIDTH || nextY < 0 || nextY >= WORLD_HEIGHT) {
      break;
    }
    if (terrain?.isSolid(nextX, nextY)) {
      break;
    }

    points.push({ x: nextX, y: nextY });
  }

  return points;
}

export class Projectile {
  constructor(scene, { x, y, vx, vy, weapon, weaponKey = null, targets = [], owner = null }) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.weapon = weapon;
    this.weaponKey = weaponKey;
    this.targets = targets;
    this.owner = owner;
    this.bouncesRemaining = weapon.bounces ?? 0;
    this.hasTimedFuse = this.bouncesRemaining > 0;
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

    if (this.hasTimedFuse && this.age >= GRENADE_FUSE) {
      return this.explodeAt(this.createImpact(this.x, this.y));
    }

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

        if (this.bounce(impact, terrain)) {
          return null;
        }

        return this.explodeAt(impact);
      }
    }

    this.x = nextX;
    this.y = nextY;
    this.syncBody();
    return null;
  }

  createImpact(x, y, { outOfBounds = false, terrain = false } = {}) {
    return {
      x,
      y,
      weapon: this.weapon,
      weaponKey: this.weaponKey,
      ...(outOfBounds ? { outOfBounds: true } : {}),
      ...(terrain ? { terrain: true } : {})
    };
  }

  getImpact(x, y, terrain) {
    if (x < 0 || x >= WORLD_WIDTH || y < 0 || y >= WORLD_HEIGHT) {
      const point = clampToWorld(x, y);
      return this.createImpact(point.x, point.y, { outOfBounds: true });
    }

    if (terrain.isSolid(x, y)) {
      return this.createImpact(x, y, { terrain: true });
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

  bounce(impact, terrain) {
    if (!impact.terrain || this.bouncesRemaining <= 0) {
      return false;
    }

    this.bouncesRemaining -= 1;
    this.vy = -this.vy * BOUNCE.verticalFactor;
    this.vx *= BOUNCE.horizontalFactor;
    this.y = terrain.surfaceY(this.x) - PROJECTILE.radius - BOUNCE.clearance;
    this.syncBody();
    return true;
  }

  explodeAt(impact) {
    if (this.hasExploded) {
      return null;
    }

    this.x = impact.x;
    this.y = impact.y;
    this.explode();
    return impact;
  }

  explode() {
    if (this.hasExploded) {
      return;
    }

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
