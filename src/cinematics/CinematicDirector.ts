import Phaser from 'phaser';
import { type CinematicShot, ShotCamera } from './ShotCamera';

export interface CinematicCue {
  /** Absolute time in ms from the start of the timeline. */
  at: number;
  run: () => void;
  fired?: boolean;
}

export interface DirectorOptions {
  originOf: (shot: CinematicShot, index: number) => { x: number; y: number };
  onShotEnter?: (shot: CinematicShot, index: number) => void;
  onTick?: (
    elapsedMs: number,
    shot: CinematicShot | null,
    shotElapsedMs: number,
  ) => void;
  onComplete?: () => void;
}

/**
 * A tiny deterministic timeline: shots own camera interpolation, cues own
 * audio/story beats. Everything is driven by `elapsed`, so a skip can never
 * leave a dangling camera tween behind.
 */
export class CinematicDirector {
  public elapsed = 0;
  public readonly total: number;

  private scene: Phaser.Scene;
  private shots: CinematicShot[];
  private cues: CinematicCue[];
  private camera: ShotCamera;
  private options: DirectorOptions;

  private playing = false;
  private completed = false;
  private shotIndex = -1;
  private updateListener: (_time: number, delta: number) => void;

  constructor(
    scene: Phaser.Scene,
    shots: CinematicShot[],
    cues: CinematicCue[],
    camera: ShotCamera,
    options: DirectorOptions,
  ) {
    this.scene = scene;
    this.shots = [...shots].sort((a, b) => a.start - b.start);
    this.cues = cues;
    this.camera = camera;
    this.options = options;
    this.total =
      this.shots.length > 0
        ? Math.max(
            ...this.shots.map((shot) => shot.start + shot.duration),
          )
        : 0;

    this.updateListener = (_time: number, delta: number) => this.tick(delta);
  }

  public start(): void {
    if (this.playing) return;
    this.playing = true;
    this.scene.events.on(Phaser.Scenes.Events.UPDATE, this.updateListener);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.stop());
  }

  public stop(): void {
    this.playing = false;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.updateListener);
  }

  public get isPlaying(): boolean {
    return this.playing;
  }

  public get currentShot(): CinematicShot | null {
    return this.shots[this.shotIndex] ?? null;
  }

  public get shotNumber(): number {
    return this.shotIndex + 1;
  }

  /** Jump the camera to the requested shot without firing its cues. */
  public scrubTo(index: number): void {
    const shot = this.shots[Phaser.Math.Clamp(index, 0, this.shots.length - 1)];
    if (!shot) return;
    this.elapsed = shot.start;
    this.shotIndex = this.shots.indexOf(shot);
    const origin = this.options.originOf(shot, this.shotIndex);
    this.camera.setOrigin(origin.x, origin.y);
    this.camera.applyShot(shot, 0);
  }

  public skip(): void {
    if (this.completed) return;
    this.completed = true;
    this.stop();
  }

  private tick(delta: number): void {
    if (!this.playing) return;
    this.elapsed += delta;

    for (const cue of this.cues) {
      if (!cue.fired && this.elapsed >= cue.at) {
        cue.fired = true;
        cue.run();
      }
    }

    let shot: CinematicShot | null = null;
    let shotElapsed = 0;
    for (let i = 0; i < this.shots.length; i++) {
      const candidate = this.shots[i];
      if (
        this.elapsed >= candidate.start &&
        this.elapsed < candidate.start + candidate.duration
      ) {
        shot = candidate;
        shotElapsed = this.elapsed - candidate.start;
        if (this.shotIndex !== i) {
          this.shotIndex = i;
          const origin = this.options.originOf(candidate, i);
          this.camera.setOrigin(origin.x, origin.y);
          this.options.onShotEnter?.(candidate, i);
        }
        break;
      }
    }

    // Explicit null-check keeps TS happy across strict settings.
    if (shot !== null) {
      this.camera.applyShot(shot, shotElapsed);
    }

    this.options.onTick?.(this.elapsed, shot, shotElapsed);

    if (this.elapsed >= this.total) {
      this.completed = true;
      this.stop();
      this.options.onComplete?.();
    }
  }
}
