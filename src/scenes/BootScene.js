import Phaser from 'phaser';
import partsData from '../../data/parts.json';
import { SLOTS } from '../core/constants.js';
import { createBackground } from './background.js';
import { createCreatureView, setFacing } from '../ui/creatureView.js';

const COLORS = Object.freeze({
  title: '#f5e663',
  shadow: '#7b4fbf',
  text: '#ffffff'
});

const LAYOUT = Object.freeze({
  centerX: 640,
  titleY: 220,
  subtitleY: 300,
  creatureY: 480,
  leftCreatureX: 320,
  rightCreatureX: 960,
  creatureScale: 2.2,
  promptY: 660
});

const ANIMATION = Object.freeze({
  floatDistance: 14,
  floatDuration: 1600,
  secondCreatureDelay: 450,
  titleRise: 30,
  titleDuration: 900,
  blinkAlpha: 0.25,
  blinkDuration: 700,
  shadowOffset: 6,
  shadowBlur: 0
});

function firstPartOfEachSlot(parts) {
  return SLOTS.map((slot) => {
    const part = parts.find((candidate) => candidate.slot === slot);

    if (!part) {
      throw new Error(`Missing part for slot: ${slot}`);
    }

    return part;
  });
}

function createShowcaseCreature(scene, parts, x, facing, delay) {
  const view = createCreatureView(scene, parts, x, LAYOUT.creatureY, LAYOUT.creatureScale);
  setFacing(view, facing);

  scene.tweens.add({
    targets: view,
    y: LAYOUT.creatureY - ANIMATION.floatDistance,
    duration: ANIMATION.floatDuration,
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
    this.background = createBackground(this);

    const showcaseParts = firstPartOfEachSlot(partsData.parts);
    createShowcaseCreature(this, showcaseParts, LAYOUT.leftCreatureX, 1, 0);
    createShowcaseCreature(this, showcaseParts, LAYOUT.rightCreatureX, -1, ANIMATION.secondCreatureDelay);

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
      this.background?.destroy();
    });
  }

  update(_, delta) {
    this.background?.update(delta);
  }
}
