import Phaser from 'phaser';
import { gameState } from './GameState';

export type AudioBus = 'master' | 'music' | 'sfx' | 'ui' | 'ambience';

export type BgmKey = 'bgm_adventure' | 'bgm_lab' | 'bgm_boss';

export interface BgmOptions {
  loop?: boolean;
  /** Multiplier on top of the music bus and `baseBgmVolume`. */
  volume?: number;
  fadeMs?: number;
}

export interface AmbienceOptions {
  /** Multiplier on top of the ambience bus. */
  volume?: number;
  fadeMs?: number;
}

export interface SfxOptions {
  volume?: number;
  rate?: number;
  detune?: number;
  pan?: number;
  bus?: AudioBus;
  /** Ignore repeats of the same key within this window. */
  cooldownMs?: number;
  /** Stop the oldest voice when this many are already playing. */
  maxVoices?: number;
  /** Slight random pitch/volume/pan variation. Defaults to true. */
  variation?: boolean;
  loop?: boolean;
}

type AdjustableSound = Phaser.Sound.BaseSound & {
  volume: number;
  setVolume(value?: number): Phaser.Sound.BaseSound;
};

const MUTE_STORAGE_KEY = 'unit5i.muted';

class AudioManagerService {
  private scene: Phaser.Scene | null = null;
  private soundManager: Phaser.Sound.BaseSoundManager | null = null;

  private currentBgm: Phaser.Sound.BaseSound | null = null;
  private currentBgmKey: string | null = null;
  private ambiences = new Map<
    string,
    { sound: Phaser.Sound.BaseSound; volume: number }
  >();
  private baseBgmVolume = 0.24;
  private ducked = false;
  private duckFactor = 0.38;

  private busVolumes: Record<AudioBus, number> = {
    master: 1,
    music: 1,
    sfx: 1,
    ui: 1,
    ambience: 1,
  };

  private lastSfxAt = new Map<string, number>();
  private activeVoices = new Map<string, Phaser.Sound.BaseSound[]>();
  private muteLoaded = false;

  public bind(scene: Phaser.Scene): void {
    this.scene = scene;
    this.soundManager = scene.sound;
    this.loadMutePreference();
    this.soundManager.mute = gameState.isMuted;
  }

  // ---------------------------------------------------------------------------
  // BGM
  // ---------------------------------------------------------------------------

  public playBgm(
    key: BgmKey,
    options: BgmOptions | number = {},
  ): void {
    if (!this.soundManager) return;

    const opts: BgmOptions =
      typeof options === 'number' ? { volume: options } : options;
    const fadeMs = Math.max(0, opts.fadeMs ?? 0);
    const target = this.bgmTargetVolume(opts.volume ?? 1);

    if (this.currentBgmKey === key && this.currentBgm?.isPlaying) {
      if (fadeMs > 0) this.fadeVolume(this.currentBgm, target, fadeMs);
      else this.adjustable(this.currentBgm).setVolume(target);
      return;
    }

    if (!this.soundManager.game.cache.audio.exists(key)) return;

    const previous = this.currentBgm;
    if (previous) {
      if (fadeMs > 0) {
        this.fadeOutAndDestroy(previous, fadeMs);
      } else {
        previous.stop();
        previous.destroy();
      }
      this.currentBgm = null;
      this.currentBgmKey = null;
    }

    const sound = this.soundManager.add(key, {
      loop: opts.loop ?? true,
      volume: fadeMs > 0 ? 0 : target,
    });
    if (!sound) return;

    this.currentBgm = sound;
    this.currentBgmKey = key;
    sound.play();

    if (fadeMs > 0) this.fadeVolume(sound, target, fadeMs);
  }

  public crossfadeBgm(key: BgmKey, fadeMs = 700): void {
    this.playBgm(key, { fadeMs, loop: true });
  }

  public stopBgm(fadeMs = 0): void {
    const sound = this.currentBgm;
    this.currentBgm = null;
    this.currentBgmKey = null;
    if (!sound) return;

    if (fadeMs > 0) {
      this.fadeOutAndDestroy(sound, fadeMs);
    } else {
      sound.stop();
      sound.destroy();
    }
  }

  public duckBgm(ducked: boolean, fadeMs = 250): void {
    this.ducked = ducked;
    if (!this.currentBgm) return;
    this.fadeVolume(this.currentBgm, this.bgmTargetVolume(1), fadeMs);
  }

  // ---------------------------------------------------------------------------
  // Ambience (looping weather / room beds)
  // ---------------------------------------------------------------------------

  public playAmbience(
    key: string,
    options: AmbienceOptions | number = {},
  ): void {
    if (!this.soundManager) return;

    const opts: AmbienceOptions =
      typeof options === 'number' ? { volume: options } : options;
    const fadeMs = Math.max(0, opts.fadeMs ?? 0);
    const volume = Phaser.Math.Clamp(opts.volume ?? 1, 0, 1);
    const target = this.ambienceTargetVolume(volume);

    const existing = this.ambiences.get(key);
    if (existing?.sound.isPlaying) {
      existing.volume = volume;
      if (fadeMs > 0) this.fadeVolume(existing.sound, target, fadeMs);
      else this.adjustable(existing.sound).setVolume(target);
      return;
    }

    if (!this.soundManager.game.cache.audio.exists(key)) return;

    const sound = this.soundManager.add(key, {
      loop: true,
      volume: fadeMs > 0 ? 0 : target,
    });
    if (!sound) return;

    this.ambiences.set(key, { sound, volume });
    sound.play();
    if (fadeMs > 0) this.fadeVolume(sound, target, fadeMs);
  }

  /** Stops one ambience bed, or all of them when `key` is omitted. */
  public stopAmbience(fadeMs = 300, key?: string): void {
    const entries = key
      ? [...this.ambiences.entries()].filter(([entryKey]) => entryKey === key)
      : [...this.ambiences.entries()];

    for (const [entryKey, entry] of entries) {
      this.ambiences.delete(entryKey);
      if (fadeMs > 0) {
        this.fadeOutAndDestroy(entry.sound, fadeMs);
      } else {
        entry.sound.stop();
        entry.sound.destroy();
      }
    }
  }

  public setBusVolume(bus: AudioBus, volume: number): void {
    this.busVolumes[bus] = Phaser.Math.Clamp(volume, 0, 1);
    if (bus === 'master' || bus === 'music') {
      if (this.currentBgm) {
        this.adjustable(this.currentBgm).setVolume(this.bgmTargetVolume(1));
      }
    }
    if (bus === 'master' || bus === 'ambience') {
      for (const entry of this.ambiences.values()) {
        this.adjustable(entry.sound).setVolume(
          this.ambienceTargetVolume(entry.volume),
        );
      }
    }
  }

  public getBusVolume(bus: AudioBus): number {
    return this.busVolumes[bus];
  }

  // ---------------------------------------------------------------------------
  // SFX
  // ---------------------------------------------------------------------------

  /**
   * Backwards compatible with `playSfx(key, volume, rate)`.
   * Prefer the options object for cooldowns, voice limits and buses.
   */
  public playSfx(
    key: string,
    volumeOrOptions: number | SfxOptions = 0.65,
    rate = 1.0,
  ): void {
    if (!this.soundManager || gameState.isMuted) return;
    if (!this.soundManager.game.cache.audio.exists(key)) return;

    const opts: SfxOptions =
      typeof volumeOrOptions === 'number'
        ? { volume: volumeOrOptions, rate }
        : volumeOrOptions;

    const now = this.now();
    const cooldownMs = Math.max(0, opts.cooldownMs ?? 0);
    if (cooldownMs > 0) {
      const last = this.lastSfxAt.get(key);
      if (last !== undefined && now - last < cooldownMs) return;
    }

    const bus = opts.bus ?? 'sfx';
    const variation = opts.variation ?? true;
    const rateVariation = variation ? Phaser.Math.FloatBetween(0.98, 1.02) : 1;
    const volumeVariation = variation ? Phaser.Math.FloatBetween(0.95, 1.05) : 1;
    const panVariation = variation ? Phaser.Math.FloatBetween(-0.05, 0.05) : 0;

    const baseVolume = opts.volume ?? 0.65;
    const finalVolume = Phaser.Math.Clamp(
      baseVolume * volumeVariation * this.busVolumes[bus] * this.busVolumes.master,
      0,
      1,
    );
    if (finalVolume <= 0) return;

    const maxVoices = Math.max(0, opts.maxVoices ?? 0);
    let voices = this.activeVoices.get(key) ?? [];
    voices = voices.filter((voice) => voice.isPlaying);

    if (maxVoices > 0 && voices.length >= maxVoices) {
      const oldest = voices.shift();
      oldest?.stop();
      oldest?.destroy();
    }

    const config: Phaser.Types.Sound.SoundConfig = {
      volume: finalVolume,
      rate: Math.max(0.1, (opts.rate ?? 1) * rateVariation),
      detune: opts.detune ?? 0,
      pan: Phaser.Math.Clamp((opts.pan ?? 0) + panVariation, -1, 1),
      loop: opts.loop ?? false,
    };

    const sound = this.soundManager.add(key, config);
    if (!sound) return;

    sound.once(Phaser.Sound.Events.COMPLETE, () => sound.destroy());
    sound.play();

    voices.push(sound);
    this.activeVoices.set(key, voices);
    this.lastSfxAt.set(key, now);
  }

  // ---------------------------------------------------------------------------
  // Mute
  // ---------------------------------------------------------------------------

  public toggleMute(): boolean {
    gameState.isMuted = !gameState.isMuted;
    if (this.soundManager) {
      this.soundManager.mute = gameState.isMuted;
    }
    this.saveMutePreference();
    return gameState.isMuted;
  }

  public setMuted(muted: boolean): void {
    gameState.isMuted = muted;
    if (this.soundManager) {
      this.soundManager.mute = muted;
    }
    this.saveMutePreference();
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  private ambienceTargetVolume(multiplier = 1): number {
    return Phaser.Math.Clamp(
      multiplier * this.busVolumes.ambience * this.busVolumes.master,
      0,
      1,
    );
  }

  private bgmTargetVolume(multiplier: number): number {
    const duck = this.ducked ? this.duckFactor : 1;
    return Phaser.Math.Clamp(
      this.baseBgmVolume *
        multiplier *
        duck *
        this.busVolumes.music *
        this.busVolumes.master,
      0,
      1,
    );
  }

  private fadeVolume(
    sound: Phaser.Sound.BaseSound,
    target: number,
    durationMs: number,
  ): void {
    const adjustable = this.adjustable(sound);
    if (durationMs <= 0 || !this.scene) {
      adjustable.setVolume(target);
      return;
    }

    const proxy = { value: adjustable.volume ?? target };
    this.scene.tweens.add({
      targets: proxy,
      value: target,
      duration: durationMs,
      ease: 'Sine.easeInOut',
      onUpdate: () => adjustable.setVolume(proxy.value),
      onComplete: () => adjustable.setVolume(target),
    });
  }

  private fadeOutAndDestroy(
    sound: Phaser.Sound.BaseSound,
    durationMs: number,
  ): void {
    if (durationMs <= 0 || !this.scene) {
      sound.stop();
      sound.destroy();
      return;
    }

    const adjustable = this.adjustable(sound);
    const proxy = { value: adjustable.volume ?? 0 };
    this.scene.tweens.add({
      targets: proxy,
      value: 0,
      duration: durationMs,
      ease: 'Sine.easeOut',
      onUpdate: () => adjustable.setVolume(proxy.value),
      onComplete: () => {
        sound.stop();
        sound.destroy();
      },
    });
  }

  private adjustable(sound: Phaser.Sound.BaseSound): AdjustableSound {
    return sound as AdjustableSound;
  }

  private now(): number {
    return globalThis.performance?.now() ?? Date.now();
  }

  private loadMutePreference(): void {
    if (this.muteLoaded) return;
    this.muteLoaded = true;
    try {
      const stored = globalThis.localStorage?.getItem(MUTE_STORAGE_KEY);
      if (stored === '1') gameState.isMuted = true;
      else if (stored === '0') gameState.isMuted = false;
    } catch {
      // Storage can be unavailable in private mode; keep the in-memory value.
    }
  }

  private saveMutePreference(): void {
    try {
      globalThis.localStorage?.setItem(
        MUTE_STORAGE_KEY,
        gameState.isMuted ? '1' : '0',
      );
    } catch {
      // Ignore storage failures.
    }
  }
}

export const audioManager = new AudioManagerService();
