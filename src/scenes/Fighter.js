import { SPEED_FACTOR, TURN } from '../core/constants.js';
import { createCreatureView, setFacing } from '../ui/creatureView.js';
import { GRAVITY, HIT_FLASH, JUMP, MAX_STEP_UP, WORLD_WIDTH } from './battleConfig.js';

const WIDTH = 32;
const HEIGHT = 96;

const clampFighterX = (x, halfWidth) => Math.min(WORLD_WIDTH - halfWidth, Math.max(halfWidth, x));

export function distanceToFighterBody(fighter, impact) {
  const left = fighter.x - fighter.width / 2;
  const right = fighter.x + fighter.width / 2;
  const top = fighter.y - fighter.height;
  const bottom = fighter.y;
  const nearestX = Math.min(right, Math.max(left, impact.x));
  const nearestY = Math.min(bottom, Math.max(top, impact.y));

  return Math.hypot(nearestX - impact.x, nearestY - impact.y);
}

export class Fighter {
  constructor(scene, { x, y, name, stats, parts, weapon, weaponKey = null, facing = 1 }) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.name = name;
    this.stats = stats;
    this.parts = parts;
    this.weapon = weapon;
    this.weaponKey = weaponKey;
    this.maxHp = stats.hp;
    this.hp = stats.hp;
    this.alive = stats.hp > 0;
    this.vy = 0;
    this.onGround = true;
    this.moveTimeRemaining = TURN.moveSeconds;
    this.width = WIDTH;
    this.height = HEIGHT;
    this.body = createCreatureView(scene, parts, x, y);
    this.facing = 0;
    this.flashTween = null;
    this.restoreFlash = null;
    this.face(facing);
  }

  face(direction) {
    const nextFacing = direction === -1 ? -1 : 1;

    if (this.facing === nextFacing) {
      return;
    }

    this.facing = nextFacing;
    setFacing(this.body, nextFacing);
  }

  jump() {
    if (!this.onGround || this.moveTimeRemaining <= 0) {
      return false;
    }

    this.vy = -JUMP.speed;
    this.onGround = false;
    return true;
  }

  flashOnHit() {
    this.flashTween?.remove();
    this.restoreFlash?.();

    const restores = this.body.list.map((child) => {
      if (typeof child.setTintFill === 'function') {
        child.setTintFill(HIT_FLASH.color);
        return () => child.clearTint();
      }
      if (typeof child.setFillStyle === 'function') {
        const fillColor = child.fillColor;
        const fillAlpha = child.fillAlpha ?? 1;
        child.setFillStyle(HIT_FLASH.color, fillAlpha);
        return () => child.setFillStyle(fillColor, fillAlpha);
      }
      return () => {};
    });

    this.restoreFlash = () => {
      if (!this.body?.scene) {
        return;
      }
      for (const restore of restores) {
        restore();
      }
      this.body.setAlpha(1);
      this.restoreFlash = null;
      this.flashTween = null;
    };

    this.flashTween = this.scene.tweens.add({
      targets: this.body,
      alpha: 0.4,
      duration: HIT_FLASH.durationMs / 2,
      yoyo: true,
      onComplete: () => this.restoreFlash?.()
    });
  }

  update(delta, input, terrain) {
    const dt = delta / 1000;
    this.applyGravity(dt, terrain);
    this.applyMovement(dt, input, terrain);
    this.syncBody();
  }

  applyGravity(dt, terrain) {
    this.vy += GRAVITY * dt;
    const nextY = this.y + this.vy * dt;
    const surface = terrain.surfaceY(this.x);

    if (nextY >= surface) {
      this.y = surface;
      this.vy = 0;
      this.onGround = true;
      return;
    }

    this.y = nextY;
    this.onGround = false;
  }

  applyMovement(dt, input, terrain) {
    if (this.moveTimeRemaining <= 0) {
      return;
    }

    const axis = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (axis === 0) {
      return;
    }

    this.face(axis);
    const moveDt = Math.min(dt, this.moveTimeRemaining);
    const speed = this.stats.mobility * SPEED_FACTOR;
    const distance = axis * speed * moveDt;
    const nextX = clampFighterX(this.x + distance, this.width / 2);

    if (nextX === this.x) {
      return;
    }

    if (this.canStandAt(nextX, this.y, terrain)) {
      this.x = nextX;

      if (this.onGround) {
        this.y = terrain.surfaceY(this.x);
      }

      this.moveTimeRemaining -= moveDt;
      return;
    }

    if (!this.onGround) {
      return;
    }

    for (let step = 1; step <= MAX_STEP_UP; step += 1) {
      const candidateY = this.y - step;
      if (this.canStandAt(nextX, candidateY, terrain)) {
        this.x = nextX;
        this.y = candidateY;
        this.vy = 0;
        this.onGround = true;
        this.moveTimeRemaining -= moveDt;
        return;
      }
    }
  }

  canStandAt(x, y, terrain) {
    const halfWidth = this.width / 2;
    const boundedX = clampFighterX(x, halfWidth);
    const left = Math.floor(boundedX - halfWidth);
    const right = Math.floor(boundedX + halfWidth - 1);
    const top = Math.floor(y - this.height);
    const bottom = Math.floor(y - 1);

    for (let px = left; px <= right; px += 4) {
      if (terrain.isSolid(px, top) || terrain.isSolid(px, bottom)) {
        return false;
      }
    }
    for (let py = top; py <= bottom; py += 4) {
      if (terrain.isSolid(left, py) || terrain.isSolid(right, py)) {
        return false;
      }
    }
    return terrain.surfaceY(boundedX) >= y;
  }

  syncBody() {
    this.body.setPosition(this.x, this.y);
  }
}
