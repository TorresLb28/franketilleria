import Phaser from 'phaser';
import { TURN } from '../core/constants.js';
import { createBackground } from './background.js';
import { COLORS, DEPTHS } from './battleConfig.js';
import { Fighter } from './Fighter.js';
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

    this.movementRemaining = TURN.moveSeconds;
    this.movementActive = true;

    const leftX = 220;
    const rightX = 980;
    this.fighters = [
      new Fighter(this, { x: leftX, y: this.terrain.surfaceY(leftX), stats: { mobility: 100 } }),
      new Fighter(this, { x: rightX, y: this.terrain.surfaceY(rightX), stats: { mobility: 100 } })
    ];
    for (const fighter of this.fighters) {
      fighter.body.setDepth(DEPTHS.fighter);
    }

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('A,D,ENTER');
    this.timerText = this.add.text(640, 40, '', {
      fontSize: '24px',
      color: '#ffffff'
    }).setOrigin(0.5).setDepth(DEPTHS.ui).setScrollFactor(0);

    this.keys.ENTER.on('down', () => {
      this.movementActive = false;
      this.movementRemaining = 0;
    });

    this.events.once('shutdown', () => {
      this.background?.destroy();
      this.terrain?.destroy();
    });

    this.updateTimerText();
  }

  update(_, delta) {
    this.background?.update(delta);

    if (this.movementActive) {
      this.movementRemaining = Math.max(0, this.movementRemaining - delta / 1000);
      if (this.movementRemaining === 0) {
        this.movementActive = false;
      }
    }

    const input = this.movementActive
      ? {
        left: this.cursors.left.isDown || this.keys.A.isDown,
        right: this.cursors.right.isDown || this.keys.D.isDown
      }
      : { left: false, right: false };

    for (const fighter of this.fighters) {
      fighter.update(delta, fighter === this.fighters[0] ? input : { left: false, right: false }, this.terrain);
    }

    this.updateTimerText();
  }

  updateTimerText() {
    this.timerText.setText(`Movimiento: ${this.movementRemaining.toFixed(1)}s`);
  }
}
