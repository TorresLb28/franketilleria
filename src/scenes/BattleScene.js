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
  AMBIENT,
  COLORS,
  DAMAGE_TEXT,
  DEPTHS,
  EXPLOSION,
  FINAL_SCREEN,
  MUTE_TEXT,
  POWER,
  POWER_BAR,
  POWER_PERCENT,
  PROJECTILE,
  SKIP_BUTTON,
  TURN_MARKER,
  WATER_LEVEL
} from './battleConfig.js';
import { CombatFx, preloadCombatAudio, unlockAudioOnFirstInput } from './CombatFx.js';
import { Fighter, distanceToFighterBody } from './Fighter.js';
import { Hud } from './Hud.js';
import { predictTrajectory, Projectile } from './Projectile.js';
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

  preload() {
    preloadCombatAudio(this);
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
    this.combatFx = new CombatFx(this);
    this.background = createBackground(this, { onLightning: () => this.combatFx.lightning() });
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
    this.isMuted = this.registry.get(AMBIENT.registryKey) === true;
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.chargeSource = null;
    this.projectile = null;
    this.aimDegrees = 45;

    this.fighters = this.roster.map((player, index) => {
      const creature = buildCreature(player.partIds, partsData, weaponsData);
      const weaponKey = partsData.parts.find(({ id }) => id === player.partIds.arms)?.weapon ?? null;
      const x = START_X[index];

      return new Fighter(this, {
        x,
        y: this.terrain.surfaceY(x),
        name: player.name,
        stats: creature.stats,
        parts: creature.parts,
        weapon: creature.weapon,
        weaponKey,
        facing: index === 0 ? 1 : -1
      });
    });

    for (const fighter of this.fighters) {
      fighter.body.setDepth(DEPTHS.fighter);
    }

    this.faceRivals();
    this.rebuildTurns();
    this.beginTurn();

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('A,D,ENTER,W');
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.muteKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.tabKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TAB);
    this.input.keyboard.addCapture('TAB');
    this.lastPointerX = this.input.activePointer.x;
    this.lastPointerY = this.input.activePointer.y;

    this.hud = new Hud(this);

    this.muteText = this.add.text(MUTE_TEXT.x, MUTE_TEXT.y, MUTE_TEXT.on, {
      fontFamily: 'Arial',
      fontSize: MUTE_TEXT.fontSize,
      color: MUTE_TEXT.color
    }).setDepth(MUTE_TEXT.depth).setScrollFactor(0);

    this.removeAudioUnlock = unlockAudioOnFirstInput(this, () => {
      this.combatFx.startAmbient();
      this.updateMuteText();
    });

    this.aimGraphics = this.add.graphics().setDepth(DEPTHS.ui);
    this.powerBarBackground = this.add.rectangle(
      0, 0, POWER_BAR.width, POWER_BAR.height, POWER_BAR.background
    ).setOrigin(0, 0.5).setStrokeStyle(2, POWER_BAR.border)
      .setAlpha(POWER_BAR.alpha).setDepth(DEPTHS.ui).setVisible(false);
    this.powerBarFill = this.add.rectangle(
      0, 0, POWER_BAR.width, POWER_BAR.height, POWER.lowColor
    ).setOrigin(0, 0.5).setAlpha(POWER_BAR.alpha)
      .setDepth(DEPTHS.ui + 1).setScale(0, 1).setVisible(false);
    this.powerPercentText = this.add.text(0, 0, '', {
      fontFamily: 'Arial',
      fontSize: POWER_PERCENT.fontSize,
      color: POWER_PERCENT.color
    }).setOrigin(0.5).setDepth(DEPTHS.ui + 1).setVisible(false);

    this.turnMarker = this.add.text(0, 0, TURN_MARKER.text, {
      fontFamily: 'Arial',
      fontSize: TURN_MARKER.fontSize,
      fontStyle: 'bold',
      color: TURN_MARKER.color
    }).setOrigin(0.5).setDepth(TURN_MARKER.depth).setVisible(false);
    this.tweens.add({
      targets: this.turnMarker,
      scaleX: TURN_MARKER.pulseScale,
      scaleY: TURN_MARKER.pulseScale,
      duration: TURN_MARKER.pulseDurationMs,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1
    });

    this.skipButton = this.add.rectangle(
      SKIP_BUTTON.x, SKIP_BUTTON.y, SKIP_BUTTON.width, SKIP_BUTTON.height, SKIP_BUTTON.fill
    ).setStrokeStyle(SKIP_BUTTON.borderWidth, SKIP_BUTTON.border)
      .setInteractive({ useHandCursor: true })
      .setDepth(SKIP_BUTTON.depth).setScrollFactor(0).setVisible(false);
    this.skipLabel = this.add.text(SKIP_BUTTON.x, SKIP_BUTTON.y, SKIP_BUTTON.label, {
      fontFamily: 'Arial',
      fontSize: SKIP_BUTTON.fontSize,
      fontStyle: 'bold',
      color: SKIP_BUTTON.textColor
    }).setOrigin(0.5).setDepth(SKIP_BUTTON.depth).setScrollFactor(0).setVisible(false);

    this.handleEnter = () => {
      if (this.phase === PHASE.END) {
        this.returnToLab();
        return;
      }

      this.endMovement();
    };
    this.handleTab = () => {
      if (this.phase === PHASE.MOVE) {
        this.endMovement();
      }
    };
    this.handleJump = () => {
      if (this.phase === PHASE.MOVE) {
        this.activeFighter.jump();
      }
    };
    this.handleSpaceDown = () => this.startCharge('space');
    this.handleSpaceUp = () => this.releaseShot('space');
    this.handlePointerDown = () => this.startCharge('pointer');
    this.handlePointerUp = () => this.releaseShot('pointer');
    this.handleExplode = (impact) => this.onExplode(impact);
    this.handleToggleMute = () => this.toggleMute();
    this.handleSkipOver = () => this.skipButton.setFillStyle(SKIP_BUTTON.hoverFill);
    this.handleSkipOut = () => this.skipButton.setFillStyle(SKIP_BUTTON.fill);
    this.handleSkipDown = () => {
      if (this.phase === PHASE.MOVE) {
        this.endMovement();
      }
    };

    this.keys.ENTER.on('down', this.handleEnter);
    this.spaceKey.on('down', this.handleSpaceDown);
    this.spaceKey.on('up', this.handleSpaceUp);
    this.muteKey.on('down', this.handleToggleMute);
    this.tabKey.on('down', this.handleTab);
    this.keys.W.on('down', this.handleJump);
    this.cursors.up.on('down', this.handleJump);
    this.input.on('pointerdown', this.handlePointerDown);
    this.input.on('pointerup', this.handlePointerUp);
    this.skipButton.on('pointerover', this.handleSkipOver);
    this.skipButton.on('pointerout', this.handleSkipOut);
    this.skipButton.on('pointerdown', this.handleSkipDown);
    this.events.on('explode', this.handleExplode);

    this.events.once('shutdown', () => {
      this.keys.ENTER.off('down', this.handleEnter);
      this.spaceKey.off('down', this.handleSpaceDown);
      this.spaceKey.off('up', this.handleSpaceUp);
      this.muteKey.off('down', this.handleToggleMute);
      this.tabKey.off('down', this.handleTab);
      this.keys.W.off('down', this.handleJump);
      this.cursors.up.off('down', this.handleJump);
      this.input.off('pointerdown', this.handlePointerDown);
      this.input.off('pointerup', this.handlePointerUp);
      this.skipButton.off('pointerover', this.handleSkipOver);
      this.skipButton.off('pointerout', this.handleSkipOut);
      this.skipButton.off('pointerdown', this.handleSkipDown);
      this.events.off('explode', this.handleExplode);
      this.removeAudioUnlock?.();
      this.tweens.killTweensOf(this.turnMarker);
      this.input.keyboard.removeCapture('TAB');
      this.combatFx?.destroy();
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

  getChargeRatio() {
    return Math.min(1, Math.max(0, this.chargeElapsed / POWER.chargeSeconds));
  }

  getShotSpeed(ratio = this.getChargeRatio()) {
    return POWER.minSpeed + (POWER.maxSpeed - POWER.minSpeed) * ratio;
  }

  getAimRatio() {
    return this.isCharging ? this.getChargeRatio() : POWER.previewRatio;
  }

  clearProjectile() {
    this.projectile?.destroy();
    this.projectile = null;
  }

  cancelCharge() {
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.chargeSource = null;
  }

  updateMuteText() {
    const label = this.isMuted ? MUTE_TEXT.off : MUTE_TEXT.on;

    if (this.muteText.text !== label) {
      this.muteText.setText(label);
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this.combatFx?.setMuted(this.isMuted);
    this.updateMuteText();
  }

  endMovement() {
    if (this.phase !== PHASE.MOVE) {
      return;
    }

    this.movementRemaining = 0;
    this.activeFighter.moveTimeRemaining = 0;
    this.phase = PHASE.ATTACK;
  }

  startCharge(source) {
    if (!this.canAim || this.isCharging) {
      return;
    }

    this.isCharging = true;
    this.chargeSource = source;
    this.chargeElapsed = 0;
  }

  releaseShot(source) {
    if (!this.isCharging || this.chargeSource !== source || !this.canAim) {
      return;
    }

    const ratio = this.getChargeRatio();
    const muzzle = this.getMuzzle();
    const speed = this.getShotSpeed(ratio);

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
      weaponKey: this.activeFighter.weaponKey,
      targets: this.fighters,
      owner: this.activeFighter
    });
    this.combatFx.shot(muzzle.x, muzzle.y);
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
    } else if (!this.hasFired && !this.projectile) {
      this.attackRemaining = Math.max(0, this.attackRemaining - dt);
    }

    if (this.isCharging) {
      this.chargeElapsed = Math.min(POWER.chargeSeconds, this.chargeElapsed + dt);
    }
    if (this.isCharging && this.chargeSource === 'pointer' && !this.input.activePointer.isDown) {
      this.releaseShot('pointer');
    }
    if (!this.canAim && this.isCharging) {
      this.cancelCharge();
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
  }

  drawAim() {
    const muzzle = this.getMuzzle();
    const ratio = this.getAimRatio();
    const speed = this.getShotSpeed(ratio);

    this.aimGraphics.lineStyle(AIM.lineWidth, AIM.color, 1);
    this.aimGraphics.lineBetween(
      muzzle.x,
      muzzle.y,
      muzzle.x + muzzle.directionX * AIM.lineLength,
      muzzle.y + muzzle.directionY * AIM.lineLength
    );

    const points = predictTrajectory({
      x: muzzle.x,
      y: muzzle.y,
      vx: muzzle.directionX * speed,
      vy: muzzle.directionY * speed,
      weapon: this.activeFighter.weapon,
      wind: this.wind,
      terrain: this.terrain,
      count: AIM.guideCount,
      stepSeconds: AIM.guideStepSeconds
    });

    for (const [index, point] of points.entries()) {
      const alpha = AIM.guideAlpha - index * AIM.guideFade;
      this.aimGraphics.fillStyle(AIM.guideColor, alpha);
      this.aimGraphics.fillCircle(point.x, point.y, AIM.guideRadius);
    }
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
    this.combatFx.explode(impact);

    if (!impact.outOfBounds) {
      this.terrain.carveCrater(impact.x, impact.y, impact.weapon.radius);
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
      fighter.flashOnHit();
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
        color,
        stroke: DAMAGE_TEXT.strokeColor,
        strokeThickness: DAMAGE_TEXT.strokeWidth
      }
    ).setOrigin(0.5).setDepth(DAMAGE_TEXT.depth).setScale(0.9);

    this.tweens.add({
      targets: text,
      y: text.y - DAMAGE_TEXT.rise,
      scale: 1.1,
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
    this.scene.start('Lab');
  }

  updateHud() {
    this.updateTurnIndicators();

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
        maxHp: fighter.maxHp,
        weapon: fighter.weapon.name
      })),
      currentName,
      phase: PHASE_LABELS[this.phase],
      timeLeft,
      wind: this.wind
    });
  }

  updateTurnIndicators() {
    const fighter = this.activeFighter;
    const isActiveTurn = (this.phase === PHASE.MOVE || this.phase === PHASE.ATTACK) && fighter.alive;
    const showPower = isActiveTurn && this.phase === PHASE.ATTACK && !this.hasFired && !this.projectile;
    const showSkip = this.phase === PHASE.MOVE && fighter.alive;

    this.turnMarker.setVisible(isActiveTurn);
    this.skipButton.setVisible(showSkip);
    this.skipLabel.setVisible(showSkip);
    this.powerBarBackground.setVisible(showPower);
    this.powerBarFill.setVisible(showPower);
    this.powerPercentText.setVisible(showPower);

    if (!isActiveTurn) {
      return;
    }

    this.turnMarker.setPosition(fighter.x, fighter.y - TURN_MARKER.offsetY);

    if (!showPower) {
      return;
    }

    const ratio = this.getChargeRatio();
    const barX = fighter.x - POWER_BAR.width / 2;
    const barY = fighter.y - POWER_BAR.offsetY;

    this.powerBarBackground.setPosition(barX, barY);
    this.powerBarFill.setPosition(barX, barY).setScale(ratio, 1);
    this.powerBarFill.setFillStyle(this.powerBarColor(ratio));
    this.powerPercentText.setPosition(fighter.x, fighter.y - POWER_PERCENT.offsetY);
    this.powerPercentText.setText(`${Math.round(ratio * 100)}%`);
  }

  powerBarColor(ratio) {
    if (ratio >= POWER.highAt) {
      return POWER.highColor;
    }
    if (ratio >= POWER.midAt) {
      return POWER.midColor;
    }
    return POWER.lowColor;
  }
}
