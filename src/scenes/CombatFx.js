import { AMBIENT, AUDIO, DEPTHS, FX } from './battleConfig.js';

const AUDIO_MODULES = import.meta.glob([
  '/public/assets/audio/*.mp3',
  '/public/assets/audio/*.ogg',
  '/public/assets/audio/*.wav',
  '/public/assets/audio/*.m4a'
], {
  eager: true,
  import: 'default',
  query: '?url'
});

const SOUND_TERMS = Object.freeze({
  shot: Object.freeze(['shot', 'shoot', 'fire', 'disparo']),
  explosion: Object.freeze(['explosion', 'explode', 'blast', 'impacto']),
  lightning: Object.freeze(['lightning', 'thunder', 'zap', 'rayo', 'bolt'])
});

const PARTICLE_COLORS = Object.freeze([
  Object.freeze({ key: FX.textureKeys.orange, color: FX.orange }),
  Object.freeze({ key: FX.textureKeys.yellow, color: FX.yellow })
]);

export const UI_AUDIO = Object.freeze({
  click: Object.freeze({
    startFrequency: 620,
    endFrequency: 880,
    volume: 0.05,
    durationSeconds: 0.05,
    wave: 'square'
  }),
  confirm: Object.freeze({
    startFrequency: 660,
    endFrequency: 990,
    volume: 0.07,
    durationSeconds: 0.12,
    wave: 'triangle'
  }),
  attackSeconds: 0.005,
  releaseSeconds: 0.02,
  minGain: 0.0001,
  confirmDelayMs: 140
});

function soundKeyFromPath(path) {
  const fileName = path.split('/').pop()?.replace(/\.[^.]+$/, '').toLowerCase() ?? '';

  return AUDIO.keys.find((key) => (
    SOUND_TERMS[key].some((term) => fileName.includes(term))
  )) ?? null;
}

function normalizeAudioUrl(url) {
  return url.startsWith('/public/') ? url.slice('/public'.length) : url;
}

export function getCombatAudioManifest() {
  const manifest = Object.fromEntries(AUDIO.keys.map((key) => [key, []]));

  for (const [path, url] of Object.entries(AUDIO_MODULES)) {
    const key = soundKeyFromPath(path);

    if (key && typeof url === 'string') {
      manifest[key].push(normalizeAudioUrl(url));
    }
  }

  return manifest;
}

export function preloadCombatAudio(scene) {
  const manifest = getCombatAudioManifest();
  const onLoadError = (file) => {
    if (AUDIO.keys.includes(file?.key)) {
      console.warn(`No se pudo cargar el sonido ${file.key}`);
    }
  };

  scene.load.on('loaderror', onLoadError);
  scene.events.once('shutdown', () => scene.load.off('loaderror', onLoadError));

  for (const [key, urls] of Object.entries(manifest)) {
    if (urls.length > 0) {
      scene.load.audio(key, urls);
    }
  }

  return Object.keys(manifest).filter((key) => manifest[key].length > 0);
}

export function unlockAudioOnFirstInput(scene, onUnlock) {
  const events = [
    [scene.input, 'pointerdown'],
    [scene.input, 'mousedown'],
    [scene.input, 'mouseup'],
    [scene.input.keyboard, 'keydown']
  ];
  let unlocked = false;

  const removeListeners = () => {
    for (const [emitter, event] of events) {
      emitter.off(event, unlock);
    }
  };

  function unlock() {
    if (unlocked) {
      return;
    }
    unlocked = true;
    removeListeners();
    scene.sound.unlock?.();
    scene.sound.resume?.();
    onUnlock?.();
  }

  for (const [emitter, event] of events) {
    emitter.on(event, unlock);
  }

  return () => {
    removeListeners();
  };
}

export class AmbientAudio {
  constructor(scene) {
    this.scene = scene;
    this.isMuted = scene.registry.get(AMBIENT.registryKey) === true;
    this.context = null;
    this.master = null;
    this.musicTimer = null;
    this.step = 0;
  }

  start() {
    if (this.context) {
      return;
    }

    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;

    if (!AudioContextClass) {
      console.warn('Web Audio no disponible');
      return;
    }

    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = this.isMuted ? 0 : AMBIENT.masterVolume;
    this.master.connect(this.context.destination);
    this.musicTimer = this.scene.time.addEvent({
      delay: AMBIENT.stepMs,
      loop: true,
      callback: () => this.playStep()
    });
    this.context.resume?.();
  }

  playStep() {
    if (this.isMuted || !this.context || this.context.state === 'closed') {
      return;
    }

    const frequency = AMBIENT.sequence[this.step % AMBIENT.sequence.length];
    this.playNote(frequency, AMBIENT.musicVolume, AMBIENT.wave);

    if (this.step % AMBIENT.bassEverySteps === 0) {
      this.playNote(AMBIENT.bassFrequency, AMBIENT.musicVolume, AMBIENT.bassWave);
    }

    this.step += 1;
  }

  playNote(frequency, volume, wave) {
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();

    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + AMBIENT.attackSeconds);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + AMBIENT.noteDurationSeconds);

    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + AMBIENT.noteDurationSeconds + AMBIENT.releaseSeconds);
  }

  thunder() {
    if (this.isMuted || !this.context || this.context.state === 'closed') {
      return;
    }

    const sampleRate = this.context.sampleRate;
    const length = Math.floor(sampleRate * AMBIENT.thunderDurationSeconds);
    const buffer = this.context.createBuffer(1, length, sampleRate);
    const samples = buffer.getChannelData(0);

    for (let index = 0; index < length; index += 1) {
      samples[index] = (Math.random() * 2 - 1) * (1 - index / length);
    }

    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const now = this.context.currentTime;

    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = AMBIENT.thunderFilterHz;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(AMBIENT.thunderVolume, now + AMBIENT.attackSeconds);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + AMBIENT.thunderDurationSeconds);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
    source.stop(now + AMBIENT.thunderDurationSeconds);
  }

  setMuted(isMuted) {
    this.isMuted = isMuted;

    if (this.master) {
      this.master.gain.value = isMuted ? 0 : AMBIENT.masterVolume;
    }

    this.scene.registry.set(AMBIENT.registryKey, isMuted);
  }

  destroy() {
    this.musicTimer?.remove();
    this.musicTimer = null;
    this.context?.close?.();
    this.context = null;
    this.master = null;
  }
}

export class UiAudio {
  constructor(scene) {
    this.scene = scene;
    this.context = null;
    this.hasWarned = false;
  }

  get isMuted() {
    return this.scene.registry.get(AMBIENT.registryKey) === true;
  }

  ensureContext() {
    if (this.context) {
      return this.context;
    }

    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;

    if (!AudioContextClass) {
      if (!this.hasWarned) {
        console.warn('Web Audio no disponible');
        this.hasWarned = true;
      }
      return null;
    }

    this.context = new AudioContextClass();
    return this.context;
  }

  playTone(config) {
    if (this.isMuted) {
      return false;
    }

    const context = this.ensureContext();

    if (!context || context.state === 'closed') {
      return false;
    }

    if (context.state === 'suspended') {
      context.resume?.();
    }

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = config.wave;
    oscillator.frequency.setValueAtTime(config.startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(config.endFrequency, now + config.durationSeconds);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(config.volume, now + UI_AUDIO.attackSeconds);
    gain.gain.exponentialRampToValueAtTime(UI_AUDIO.minGain, now + config.durationSeconds);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + config.durationSeconds + UI_AUDIO.releaseSeconds);
    return true;
  }

  playUiClick() {
    this.playTone(UI_AUDIO.click);
  }

  playUiConfirm() {
    if (!this.playTone(UI_AUDIO.confirm)) {
      return 0;
    }

    return UI_AUDIO.confirmDelayMs;
  }

  destroy() {
    if (this.context && this.context.state !== 'closed') {
      this.context.close?.();
    }
    this.context = null;
  }
}

export class CombatFx {
  constructor(scene) {
    this.scene = scene;
    this.isMuted = false;
    this.soundIndexes = Object.fromEntries(AUDIO.keys.map((key) => [key, 0]));
    this.sounds = new Map();
    this.emitters = [];
    this.ambient = new AmbientAudio(scene);

    this.createParticleTextures();

    for (const { key } of PARTICLE_COLORS) {
      this.emitters.push(this.createEmitter(key));
    }

    for (const key of AUDIO.keys) {
      if (!scene.cache.audio.exists(key)) {
        continue;
      }

      const instances = Array.from({ length: AUDIO.instances }, () => (
        scene.sound.add(key, { volume: AUDIO.volume[key] })
      ));
      this.sounds.set(key, instances);
    }
  }

  createParticleTextures() {
    for (const { key, color } of PARTICLE_COLORS) {
      if (this.scene.textures.exists(key)) {
        this.scene.textures.remove(key);
      }

      const texture = this.scene.textures.createCanvas(key, FX.textureSize, FX.textureSize);

      if (!texture) {
        throw new Error(`Could not create texture: ${key}`);
      }

      const context = texture.getContext();
      const center = FX.textureSize / 2;
      context.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
      context.beginPath();
      context.arc(center, center, center, 0, Math.PI * 2);
      context.fill();
      texture.refresh();
    }
  }

  createEmitter(textureKey) {
    return this.scene.add.particles(0, 0, textureKey, {
      emitting: false,
      lifespan: FX.lifespanMs,
      speed: { min: FX.speedMin, max: FX.speedMax },
      angle: { min: 0, max: 360 },
      scale: { start: FX.scaleStart, end: FX.scaleEnd },
      alpha: { start: 1, end: 0 },
      gravityY: FX.gravityY,
      maxParticles: FX.maxParticles
    }).setDepth(DEPTHS.projectile + FX.depthOffset);
  }

  burst(x, y, count) {
    for (const emitter of this.emitters) {
      emitter.explode(count, x, y);
    }
  }

  playSound(key) {
    if (this.isMuted) {
      return;
    }

    const instances = this.sounds.get(key);

    if (!instances?.length) {
      return;
    }

    const sound = instances[this.soundIndexes[key] % instances.length];
    this.soundIndexes[key] += 1;
    sound.play();
  }

  startAmbient() {
    this.ambient.start();
  }

  setMuted(isMuted) {
    this.isMuted = isMuted;
    this.ambient.setMuted(isMuted);

    if (!isMuted) {
      return;
    }

    for (const instances of this.sounds.values()) {
      for (const sound of instances) {
        sound.stop();
      }
    }
  }

  shot(x, y) {
    this.burst(x, y, FX.shotCount);
    this.playSound('shot');
  }

  explode(impact) {
    this.scene.cameras.main.shake(FX.shakeDurationMs, FX.shakeIntensity);
    this.burst(impact.x, impact.y, FX.explosionCount);
    this.playSound('explosion');

    if (impact.weaponKey === FX.lightningWeaponKey) {
      this.lightning();
    }
  }

  lightning() {
    this.playSound('lightning');
  }

  destroy() {
    this.ambient.destroy();

    for (const instances of this.sounds.values()) {
      for (const sound of instances) {
        sound.stop();
        sound.destroy();
      }
    }
    this.sounds.clear();

    for (const emitter of this.emitters) {
      emitter.destroy();
    }
    this.emitters = [];

    for (const { key } of PARTICLE_COLORS) {
      if (this.scene.textures.exists(key)) {
        this.scene.textures.remove(key);
      }
    }
  }
}
