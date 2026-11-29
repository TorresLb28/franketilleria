import Phaser from 'phaser';
import weaponsData from '../../data/weapons.json';
import { TURN } from '../core/constants.js';
import { createBackground } from './background.js';
import {
  AIM,
  COLORS,
  DEPTHS,
  EXPLOSION,
  HUD,
  MAX_POWER_SPEED,
  POWER_BAR,
  POWER_CHARGE_TIME,
  PROJECTILE,
  TEST_WIND
} from './battleConfig.js';
import { Fighter } from './Fighter.js';
import { Projectile } from './Projectile.js';
import { Terrain } from './Terrain.js';

const clampAim = (degrees) => Math.min(AIM.maxDegrees, Math.max(AIM.minDegrees, degrees));

export class BattleScene extends Phaser.Scene {
  constructor() {
    super('Battle');
  }

  create() {
    const cannon = weaponsData.cannon;

    if (!cannon) {
      throw new Error('Unknown weapon: cannon');
    }

    this.weapon = cannon;
    this.cameras.main.setBackgroundColor(COLORS.skyTop);
    this.background = createBackground(this);
    this.terrain = new Terrain(this);
    this.terrain.create();

    this.movementRemaining = TURN.moveSeconds;
    this.movementActive = true;
    this.attackRemaining = TURN.turnSeconds;
    this.wind = TEST_WIND;
    this.hasFired = false;
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.projectile = null;
    this.aimDegrees = 45;

    const leftX = 220;
    const rightX = 980;
    this.fighters = [
      new Fighter(this, { x: leftX, y: this.terrain.surfaceY(leftX), stats: { mobility: 100 } }),
      new Fighter(this, {
        x: rightX,
        y: this.terrain.surfaceY(rightX),
        stats: { mobility: 100 },
        facing: -1
      })
    ];
    for (const fighter of this.fighters) {
      fighter.body.setDepth(DEPTHS.fighter);
    }
    this.activeFighter = this.fighters[0];

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('A,D,ENTER');
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.lastPointerX = this.input.activePointer.x;
    this.lastPointerY = this.input.activePointer.y;

    this.timerText = this.add.text(HUD.centerX, HUD.timerY, '', {
      fontFamily: 'Arial',
      fontSize: HUD.fontSize,
      color: HUD.color
    }).setOrigin(0.5).setDepth(DEPTHS.ui).setScrollFactor(0);

    this.windText = this.add.text(HUD.centerX, HUD.windY, '', {
      fontFamily: 'Arial',
      fontSize: HUD.smallFontSize,
      color: HUD.color
    }).setOrigin(0.5).setDepth(DEPTHS.ui).setScrollFactor(0);

    this.powerText = this.add.text(HUD.centerX, HUD.powerY, '', {
      fontFamily: 'Arial',
      fontSize: HUD.smallFontSize,
      color: HUD.color
    }).setOrigin(0.5).setDepth(DEPTHS.ui).setScrollFactor(0);

    this.aimGraphics = this.add.graphics().setDepth(DEPTHS.ui);
    this.powerBarBackground = this.add.rectangle(
      POWER_BAR.x, POWER_BAR.y, POWER_BAR.width, POWER_BAR.height, POWER_BAR.background
    ).setOrigin(0, 0.5).setStrokeStyle(2, POWER_BAR.border)
      .setDepth(DEPTHS.ui).setScrollFactor(0).setVisible(false);
    this.powerBarFill = this.add.rectangle(
      POWER_BAR.x, POWER_BAR.y, POWER_BAR.width, POWER_BAR.height, POWER_BAR.fill
    ).setOrigin(0, 0.5).setDepth(DEPTHS.ui).setScrollFactor(0).setScale(0, 1).setVisible(false);

    this.handleEnter = () => this.endMovement();
    this.handleSpaceDown = () => this.startCharge();
    this.handleSpaceUp = () => this.releaseShot();
    this.keys.ENTER.on('down', this.handleEnter);
    this.spaceKey.on('down', this.handleSpaceDown);
    this.spaceKey.on('up', this.handleSpaceUp);

    this.events.once('shutdown', () => {
      this.keys.ENTER.off('down', this.handleEnter);
      this.spaceKey.off('down', this.handleSpaceDown);
      this.spaceKey.off('up', this.handleSpaceUp);
      this.clearProjectile();
      this.background?.destroy();
      this.terrain?.destroy();
    });

    this.updateHud();
  }

  get canAim() {
    return !this.movementActive && !this.hasFired && !this.projectile && this.attackRemaining > 0;
  }

  getMuzzle() {
    const fighter = this.activeFighter;
    const radians = Phaser.Math.DegToRad(this.aimDegrees);
    const directionX = fighter.facing * Math.cos(radians);
    const directionY = -Math.sin(radians);

    return {
      x: fighter.x + directionX * PROJECTILE.muzzleDistance,
      y: fighter.y - fighter.height + PROJECTILE.muzzleOffsetY + directionY * PROJECTILE.muzzleDistance,
      directionX,
      directionY
    };
  }

  getPower() {
    if (!this.isCharging) {
      return 0;
    }

    return Math.min(1, this.chargeElapsed / POWER_CHARGE_TIME);
  }

  clearProjectile() {
    this.projectile?.destroy();
    this.projectile = null;
  }

  endMovement() {
    if (!this.movementActive) {
      return;
    }

    this.movementActive = false;
    this.movementRemaining = 0;
  }

  startCharge() {
    if (!this.canAim || this.isCharging) {
      return;
    }

    this.isCharging = true;
    this.chargeElapsed = 0;
  }

  releaseShot() {
    if (!this.isCharging || !this.canAim) {
      return;
    }

    const muzzle = this.getMuzzle();
    const speed = this.getPower() * MAX_POWER_SPEED;

    this.isCharging = false;
    this.hasFired = true;
    this.clearProjectile();
    this.projectile = new Projectile(this, {
      x: muzzle.x,
      y: muzzle.y,
      vx: muzzle.directionX * speed,
      vy: muzzle.directionY * speed,
      weapon: this.weapon,
      targets: this.fighters,
      owner: this.activeFighter
    });
  }

  update(_, delta) {
    const dt = delta / 1000;
    this.background?.update(delta);

    if (this.movementActive) {
      this.movementRemaining = Math.max(0, this.movementRemaining - dt);
      if (this.movementRemaining === 0) {
        this.movementActive = false;
      }
    } else if (!this.hasFired && !this.projectile) {
      this.attackRemaining = Math.max(0, this.attackRemaining - dt);
    }

    if (!this.canAim && this.isCharging) {
      this.isCharging = false;
      this.chargeElapsed = 0;
    }

    const input = this.movementActive
      ? {
        left: this.cursors.left.isDown || this.keys.A.isDown,
        right: this.cursors.right.isDown || this.keys.D.isDown
      }
      : { left: false, right: false };

    for (const fighter of this.fighters) {
      fighter.update(delta, fighter === this.activeFighter ? input : { left: false, right: false }, this.terrain);
    }

    if (this.canAim) {
      this.updateAim(dt);
    }
    this.drawAim();
    this.updateProjectile(delta);
    this.updateHud();
  }

  updateAim(dt) {
    const pointer = this.input.activePointer;
    const origins = { x: this.activeFighter.x, y: this.activeFighter.y - this.activeFighter.height };

    if (this.lastPointerX !== pointer.x || this.lastPointerY !== pointer.y) {
      this.activeFighter.facing = pointer.x >= origins.x ? 1 : -1;
      const deltaX = Math.abs(pointer.x - origins.x);
      const deltaY = origins.y - pointer.y;
      this.aimDegrees = clampAim(Phaser.Math.RadToDeg(Math.atan2(deltaY, deltaX)));
      this.lastPointerX = pointer.x;
      this.lastPointerY = pointer.y;
    }

    const elevationAxis = (this.cursors.up.isDown ? 1 : 0) - (this.cursors.down.isDown ? 1 : 0);
    if (elevationAxis !== 0) {
      this.aimDegrees = clampAim(
        this.aimDegrees + elevationAxis * AIM.speedDegreesPerSecond * dt
      );
      this.lastPointerX = pointer.x;
      this.lastPointerY = pointer.y;
    }

    if (this.isCharging) {
      this.chargeElapsed = Math.min(POWER_CHARGE_TIME, this.chargeElapsed + dt);
    }
  }

  drawAim() {
    this.aimGraphics.clear();

    if (!this.canAim) {
      return;
    }

    const muzzle = this.getMuzzle();
    this.aimGraphics.lineStyle(AIM.lineWidth, AIM.color, 1);
    this.aimGraphics.lineBetween(
      muzzle.x,
      muzzle.y,
      muzzle.x + muzzle.directionX * AIM.lineLength,
      muzzle.y + muzzle.directionY * AIM.lineLength
    );
  }

  updateProjectile(delta) {
    if (!this.projectile) {
      return;
    }

    const impact = this.projectile.update(delta, this.wind, this.terrain);

    if (!impact) {
      return;
    }

    this.clearProjectile();
    this.events.emit('explode', {
      x: impact.x,
      y: impact.y,
      weapon: impact.weapon,
      ...(impact.outOfBounds ? { outOfBounds: true } : {})
    });
    this.showExplosion(impact);
  }

  showExplosion(impact) {
    const flash = this.add.circle(
      impact.x,
      impact.y,
      impact.weapon.radius,
      EXPLOSION.color,
      EXPLOSION.alpha
    ).setDepth(DEPTHS.projectile);

    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: EXPLOSION.durationMs,
      onComplete: () => flash.destroy()
    });
  }

  updateHud() {
    const phaseText = this.movementActive
      ? `Movimiento: ${this.movementRemaining.toFixed(1)}s`
      : `Ataque: ${this.attackRemaining.toFixed(1)}s`;
    const showPower = this.canAim;

    this.timerText.setText(phaseText);
    this.windText.setText(`Viento: ${this.wind}`);
    this.powerText.setText(`Potencia: ${Math.round(this.getPower() * 100)}%`);
    this.powerBarBackground.setVisible(showPower);
    this.powerBarFill.setVisible(showPower);
    this.powerBarFill.setScale(this.getPower(), 1);
  }
}
