import Phaser from 'phaser';
import partsData from '../../data/parts.json';
import weaponsData from '../../data/weapons.json';
import { SLOTS } from '../core/constants.js';
import { computeStats } from '../core/stats.js';
import { createCreatureView } from '../ui/creatureView.js';
import { UiAudio } from './CombatFx.js';

const COLORS = Object.freeze({
  background: 0x14101f,
  panel: 0x24193a,
  border: 0x7b4fbf,
  pedestal: 0x2f8f57,
  button: 0xf5e663,
  buttonHover: 0xfff3a0,
  text: '#ffffff',
  muted: '#b9a7d6'
});

const LAYOUT = Object.freeze({
  titleY: 45,
  subtitleY: 92,
  creaturePanel: Object.freeze({ x: 50, y: 130, width: 670, height: 490 }),
  optionsPanel: Object.freeze({ x: 745, y: 145, width: 485, height: 475 }),
  creature: Object.freeze({ x: 385, y: 500, scale: 3 }),
  pedestalY: 510,
  creatureLabelY: 565,
  nickname: Object.freeze({ x: 385, y: 180, width: 320, height: 42, labelY: 152, maxLength: 14 }),
  firstRowY: 210,
  rowSpacing: 100,
  ready: Object.freeze({ x: 640, y: 665, width: 240, height: 54 }),
  statsPanel: Object.freeze({ x: 1005, y: 670, width: 450, height: 82 }),
  statsText: Object.freeze({
    weaponY: 648,
    leftX: 880,
    rightX: 1100,
    rowY: Object.freeze([674, 698])
  })
});

const SLOT_LABELS = Object.freeze({
  head: 'Cabeza',
  torso: 'Torso',
  arms: 'Brazos',
  legs: 'Piernas'
});

function groupPartsBySlot(parts) {
  const grouped = Object.fromEntries(SLOTS.map((slot) => [slot, []]));

  for (const part of parts) {
    if (!Object.hasOwn(grouped, part?.slot)) {
      throw new Error(`Unknown slot: ${part?.slot}`);
    }
    if (typeof part.id !== 'string' || typeof part.name !== 'string') {
      throw new Error(`Invalid part: ${part.id}`);
    }
    grouped[part.slot].push(part);
  }

  for (const slot of SLOTS) {
    if (grouped[slot].length === 0) {
      throw new Error(`No parts for slot: ${slot}`);
    }
  }

  return grouped;
}

function getWeaponName(armsPart) {
  const weapon = weaponsData[armsPart.weapon];

  if (!weapon) {
    throw new Error(`Unknown weapon: ${armsPart.weapon}`);
  }

  return weapon.name;
}

function createButton(scene, { x, y, width, height, label, fill, hoverFill, textColor, fontSize }, onClick) {
  const background = scene.add.rectangle(x, y, width, height, fill)
    .setStrokeStyle(2, COLORS.border)
    .setInteractive({ useHandCursor: true });

  const labelText = scene.add.text(x, y, label, {
    fontFamily: 'Arial',
    fontSize: fontSize ?? '26px',
    color: textColor ?? COLORS.text
  }).setOrigin(0.5);

  background.on('pointerover', () => background.setFillStyle(hoverFill));
  background.on('pointerout', () => background.setFillStyle(fill));
  background.on('pointerdown', onClick);

  return { background, label: labelText };
}

export class LabScene extends Phaser.Scene {
  constructor() {
    super('Lab');
    this.confirmedPlayers = [];
  }

  init(data) {
    const players = data?.players ?? [];

    if (!Array.isArray(players) || players.length > 1) {
      throw new Error('Lab accepts zero or one confirmed player');
    }

    this.confirmedPlayers = players.map((player) => {
      if (typeof player?.name !== 'string' || player.partIds === null || typeof player.partIds !== 'object') {
        throw new Error('Invalid confirmed player');
      }

      return { name: player.name, partIds: { ...player.partIds } };
    });
  }

  get currentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  get isLastPlayer() {
    return this.confirmedPlayers.length === 1;
  }

  get selectedIndices() {
    return this.currentPlayer.selectedIndices;
  }

  create() {
    this.partsBySlot = groupPartsBySlot(partsData.parts);

    this.players = [
      ...this.confirmedPlayers,
      {
        name: this.getDefaultName(this.confirmedPlayers.length),
        selectedIndices: Object.fromEntries(SLOTS.map((slot) => [slot, 0]))
      }
    ];
    this.currentPlayerIndex = this.confirmedPlayers.length;
    this.rows = {};
    this.buttons = [];
    this.creatureView = null;
    this.uiAudio = new UiAudio(this);
    this.nicknameDraft = '';
    this.isEditingNickname = false;
    this.isLeaving = false;
    this.pendingTransition = null;

    this.drawPanels();
    this.drawRows();
    this.drawStatsPanel();
    this.drawReadyButton();
    this.drawNicknameField();
    this.showCurrentPlayer();

    this.input.on('pointerdown', this.handleScenePointerDown, this);
    this.input.keyboard.on('keydown', this.handleNicknameKeydown, this);

    this.events.once('shutdown', () => {
      for (const button of this.buttons) {
        button.removeAllListeners();
      }
      this.input.off('pointerdown', this.handleScenePointerDown, this);
      this.input.keyboard.off('keydown', this.handleNicknameKeydown, this);
      this.pendingTransition?.remove(false);
      this.uiAudio.destroy();
    });
  }

  drawPanels() {
    const { creaturePanel, optionsPanel } = LAYOUT;

    for (const panel of [creaturePanel, optionsPanel]) {
      this.add.rectangle(
        panel.x + panel.width / 2,
        panel.y + panel.height / 2,
        panel.width,
        panel.height,
        COLORS.panel
      ).setStrokeStyle(2, COLORS.border);
    }

    this.titleText = this.add.text(640, LAYOUT.titleY, '', {
      fontFamily: 'Arial',
      fontSize: '40px',
      color: COLORS.text
    }).setOrigin(0.5);

    this.subtitleText = this.add.text(640, LAYOUT.subtitleY, '', {
      fontFamily: 'Arial',
      fontSize: '22px',
      color: COLORS.text
    }).setOrigin(0.5);

    this.add.ellipse(LAYOUT.creature.x, LAYOUT.pedestalY, 220, 40, COLORS.pedestal);
    this.add.text(LAYOUT.creature.x, LAYOUT.creatureLabelY, 'Tu criatura', {
      fontFamily: 'Arial',
      fontSize: '20px',
      color: COLORS.text
    }).setOrigin(0.5);
  }

  drawRows() {
    for (const [index, slot] of SLOTS.entries()) {
      const y = LAYOUT.firstRowY + index * LAYOUT.rowSpacing;

      this.add.text(775, y, SLOT_LABELS[slot], {
        fontFamily: 'Arial',
        fontSize: '26px',
        color: COLORS.text
      }).setOrigin(0, 0.5);

      const name = this.add.text(1080, y, '', {
        fontFamily: 'Arial',
        fontSize: '18px',
        color: COLORS.text,
        align: 'center',
        wordWrap: { width: 180 }
      }).setOrigin(0.5);

      const counter = this.add.text(1080, y + 30, '', {
        fontFamily: 'Arial',
        fontSize: '14px',
        color: COLORS.muted
      }).setOrigin(0.5);

      const previous = createButton(this, {
        x: 955, y, width: 48, height: 48, label: '◀',
        fill: COLORS.panel, hoverFill: COLORS.border
      }, () => {
        this.uiAudio.playUiClick();
        this.changePart(slot, -1);
      }).background;

      const next = createButton(this, {
        x: 1200, y, width: 48, height: 48, label: '▶',
        fill: COLORS.panel, hoverFill: COLORS.border
      }, () => {
        this.uiAudio.playUiClick();
        this.changePart(slot, 1);
      }).background;

      this.buttons.push(previous, next);
      this.rows[slot] = { name, counter };
    }
  }

  drawStatsPanel() {
    const { statsPanel, statsText } = LAYOUT;

    this.add.rectangle(
      statsPanel.x, statsPanel.y, statsPanel.width, statsPanel.height, COLORS.panel
    ).setStrokeStyle(2, COLORS.border);

    this.weaponText = this.add.text(statsPanel.x, statsText.weaponY, '', {
      fontFamily: 'Arial',
      fontSize: '17px',
      color: '#f5e663'
    }).setOrigin(0.5);

    const style = { fontFamily: 'Arial', fontSize: '16px', color: COLORS.text };
    const [firstRowY, secondRowY] = statsText.rowY;

    this.statTexts = {
      hp: this.add.text(statsText.leftX, firstRowY, '', style).setOrigin(0.5),
      mobility: this.add.text(statsText.rightX, firstRowY, '', style).setOrigin(0.5),
      resistance: this.add.text(statsText.leftX, secondRowY, '', style).setOrigin(0.5),
      damage: this.add.text(statsText.rightX, secondRowY, '', style).setOrigin(0.5)
    };
  }

  drawReadyButton() {
    const { background, label } = createButton(this, {
      ...LAYOUT.ready,
      label: '',
      fill: COLORS.button,
      hoverFill: COLORS.buttonHover,
      textColor: '#14101f',
      fontSize: '24px'
    }, () => this.confirmSelection());

    this.buttons.push(background);
    this.readyLabel = label;
  }

  drawNicknameField() {
    const { nickname } = LAYOUT;

    this.add.text(nickname.x, nickname.labelY, 'Nombre (opcional)', {
      fontFamily: 'Arial',
      fontSize: '18px',
      color: COLORS.muted
    }).setOrigin(0.5);

    this.nicknameBox = this.add.rectangle(
      nickname.x, nickname.y, nickname.width, nickname.height, COLORS.panel
    ).setStrokeStyle(2, COLORS.border)
      .setInteractive({ useHandCursor: true });

    this.nicknameText = this.add.text(nickname.x, nickname.y, '', {
      fontFamily: 'Arial',
      fontSize: '22px',
      color: COLORS.text
    }).setOrigin(0.5);

    this.nicknameBox.on('pointerdown', () => this.startNicknameEdit());
    this.buttons.push(this.nicknameBox);
    this.updateNicknameText();
  }

  updateNicknameText() {
    const label = this.isEditingNickname ? this.nicknameDraft : this.currentPlayer.name;

    this.nicknameText.setText(label);
    this.nicknameBox.setStrokeStyle(2, this.isEditingNickname ? COLORS.button : COLORS.border);
  }

  getDefaultName(index = this.currentPlayerIndex) {
    return `Jugador ${index + 1}`;
  }

  startNicknameEdit() {
    if (this.isEditingNickname) {
      return;
    }

    this.nicknameDraft = this.currentPlayer.name;
    this.isEditingNickname = true;
    this.updateNicknameText();
  }

  commitNickname() {
    if (!this.isEditingNickname) {
      return;
    }

    const name = this.nicknameDraft.trim() || this.getDefaultName();

    this.currentPlayer.name = name;
    this.isEditingNickname = false;
    this.nicknameDraft = '';
    this.updateTitleText();
    this.updateNicknameText();
  }

  handleScenePointerDown(pointer) {
    if (!this.isEditingNickname) {
      return;
    }

    const { x, y, width, height } = LAYOUT.nickname;
    const isInside = Math.abs(pointer.x - x) <= width / 2 && Math.abs(pointer.y - y) <= height / 2;

    if (!isInside) {
      this.commitNickname();
    }
  }

  handleNicknameKeydown(event) {
    if (!this.isEditingNickname) {
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      this.commitNickname();
      return;
    }

    if (event.key === 'Backspace') {
      event.preventDefault();
      this.nicknameDraft = this.nicknameDraft.slice(0, -1);
      this.updateNicknameText();
      return;
    }

    const isPrintable = typeof event.key === 'string'
      && event.key.length === 1
      && !event.ctrlKey
      && !event.metaKey
      && !event.altKey;

    if (!isPrintable || this.nicknameDraft.length >= LAYOUT.nickname.maxLength) {
      return;
    }

    event.preventDefault();
    this.nicknameDraft += event.key;
    this.updateNicknameText();
  }

  getSelectedParts() {
    return SLOTS.map((slot) => this.partsBySlot[slot][this.selectedIndices[slot]]);
  }

  drawCreature() {
    this.creatureView?.destroy();

    const { x, y, scale } = LAYOUT.creature;

    this.creatureView = createCreatureView(this, this.getSelectedParts(), x, y, scale);
  }

  updateStatsPanel() {
    const stats = computeStats(this.getSelectedParts());
    const arms = this.partsBySlot.arms[this.selectedIndices.arms];

    this.weaponText.setText(`Arma: ${getWeaponName(arms)}`);
    this.statTexts.hp.setText(`Vida: ${Math.round(stats.hp)}`);
    this.statTexts.mobility.setText(`Movilidad: ${Math.round(stats.mobility)}`);
    this.statTexts.resistance.setText(`Resistencia: ${Math.round(stats.resistance * 100)}%`);
    this.statTexts.damage.setText(`Daño: x${stats.damage.toFixed(2)}`);
  }

  updateTitleText() {
    this.titleText.setText(`Laboratorio de Víctor · ${this.currentPlayer.name}`);
  }

  showCurrentPlayer() {
    this.updateTitleText();
    this.subtitleText.setText(this.isLastPlayer
      ? 'Elige las piezas de tu criatura y pulsa ¡A pelear!'
      : 'Elige las piezas de tu criatura y pulsa Listo');
    this.readyLabel.setText(this.isLastPlayer ? '¡A pelear!' : 'Listo');

    for (const slot of SLOTS) {
      this.updateRow(slot);
    }

    this.drawCreature();
    this.updateStatsPanel();
  }

  confirmSelection() {
    if (this.isLeaving) {
      return;
    }

    this.commitNickname();
    const delayMs = this.uiAudio.playUiConfirm();
    this.isLeaving = true;

    this.pendingTransition = this.time.delayedCall(delayMs, () => {
      this.pendingTransition = null;

      if (!this.isLastPlayer) {
        this.scene.restart({
          players: [
            {
              name: this.currentPlayer.name,
              partIds: this.getPartIds()
            }
          ]
        });
        return;
      }

      this.scene.start('Battle', {
        players: this.players.map((player) => ({
          name: player.name,
          partIds: this.getPartIds(player)
        }))
      });
    });
  }

  updateRow(slot) {
    const options = this.partsBySlot[slot];
    const index = this.selectedIndices[slot];

    this.rows[slot].name.setText(options[index].name);
    this.rows[slot].counter.setText(`${index + 1} / ${options.length}`);
  }

  changePart(slot, step) {
    const count = this.partsBySlot[slot].length;
    const current = this.selectedIndices[slot];

    this.currentPlayer.selectedIndices = {
      ...this.selectedIndices,
      [slot]: (current + step + count) % count
    };

    this.updateRow(slot);
    this.drawCreature();
    this.updateStatsPanel();
  }

  getPartIds(player = this.currentPlayer) {
    if (player.partIds) {
      return { ...player.partIds };
    }

    return Object.fromEntries(SLOTS.map((slot) => [
      slot,
      this.partsBySlot[slot][player.selectedIndices[slot]].id
    ]));
  }
}
