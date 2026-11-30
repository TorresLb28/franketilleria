import { DEPTHS, WORLD_WIDTH } from './battleConfig.js';

const HUD_COLORS = Object.freeze({
  panel: 0x171026,
  panelAlpha: 0.78,
  border: 0x6a4f9b,
  barTrack: 0x2d2145,
  barFill: 0x5fbf6b,
  name: '#fff3a0',
  value: '#f5e663',
  detail: '#e7d9ff'
});

const SIDE_MARGIN = 20;
const SIDE_PANEL_WIDTH = 280;

const TEXT_STYLE = Object.freeze({
  fontFamily: 'Arial'
});

const LAYOUT = Object.freeze({
  panelWidth: SIDE_PANEL_WIDTH,
  panelHeight: 104,
  panelY: 18,
  sideX: Object.freeze([SIDE_MARGIN, WORLD_WIDTH - SIDE_MARGIN - SIDE_PANEL_WIDTH]),
  centerX: WORLD_WIDTH / 2,
  centerWidth: 400,
  centerHeight: 126,
  nameOffsetX: 14,
  nameOffsetY: 12,
  hpOffsetY: 12,
  barOffsetX: 14,
  barOffsetY: 44,
  barWidth: 252,
  barHeight: 14,
  weaponOffsetY: 72,
  turnOffsetY: 14,
  phaseOffsetY: 48,
  timeOffsetY: 76,
  windOffsetY: 104
});

const HUD_DEPTHS = Object.freeze({
  panels: DEPTHS.ui,
  bars: DEPTHS.ui + 1,
  text: DEPTHS.ui + 2
});

function setText(textObject, value) {
  if (textObject.text !== value) {
    textObject.setText(value);
  }
}

function windLabel(wind) {
  if (wind > 0) {
    return `Viento: → ${wind}`;
  }
  if (wind < 0) {
    return `Viento: ← ${Math.abs(wind)}`;
  }
  return 'Viento: 0';
}

export class Hud {
  constructor(scene) {
    this.scene = scene;
    this.panels = scene.add.graphics().setDepth(HUD_DEPTHS.panels).setScrollFactor(0);
    this.bars = scene.add.graphics().setDepth(HUD_DEPTHS.bars).setScrollFactor(0);
    this.playerSlots = LAYOUT.sideX.map((panelX, index) => this.createPlayerSlot(panelX, index));
    this.turnText = this.createCenteredText(LAYOUT.turnOffsetY, '26px', HUD_COLORS.name, 'bold');
    this.phaseText = this.createCenteredText(LAYOUT.phaseOffsetY, '20px', HUD_COLORS.detail);
    this.timeText = this.createCenteredText(LAYOUT.timeOffsetY, '18px', HUD_COLORS.detail);
    this.windText = this.createCenteredText(LAYOUT.windOffsetY, '22px', HUD_COLORS.value, 'bold');
    this.drawPanels();
  }

  createPlayerSlot(panelX, index) {
    const textX = panelX + LAYOUT.nameOffsetX;
    const hpX = panelX + LAYOUT.panelWidth - LAYOUT.nameOffsetX;
    const name = this.scene.add.text(textX, LAYOUT.panelY + LAYOUT.nameOffsetY, '', {
      fontFamily: TEXT_STYLE.fontFamily,
      fontSize: '20px',
      fontStyle: 'bold',
      color: HUD_COLORS.name
    }).setDepth(HUD_DEPTHS.text).setScrollFactor(0);
    const hp = this.scene.add.text(hpX, LAYOUT.panelY + LAYOUT.hpOffsetY, '', {
      fontFamily: TEXT_STYLE.fontFamily,
      fontSize: '18px',
      color: HUD_COLORS.value
    }).setOrigin(1, 0).setDepth(HUD_DEPTHS.text).setScrollFactor(0);
    const weapon = this.scene.add.text(textX, LAYOUT.panelY + LAYOUT.weaponOffsetY, '', {
      fontFamily: TEXT_STYLE.fontFamily,
      fontSize: '16px',
      color: HUD_COLORS.detail
    }).setDepth(HUD_DEPTHS.text).setScrollFactor(0);

    return { name, hp, weapon, index };
  }

  createCenteredText(offsetY, fontSize, color, fontStyle = 'normal') {
    return this.scene.add.text(LAYOUT.centerX, LAYOUT.panelY + offsetY, '', {
      fontFamily: TEXT_STYLE.fontFamily,
      fontSize,
      fontStyle,
      color
    }).setOrigin(0.5, 0).setDepth(HUD_DEPTHS.text).setScrollFactor(0);
  }

  drawPanels() {
    const graphics = this.panels;
    graphics.fillStyle(HUD_COLORS.panel, HUD_COLORS.panelAlpha);
    graphics.lineStyle(2, HUD_COLORS.border, 0.9);

    for (const panelX of LAYOUT.sideX) {
      graphics.fillRect(panelX, LAYOUT.panelY, LAYOUT.panelWidth, LAYOUT.panelHeight);
      graphics.strokeRect(panelX, LAYOUT.panelY, LAYOUT.panelWidth, LAYOUT.panelHeight);
    }

    const centerX = LAYOUT.centerX - LAYOUT.centerWidth / 2;
    graphics.fillRect(centerX, LAYOUT.panelY, LAYOUT.centerWidth, LAYOUT.centerHeight);
    graphics.strokeRect(centerX, LAYOUT.panelY, LAYOUT.centerWidth, LAYOUT.centerHeight);
  }

  update({ players, currentName, phase, timeLeft, wind }) {
    this.updatePlayers(players);
    setText(this.turnText, `Turno de ${currentName}`);
    setText(this.phaseText, phase);
    setText(this.timeText, `${timeLeft.toFixed(1)} s`);
    setText(this.windText, windLabel(wind));
  }

  updatePlayers(players) {
    this.bars.clear();

    for (const slot of this.playerSlots) {
      const player = players[slot.index];
      setText(slot.name, player ? player.name : '');
      setText(slot.hp, player ? `${player.hp}/${player.maxHp} hp` : '');
      setText(slot.weapon, player ? `Arma: ${player.weapon}` : '');

      if (!player) {
        continue;
      }

      const ratio = player.maxHp > 0 ? Math.min(1, Math.max(0, player.hp / player.maxHp)) : 0;
      const barX = LAYOUT.sideX[slot.index] + LAYOUT.barOffsetX;
      const barY = LAYOUT.panelY + LAYOUT.barOffsetY;

      this.bars.fillStyle(HUD_COLORS.barTrack, 1);
      this.bars.fillRect(barX, barY, LAYOUT.barWidth, LAYOUT.barHeight);
      this.bars.fillStyle(HUD_COLORS.barFill, 1);
      this.bars.fillRect(barX, barY, LAYOUT.barWidth * ratio, LAYOUT.barHeight);
    }
  }
}
