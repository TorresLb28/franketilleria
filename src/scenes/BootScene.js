import Phaser from 'phaser';
import partsData from '../../data/parts.json';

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
    this.add.text(640, 300, 'FrankenTillería', { fontSize: '64px', color: '#f5e663' }).setOrigin(0.5);
    this.add.text(640, 400, 'Haz clic para ver los controles', { fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
    this.input.once('pointerdown', () => this.scene.start('Controls'));
  }
}
