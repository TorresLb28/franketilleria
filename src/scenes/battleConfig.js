export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const WATER_LEVEL = 680;

export const COLORS = Object.freeze({
  skyTop: '#171026',
  skyBottom: '#4B2D7A',
  moonGlow: '#FFF3A0',
  moon: '#F5E663',
  glowFade: 'rgba(0, 0, 0, 0)',
  castle: '#4A356E',
  castleHighlight: '#6A4F9B',
  window: '#F5E663',
  cloudFar: '#3D2B63',
  cloudNear: '#5D3F86',
  rain: 'rgba(190, 170, 230, 0.22)',
  water: '#203D63',
  waterHighlight: '#5FBF6B',
  soil: '#3B2A5A',
  grass: '#5FBF6B'
});

export const TERRAIN = Object.freeze({
  baseY: 480,
  grassDepth: 6,
  waveA: Object.freeze({ amplitude: 60, frequency: 0.004 }),
  waveB: Object.freeze({ amplitude: 25, frequency: 0.011, phase: 1 })
});

export const CRATER = Object.freeze({
  radiusFactor: 1,
  maxRadius: 70,
  minSoilDepth: 6
});

export const TEXTURE_KEYS = Object.freeze({
  sky: 'battle-sky',
  castle: 'battle-castle',
  cloudsFar: 'battle-clouds-far',
  cloudsNear: 'battle-clouds-near',
  terrain: 'battle-terrain'
});

export const CASTLE = Object.freeze({
  x: 770,
  baseY: 520,
  width: 420,
  keepWidth: 180,
  keepHeight: 190,
  towerWidth: 74,
  towerHeight: 250,
  roofHeight: 56,
  roofOverhang: 10,
  battlement: 16,
  highlightHeight: 6,
  windowWidth: 14,
  windowHeight: 24,
  windowSpacingXFactor: 2.4,
  windowSpacingYFactor: 2.2,
  towerWindowX: 28,
  towerWindowY: 70,
  towerWindowColumns: 2,
  towerWindowRows: 4,
  keepWindowX: 42,
  keepWindowY: 62,
  keepWindowColumns: 4,
  keepWindowRows: 3
});

export const CLOUD_LOBES = Object.freeze([
  Object.freeze([0, 0, 1]),
  Object.freeze([0.8, -0.3, 0.75]),
  Object.freeze([-0.8, 0.1, 0.65])
]);

export const CLOUD_SHAPE = Object.freeze({
  phaseStep: 2.7,
  hashStep: 37,
  percentDivisor: 100,
  jitter: 36,
  centerRatio: 0.35,
  spreadRatio: 30,
  radiusBase: 26,
  radiusStep: 17,
  radiusRange: 28
});

export const CLOUDS = Object.freeze({
  far: Object.freeze({
    key: TEXTURE_KEYS.cloudsFar,
    width: 640,
    height: 170,
    y: 60,
    alpha: 0.55,
    speed: 6,
    count: 9,
    color: COLORS.cloudFar
  }),
  near: Object.freeze({
    key: TEXTURE_KEYS.cloudsNear,
    width: 760,
    height: 210,
    y: 170,
    alpha: 0.7,
    speed: 12,
    count: 7,
    color: COLORS.cloudNear
  })
});

export const STORM = Object.freeze({
  moonX: 1010,
  moonY: 120,
  moonRadius: 42,
  glowRadius: 110
});

export const LIGHTNING = Object.freeze({
  minDelayMs: 6000,
  maxDelayMs: 10000,
  durationMs: 80,
  alpha: 0.22,
  color: 0xffffff
});

export const RAIN = Object.freeze({
  count: 120,
  lineWidth: 1,
  xStep: 97,
  xOffset: 31,
  yStep: 53,
  yOffset: 17,
  slantX: 6,
  slantY: 18
});

export const WATER = Object.freeze({
  lineWidth: 2,
  waveStep: 16,
  waveFrequency: 0.05,
  waveAmplitude: 3
});

export const BACKGROUND_SCROLL = Object.freeze({
  sky: 0,
  castle: 0.2,
  farClouds: 0.4,
  nearClouds: 0.7
});

export const DEPTHS = Object.freeze({
  sky: -40,
  castle: -30,
  farClouds: -20,
  nearClouds: -10,
  lightning: -5,
  terrain: 0,
  fighter: 10,
  projectile: 15,
  ui: 20
});

export const GRAVITY = 900;
export const MAX_STEP_UP = 8;
export const JUMP = Object.freeze({ speed: 300 });

export const POWER = Object.freeze({
  chargeSeconds: 1.5,
  minSpeed: 180,
  maxSpeed: 900,
  previewRatio: 0.5,
  lowColor: 0x5fbf6b,
  midColor: 0xf5e663,
  highColor: 0xff5a5a,
  midAt: 0.5,
  highAt: 0.8
});
export const WIND_ACCEL = 12;
export const TEST_WIND = 4;

export const AIM = Object.freeze({
  lineLength: 28,
  lineWidth: 3,
  speedDegreesPerSecond: 60,
  minDegrees: -10,
  maxDegrees: 85,
  color: 0xf5e663,
  guideCount: 4,
  guideStepSeconds: 0.12,
  guideRadius: 4,
  guideColor: 0xfff3a0,
  guideAlpha: 0.9,
  guideFade: 0.16
});

export const PROJECTILE = Object.freeze({
  radius: 5,
  muzzleDistance: 20,
  muzzleOffsetY: 12,
  maxStepPx: 4,
  ownerGraceSeconds: 0.08,
  color: 0xfff3a0
});

export const GRENADE_FUSE = 3;

export const BOUNCE = Object.freeze({
  verticalFactor: 0.6,
  horizontalFactor: 0.8,
  clearance: 1
});

export const POWER_BAR = Object.freeze({
  width: 150,
  height: 14,
  offsetY: 118,
  background: 0x171026,
  border: 0xf5e663,
  alpha: 0.95
});

export const POWER_PERCENT = Object.freeze({
  offsetY: 100,
  fontSize: '14px',
  color: '#ffffff'
});

export const TURN_MARKER = Object.freeze({
  offsetY: 140,
  text: '▼ Tu turno',
  fontSize: '18px',
  color: '#f5e663',
  depth: DEPTHS.ui + 4,
  pulseDurationMs: 700,
  pulseScale: 1.08
});

export const SKIP_BUTTON = Object.freeze({
  x: WORLD_WIDTH / 2,
  y: 190,
  width: 230,
  height: 34,
  fill: 0x2d2145,
  hoverFill: 0x6a4f9b,
  border: 0xf5e663,
  borderWidth: 2,
  textColor: '#f5e663',
  fontSize: '18px',
  label: 'Pasar a ataque (Tab)',
  depth: DEPTHS.ui + 5
});

export const HIT_FLASH = Object.freeze({
  color: 0xffffff,
  durationMs: 110
});

export const EXPLOSION = Object.freeze({
  durationMs: 300,
  alpha: 0.85,
  color: 0xff8c1a
});

export const FX = Object.freeze({
  textureSize: 8,
  textureKeys: Object.freeze({
    orange: 'combat-fx-orange',
    yellow: 'combat-fx-yellow'
  }),
  shakeDurationMs: 180,
  shakeIntensity: 0.015,
  depthOffset: 1,
  maxParticles: 160,
  lifespanMs: 420,
  speedMin: 80,
  speedMax: 260,
  gravityY: 420,
  scaleStart: 1,
  scaleEnd: 0,
  explosionCount: 24,
  shotCount: 8,
  lightningCount: 14,
  lightningWeaponKey: 'bolt',
  orange: 0xff8c1a,
  yellow: 0xfff3a0
});

export const AUDIO = Object.freeze({
  keys: Object.freeze(['shot', 'explosion', 'lightning']),
  instances: 2,
  volume: Object.freeze({
    shot: 0.5,
    explosion: 0.65,
    lightning: 0.4
  })
});

export const AMBIENT = Object.freeze({
  registryKey: 'muted',
  masterVolume: 0.5,
  musicVolume: 0.075,
  thunderVolume: 0.18,
  stepMs: 260,
  noteDurationSeconds: 0.24,
  attackSeconds: 0.02,
  releaseSeconds: 0.12,
  bassEverySteps: 4,
  bassFrequency: 110,
  wave: 'square',
  bassWave: 'triangle',
  sequence: Object.freeze([220, 261.63, 329.63, 392, 329.63, 261.63, 220, 174.61]),
  thunderDurationSeconds: 0.9,
  thunderFilterHz: 320
});

export const MUTE_TEXT = Object.freeze({
  x: 20,
  y: 690,
  fontSize: '16px',
  color: '#e7d9ff',
  depth: DEPTHS.ui + 5,
  on: 'M: sonido activado',
  off: 'M: silenciado'
});

export const DAMAGE_TEXT = Object.freeze({
  offsetY: 150,
  rise: 34,
  durationMs: 900,
  fontSize: '26px',
  fontStyle: 'bold',
  color: '#ff6b6b',
  waterColor: '#9fd8ff',
  strokeColor: '#14101f',
  strokeWidth: 4,
  depth: DEPTHS.ui + 3
});

export const FINAL_SCREEN = Object.freeze({
  centerX: 640,
  centerY: 330,
  width: 620,
  height: 210,
  panel: 0x171026,
  panelAlpha: 0.92,
  border: 0xf5e663,
  borderWidth: 3,
  titleOffsetY: 36,
  promptOffsetY: 48,
  titleFontSize: '42px',
  promptFontSize: '20px',
  titleColor: '#f5e663',
  promptColor: '#e7d9ff',
  depth: DEPTHS.ui + 4
});
