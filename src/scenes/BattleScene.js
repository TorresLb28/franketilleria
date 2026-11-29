import Phaser from 'phaser';
import { createBackground } from './background.js';
import { COLORS } from './battleConfig.js';
import { Terrain } from './Terrain.js';

export class BattleScene extends Phaser.Scene {
  constructor() {
    super('Battle');
  }

  create() {
    this.cameras.main.setBackgroundColor(COLORS.skyTop);
    this.background = createBackground(this);
    this.terrain = new Terrain(this);
    this.terrain.create();

    this.events.once('shutdown', () => {
      this.background?.destroy();
      this.terrain?.destroy();
    });
  }

  update(_time, delta) {
    this.background?.update(delta);
  }
}
