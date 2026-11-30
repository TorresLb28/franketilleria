import Phaser from 'phaser';
import partsData from '../../data/parts.json';
import { SLOTS } from '../core/constants.js';
import { createBackground } from './background.js';
import { AMBIENT, DEPTHS, MUTE_TEXT } from './battleConfig.js';
import { AmbientAudio, unlockAudioOnFirstInput } from './CombatFx.js';
import { createCreatureView, setFacing } from '../ui/creatureView.js';
import { Terrain } from './Terrain.js';

const COLORS = Object.freeze({
  title: '#f5e663',
  shadow: '#7b4fbf',
  text: '#ffffff'
});

const LAYOUT = Object.freeze({
  centerX: 640,
  titleY: 220,
  subtitleY: 300,
  leftCreatureX: 320,
  rightCreatureX: 960,
  creatureScale: 2.2,
  promptY: 660
});

const ANIMATION = Object.freeze({
  breatheScale: 1.04,
  idleDuration: 1100,
  secondCreatureDelay: 450,
  titleRise: 30,
  titleDuration: 900,
  blinkAlpha: 0.25,
  blinkDuration: 700,
  shadowOffset: 6,
  shadowBlur: 0
});

const SHOWCASE_PART_IDS = Object.freeze([
  Object.freeze({
    head: 'head_square',
    torso: 'torso_stitched',
    arms: 'arms_cannon',
    legs: 'legs_plain'
  }),
  Object.freeze({
    head: 'head_eye',
    torso: 'torso_tesla',
    arms: 'arms_grenade',
    legs: 'legs_spring'
  })
]);

function partsForIds(partIds) {
  return SLOTS.map((slot) => {
    const id = partIds[slot];
    const part = partsData.parts.find((candidate) => candidate.id === id);

    if (!part) {
      throw new Error(`Unknown part: ${id}`);
    }

    return part;
  });
}

function createShowcaseCreature(scene, parts, x, y, facing, delay) {
  const view = createCreatureView(scene, parts, x, y, LAYOUT.creatureScale);

  view.setDepth(DEPTHS.fighter);
  setFacing(view, facing);

  scene.tweens.add({
    targets: view,
    scaleY: LAYOUT.creatureScale * ANIMATION.breatheScale,
    duration: ANIMATION.idleDuration,
    delay,
    ease: 'Sine.easeInOut',
    yoyo: true,
    repeat: -1
  });
}

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    const onLoadError = (file) => console.warn(`No se pudo cargar ${file.url}`);

    this.load.on('loaderror', onLoadError);
    this.events.once('shutdown', () => this.load.off('loaderror', onLoadError));

    for (const part of partsData.parts) {
      this.load.image(part.sprite, `assets/sprites/${part.sprite}.png`);
    }
  }

  create() {
    this.ambientAudio = new AmbientAudio(this);
    this.background = createBackground(this, { onLightning: () => this.ambientAudio.thunder() });
    this.terrain = new Terrain(this);
    this.terrain.create();

    for (const [index, x] of [LAYOUT.leftCreatureX, LAYOUT.rightCreatureX].entries()) {
      createShowcaseCreature(
        this,
        partsForIds(SHOWCASE_PART_IDS[index]),
        x,
        this.terrain.surfaceY(x),
        index === 0 ? 1 : -1,
        index === 0 ? 0 : ANIMATION.secondCreatureDelay
      );
    }

    const title = this.add.text(LAYOUT.centerX, LAYOUT.titleY - ANIMATION.titleRise, 'FrankenTillería', {
      fontFamily: 'Arial',
      fontSize: '72px',
      fontStyle: 'bold',
      color: COLORS.title
    })
      .setOrigin(0.5)
      .setAlpha(0)
      .setShadow(
        ANIMATION.shadowOffset,
        ANIMATION.shadowOffset,
        COLORS.shadow,
        ANIMATION.shadowBlur,
        false,
        true
      );

    this.tweens.add({
      targets: title,
      y: LAYOUT.titleY,
      alpha: 1,
      duration: ANIMATION.titleDuration,
      ease: 'Cubic.easeOut'
    });

    this.add.text(LAYOUT.centerX, LAYOUT.subtitleY, 'Ensambla tu criatura y enfréntate a tu rival', {
      fontFamily: 'Arial',
      fontSize: '26px',
      color: COLORS.text
    }).setOrigin(0.5);

    const prompt = this.add.text(LAYOUT.centerX, LAYOUT.promptY, 'Haz clic o pulsa Enter para empezar', {
      fontFamily: 'Arial',
      fontSize: '24px',
      color: COLORS.title
    }).setOrigin(0.5);

    this.tweens.add({
      targets: prompt,
      alpha: ANIMATION.blinkAlpha,
      duration: ANIMATION.blinkDuration,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1
    });

    this.isMuted = this.registry.get(AMBIENT.registryKey) === true;
    this.muteText = this.add.text(
      MUTE_TEXT.x,
      MUTE_TEXT.y,
      this.isMuted ? MUTE_TEXT.off : MUTE_TEXT.on,
      {
        fontFamily: 'Arial',
        fontSize: MUTE_TEXT.fontSize,
        color: MUTE_TEXT.color
      }
    ).setDepth(MUTE_TEXT.depth).setScrollFactor(0);
    this.muteKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.handleToggleMute = () => {
      this.isMuted = !this.isMuted;
      this.ambientAudio.setMuted(this.isMuted);
      this.muteText.setText(this.isMuted ? MUTE_TEXT.off : MUTE_TEXT.on);
    };
    this.muteKey.on('down', this.handleToggleMute);
    this.removeAudioUnlock = unlockAudioOnFirstInput(this, () => this.ambientAudio.start());

    const startControls = () => {
      this.input.off('pointerdown', startControls);
      this.input.keyboard.off('keydown-ENTER', startControls);
      this.scene.start('Controls');
    };

    this.input.once('pointerdown', startControls);
    this.input.keyboard.once('keydown-ENTER', startControls);

    this.events.once('shutdown', () => {
      this.input.off('pointerdown', startControls);
      this.input.keyboard.off('keydown-ENTER', startControls);
      this.muteKey.off('down', this.handleToggleMute);
      this.removeAudioUnlock?.();
      this.ambientAudio?.destroy();
      this.background?.destroy();
      this.terrain?.destroy();
    });
  }

  update(_, delta) {
    this.background?.update(delta);
  }
}
