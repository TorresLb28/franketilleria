import Phaser from 'phaser';
import partsData from '../../data/parts.json';
import weaponsData from '../../data/weapons.json';
import { TURN } from '../core/constants.js';
import { buildCreature } from '../core/creature.js';
import { calcDamage } from '../core/damage.js';
import { TurnManager } from '../core/turns.js';
import { nextWind } from '../core/wind.js';
import { createBackground } from './background.js';
import {
  AIM,
  COLORS,
  DAMAGE_TEXT,
  DEPTHS,
  EXPLOSION,
  FINAL_SCREEN,
  HUD,
  MAX_POWER_SPEED,
  POWER_BAR,
  POWER_CHARGE_TIME,
  PROJECTILE,
  WATER_LEVEL
} from './battleConfig.js';
import { Fighter, distanceToFighterBody } from './Fighter.js';
import { Hud } from './Hud.js';
import { Projectile } from './Projectile.js';
import { Terrain } from './Terrain.js';

const PHASE = Object.freeze({
  MOVE: 'MOVE',
  ATTACK: 'ATTACK',
  FLIGHT: 'FLIGHT',
  RESOLVE: 'RESOLVE',
  END: 'END'
});

const PHASE_LABELS = Object.freeze({
  [PHASE.MOVE]: 'Moviéndote',
  [PHASE.ATTACK]: 'Apuntando',
  [PHASE.FLIGHT]: 'Proyectil en vuelo',
  [PHASE.RESOLVE]: 'Resolviendo',
  [PHASE.END]: 'Fin del combate'
});

const START_X = Object.freeze([220, 980]);

const TEST_PLAYERS = Object.freeze([
  Object.freeze({
    name: 'Jugador 1',
    partIds: Object.freeze({
      head: 'head_square',
      torso: 'torso_stitched',
      arms: 'arms_cannon',
      legs: 'legs_plain'
    })
  }),
  Object.freeze({
    name: 'Jugador 2',
    partIds: Object.freeze({
      head: 'head_eye',
      torso: 'torso_light',
      arms: 'arms_bolt',
      legs: 'legs_spring'
    })
  })
]);

const RESULT_BUTTON = Object.freeze({
  width: 300,
  height: 54,
  fill: 0xf5e663,
  hoverFill: 0xfff3a0,
  border: FINAL_SCREEN.border,
  borderWidth: 2,
  textColor: '#14101f',
  fontSize: '22px',
  depth: FINAL_SCREEN.depth + 1
});

const clampAim = (degrees) => Math.min(AIM.maxDegrees, Math.max(AIM.minDegrees, degrees));

export class BattleScene extends Phaser.Scene {
  constructor() {
    super('Battle');
  }

  init(data) {
    const players = data?.players;

    if (players === undefined || players === null) {
      this.roster = TEST_PLAYERS;
      return;
    }

    if (!Array.isArray(players) || players.length !== START_X.length) {
      throw new Error(`Battle expects ${START_X.length} players`);
    }

    this.roster = players.map((player) => {
      if (typeof player?.name !== 'string' || player.partIds === null || typeof player.partIds !== 'object') {
        throw new Error('Invalid battle player');
      }

      return { name: player.name, partIds: { ...player.partIds } };
    });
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

    this.wind = 0;
    this.phase = PHASE.MOVE;
    this.movementRemaining = TURN.moveSeconds;
    this.attackRemaining = TURN.turnSeconds;
    this.currentIndex = 0;
    this.hasFired = false;
    this.impactResolved = false;
    this.resultShown = false;
    this.isLeaving = false;
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.projectile = null;
    this.aimDegrees = 45;

    this.fighters = this.roster.map((player, index) => {
      const creature = buildCreature(player.partIds, partsData, weaponsData);
      const x = START_X[index];

      return new Fighter(this, {
        x,
        y: this.terrain.surfaceY(x),
        name: player.name,
        stats: creature.stats,
        parts: creature.parts,
        weapon: creature.weapon,
        facing: index === 0 ? 1 : -1
      });
    });

    for (const fighter of this.fighters) {
      fighter.body.setDepth(DEPTHS.fighter);
    }
    this.activeFighter = this.fighters[0];

    this.faceRivals();
    this.rebuildTurns();
    this.beginTurn();

    this.faceRivals();
    this.rebuildTurns();
    this.beginTurn();

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('A,D,ENTER');
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.lastPointerX = this.input.activePointer.x;
    this.lastPointerY = this.input.activePointer.y;

    this.hud = new Hud(this);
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
    ).setOrigin(0, 0.5).setScrollFactor(0).setScale(0, 1).setVisible(false);

    this.handleEnter = () => {
      if (this.phase === PHASE.END) {
        this.returnToLab();
        return;
      }

      this.endMovement();
    };
    this.handleSpaceDown = () => this.startCharge();
    this.handleSpaceUp = () => this.releaseShot();
    this.handleExplode = (impact) => this.onExplode(impact);

    this.keys.ENTER.on('down', this.handleEnter);
    this.spaceKey.on('down', this.handleSpaceDown);
    this.spaceKey.on('up', this.handleSpaceUp);
    this.events.on('explode', this.handleExplode);

    this.events.once('shutdown', () => {
      this.keys.ENTER.off('down', this.handleEnter);
      this.spaceKey.off('down', this.handleSpaceDown);
      this.spaceKey.off('up', this.handleSpaceUp);
      this.events.off('explode', this.handleExplode);
      this.resultButton?.off('pointerover', this.handleResultOver);
      this.resultButton?.off('pointerout', this.handleResultOut);
      this.resultButton?.off('pointerdown', this.handleResultDown);
      this.clearProjectile();
      this.background?.destroy();
      this.terrain?.destroy();
    });

    this.updateHud();
  }

  get activeFighter() {
    return this.fighters[this.currentIndex];
  }

  get canAim() {
    return this.phase === PHASE.ATTACK && !this.hasFired && !this.projectile && this.attackRemaining > 0;
  }

  beginTurn() {
    this.wind = nextWind();
    this.phase = PHASE.MOVE;
    this.movementRemaining = TURN.moveSeconds;
    this.attackRemaining = TURN.turnSeconds;
    this.hasFired = false;
    this.impactResolved = false;
    this.cancelCharge();

    for (const fighter of this.fighters) {
      fighter.moveTimeRemaining = TURN.moveSeconds;
    }

    this.faceRivals();
    this.lastPointerX = this.input.activePointer.x;
    this.lastPointerY = this.input.activePointer.y;
  }

  faceRivals() {
    for (const [index, fighter] of this.fighters.entries()) {
      const rival = this.fighters[(index + 1) % this.fighters.length];
      fighter.face(Math.sign(rival.x - fighter.x) || 1);
    }
  }

  rebuildTurns() {
    const ordered = [
      ...this.fighters.slice(this.currentIndex),
      ...this.fighters.slice(0, this.currentIndex)
    ];

    this.turns = new TurnManager(ordered.map((fighter) => ({
      name: fighter.name,
      hp: fighter.hp
    })));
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

  cancelCharge() {
    this.isCharging = false;
    this.chargeElapsed = 0;
  }

  endMovement() {
    if (this.phase !== PHASE.MOVE) {
      return;
    }

    this.movementRemaining = 0;
    this.activeFighter.moveTimeRemaining = 0;
    this.phase = PHASE.ATTACK;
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

    this.cancelCharge();
    this.hasFired = true;
    this.phase = PHASE.FLIGHT;
    this.clearProjectile();
    this.projectile = new Projectile(this, {
      x: muzzle.x,
      y: muzzle.y,
      vx: muzzle.directionX * speed,
      vy: muzzle.directionY * speed,
      weapon: this.activeFighter.weapon,
      targets: this.fighters,
      owner: this.activeFighter
    });
  }

  update(_, delta) {
    const dt = delta / 1000;
    this.background?.update(delta);

    if (this.phase === PHASE.END) {
      this.updateHud();
      return;
    }

    if (this.phase === PHASE.MOVE) {
      this.movementRemaining = Math.max(0, this.movementRemaining - dt);
      if (this.movementRemaining === 0) {
        this.endMovement();
      }
    } else if (this.phase === PHASE.ATTACK) {
      this.attackRemaining = Math.max(0, this.attackRemaining - dt);
      if (this.attackRemaining === 0) {
        this.cancelCharge();
        this.finishTurn();
      }
    } else if (this.phase === PHASE.ATTACK) {
      this.attackRemaining = Math.max(0, this.attackRemaining - dt);
      if (this.attackRemaining === 0) {
        this.cancelCharge();
        this.finishTurn();
      }
    } else if (!this.hasFired && !this.projectile) {
      this.attackRemaining = Math.max(0, this.attackRemaining - dt);
    }

    if (!this.canAim && this.isCharging) {
      this.isCharging = false;
      this.chargeElapsed = 0;
    }

    this.updateFighters(delta);
    this.checkWaterDeaths();

    if (this.canAim) {
      this.updateAim(dt);
    }

    this.aimGraphics.clear();
    if (this.canAim) {
      this.drawAim();
    }
    this.updateProjectile(delta);
    this.updateHud();
  }

  updateFighters(delta) {
    const input = this.phase === PHASE.MOVE
      ? {
        left: this.cursors.left.isDown || this.keys.A.isDown,
        right: this.cursors.right.isDown || this.keys.D.isDown
      }
      : { left: false, right: false };

    for (const fighter of this.fighters) {
      if (!fighter.alive) {
        continue;
      }

      fighter.update(delta, fighter === this.activeFighter ? input : { left: false, right: false }, this.terrain);
    }
  }

  checkWaterDeaths() {
    if (this.phase === PHASE.END) {
      return;
    }

    let someoneDrowned = false;

    for (const fighter of this.fighters) {
      if (!fighter.alive || fighter.y < WATER_LEVEL) {
        continue;
      }

      fighter.hp = 0;
      fighter.alive = false;
      someoneDrowned = true;
      this.showFloatingText(fighter, '¡Agua!', DAMAGE_TEXT.waterColor);
    }

    if (someoneDrowned && (this.phase === PHASE.MOVE || this.phase === PHASE.ATTACK)) {
      this.finishTurn();
    }
  }

  updateAim(dt) {
    const pointer = this.input.activePointer;
    const origins = { x: this.activeFighter.x, y: this.activeFighter.y - this.activeFighter.height };

    if (this.lastPointerX !== pointer.x || this.lastPointerY !== pointer.y) {
      this.activeFighter.face(pointer.x >= origins.x ? 1 : -1);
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
  }

  onExplode(impact) {
    if (this.phase !== PHASE.FLIGHT || this.impactResolved) {
      return;
    }

    this.impactResolved = true;
    this.showExplosion(impact);

    if (!impact.outOfBounds) {
      this.applyDamage(impact);
    }

    this.finishTurn();
    this.updateHud();
  }

  applyDamage(impact) {
    const attacker = this.activeFighter;

    for (const fighter of this.fighters) {
      if (!fighter.alive) {
        continue;
      }

      const distance = distanceToFighterBody(fighter, impact);
      const damage = calcDamage({
        weapon: attacker.weapon,
        attackerStats: attacker.stats,
        targetStats: fighter.stats,
        distance
      });

      if (damage === 0) {
        continue;
      }

      const appliedDamage = Math.min(damage, fighter.hp);
      fighter.hp = Math.min(fighter.maxHp, fighter.hp - appliedDamage);
      fighter.alive = fighter.hp > 0;
      this.showFloatingText(fighter, `-${appliedDamage}`, DAMAGE_TEXT.color);
    }
  }

  showFloatingText(fighter, label, color) {
    const text = this.add.text(
      fighter.x,
      fighter.y - fighter.height - DAMAGE_TEXT.offsetY,
      label,
      {
        fontFamily: 'Arial',
        fontSize: DAMAGE_TEXT.fontSize,
        fontStyle: DAMAGE_TEXT.fontStyle,
        color
      }
    ).setOrigin(0.5).setDepth(DAMAGE_TEXT.depth);

    this.tweens.add({
      targets: text,
      y: text.y - DAMAGE_TEXT.rise,
      alpha: 0,
      duration: DAMAGE_TEXT.durationMs,
      onComplete: () => text.destroy()
    });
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

  finishTurn() {
    if (this.phase === PHASE.RESOLVE || this.phase === PHASE.END) {
      return;
    }

    this.phase = PHASE.RESOLVE;
    this.cancelCharge();
    this.clearProjectile();
    this.aimGraphics.clear();
    this.rebuildTurns();

    if (this.turns.isOver) {
      this.showFinalScreen();
      return;
    }

    const next = this.turns.next();
    const nextIndex = this.fighters.findIndex((fighter) => fighter.name === next.name);

    if (nextIndex >= 0) {
      this.currentIndex = nextIndex;
    }

    this.beginTurn();
  }

  showFinalScreen() {
    if (this.resultShown) {
      return;
    }

    this.resultShown = true;
    this.phase = PHASE.END;
    this.cancelCharge();
    this.clearProjectile();
    this.aimGraphics.clear();

    const winner = this.turns.winner;
    const title = this.turns.isDraw ? '¡Empate!' : `¡Ganó ${winner.name}!`;

    this.add.rectangle(
      FINAL_SCREEN.centerX,
      FINAL_SCREEN.centerY,
      FINAL_SCREEN.width,
      FINAL_SCREEN.height,
      FINAL_SCREEN.panel,
      FINAL_SCREEN.panelAlpha
    ).setStrokeStyle(FINAL_SCREEN.borderWidth, FINAL_SCREEN.border)
      .setDepth(FINAL_SCREEN.depth).setScrollFactor(0);

    this.add.text(
      FINAL_SCREEN.centerX,
      FINAL_SCREEN.centerY - FINAL_SCREEN.titleOffsetY,
      title,
      {
        fontFamily: 'Arial',
        fontSize: FINAL_SCREEN.titleFontSize,
        fontStyle: 'bold',
        color: FINAL_SCREEN.titleColor
      }
    ).setOrigin(0.5).setDepth(FINAL_SCREEN.depth).setScrollFactor(0);

    this.createResultButton();
  }

  createResultButton() {
    const x = FINAL_SCREEN.centerX;
    const y = FINAL_SCREEN.centerY + FINAL_SCREEN.promptOffsetY;

    this.resultButton = this.add.rectangle(
      x,
      y,
      RESULT_BUTTON.width,
      RESULT_BUTTON.height,
      RESULT_BUTTON.fill
    ).setStrokeStyle(RESULT_BUTTON.borderWidth, RESULT_BUTTON.border)
      .setInteractive({ useHandCursor: true })
      .setDepth(RESULT_BUTTON.depth).setScrollFactor(0);

    this.add.text(x, y, 'Volver al laboratorio', {
      fontFamily: 'Arial',
      fontSize: RESULT_BUTTON.fontSize,
      fontStyle: 'bold',
      color: RESULT_BUTTON.textColor
    }).setOrigin(0.5).setDepth(RESULT_BUTTON.depth).setScrollFactor(0);

    this.handleResultOver = () => this.resultButton.setFillStyle(RESULT_BUTTON.hoverFill);
    this.handleResultOut = () => this.resultButton.setFillStyle(RESULT_BUTTON.fill);
    this.handleResultDown = () => this.returnToLab();

    this.resultButton.on('pointerover', this.handleResultOver);
    this.resultButton.on('pointerout', this.handleResultOut);
    this.resultButton.on('pointerdown', this.handleResultDown);
  }

  returnToLab() {
    if (this.phase !== PHASE.END || this.isLeaving) {
      return;
    }

    this.isLeaving = true;
    }

    this.finishTurn();
    this.updateHud();
  }

  applyDamage(impact) {
    const attacker = this.activeFighter;

    for (const fighter of this.fighters) {
      if (!fighter.alive) {
        continue;
      }

      const distance = distanceToFighterBody(fighter, impact);
      const damage = calcDamage({
        weapon: attacker.weapon,
        attackerStats: attacker.stats,
        targetStats: fighter.stats,
        distance
      });

      if (damage === 0) {
        continue;
      }

      const appliedDamage = Math.min(damage, fighter.hp);
      fighter.hp = Math.min(fighter.maxHp, fighter.hp - appliedDamage);
      fighter.alive = fighter.hp > 0;
      this.showFloatingText(fighter, `-${appliedDamage}`, DAMAGE_TEXT.color);
    }
  }

  showFloatingText(fighter, label, color) {
    const text = this.add.text(
      fighter.x,
      fighter.y - fighter.height - DAMAGE_TEXT.offsetY,
      label,
      {
        fontFamily: 'Arial',
        fontSize: DAMAGE_TEXT.fontSize,
        fontStyle: DAMAGE_TEXT.fontStyle,
        color
      }
    ).setOrigin(0.5).setDepth(DAMAGE_TEXT.depth);

    this.tweens.add({
      targets: text,
      y: text.y - DAMAGE_TEXT.rise,
      alpha: 0,
      duration: DAMAGE_TEXT.durationMs,
      onComplete: () => text.destroy()
    });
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

  finishTurn() {
    if (this.phase === PHASE.RESOLVE || this.phase === PHASE.END) {
      return;
    }

    this.phase = PHASE.RESOLVE;
    this.cancelCharge();
    this.clearProjectile();
    this.aimGraphics.clear();
    this.rebuildTurns();

    if (this.turns.isOver) {
      this.showFinalScreen();
      return;
    }

    const next = this.turns.next();
    const nextIndex = this.fighters.findIndex((fighter) => fighter.name === next.name);

    if (nextIndex >= 0) {
      this.currentIndex = nextIndex;
    }

    this.beginTurn();
  }

  showFinalScreen() {
    this.phase = PHASE.END;
    const winner = this.turns.winner;
    const title = this.turns.isDraw ? '¡Empate!' : `¡Gana ${winner.name}!`;

    this.add.rectangle(
      FINAL_SCREEN.centerX,
      FINAL_SCREEN.centerY,
      FINAL_SCREEN.width,
      FINAL_SCREEN.height,
      FINAL_SCREEN.panel,
      FINAL_SCREEN.panelAlpha
    ).setStrokeStyle(FINAL_SCREEN.borderWidth, FINAL_SCREEN.border)
      .setDepth(FINAL_SCREEN.depth).setScrollFactor(0);

    this.add.text(
      FINAL_SCREEN.centerX,
      FINAL_SCREEN.centerY - FINAL_SCREEN.titleOffsetY,
      title,
      {
        fontFamily: 'Arial',
        fontSize: FINAL_SCREEN.titleFontSize,
        fontStyle: 'bold',
        color: FINAL_SCREEN.titleColor
      }
    ).setOrigin(0.5).setDepth(FINAL_SCREEN.depth).setScrollFactor(0);

    this.add.text(
      FINAL_SCREEN.centerX,
      FINAL_SCREEN.centerY + FINAL_SCREEN.promptOffsetY,
      'Pulsa Enter o haz clic para volver al laboratorio',
      {
        fontFamily: 'Arial',
        fontSize: FINAL_SCREEN.promptFontSize,
        color: FINAL_SCREEN.promptColor
      }
    ).setOrigin(0.5).setDepth(FINAL_SCREEN.depth).setScrollFactor(0);
  }

  returnToLab() {
    this.scene.start('Lab');
  }

  updateHud() {
    const showPower = this.isCharging;

    this.powerText.setVisible(showPower);
    this.powerText.setText(showPower ? `Potencia: ${Math.round(this.getPower() * 100)}%` : '');
    this.powerBarBackground.setVisible(showPower);
    this.powerBarFill.setVisible(showPower);
    this.powerBarFill.setScale(this.getPower(), 1);

    const currentName = this.phase === PHASE.END
      ? (this.turns.winner?.name ?? this.activeFighter.name)
      : this.activeFighter.name;
    const timeLeft = this.phase === PHASE.MOVE
      ? this.movementRemaining
      : (this.phase === PHASE.ATTACK ? this.attackRemaining : 0);

    this.hud.update({
      players: this.fighters.map((fighter) => ({
        name: fighter.name,
        hp: fighter.hp,
        maxHp: fighter.maxHp
      })),
      currentName,
      phase: PHASE_LABELS[this.phase],
      timeLeft,
      wind: this.wind
    });
  }
}
