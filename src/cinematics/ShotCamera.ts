import Phaser from 'phaser';

/** Camera pose expressed in the cinematic set's local pixel space. */
export interface ShotPose {
  x: number;
  y: number;
  zoom: number;
  rotation?: number;
}

/**
 * A keyframe inside a shot. `at` is normalized 0..1. Omitted fields inherit
 * from the previous keyframe so shots can be written compactly.
 */
export interface ShotKeyframe extends Partial<ShotPose> {
  at: number;
}

export type ShotEase =
  | 'linear'
  | 'inOutCubic'
  | 'outCubic'
  | 'inOutSine'
  | 'outQuint';

export interface CinematicShot {
  id: string;
  /** Absolute start time on the director timeline, in ms. */
  start: number;
  duration: number;
  ease?: ShotEase;
  keys: ShotKeyframe[];
  /** Optional lower-third subtitle shown while the shot runs. */
  subtitle?: string;
  /** Optional small chapter label for the letterbox top bar. */
  chapter?: string;
}

const EASES: Record<ShotEase, (t: number) => number> = {
  linear: (t) => t,
  inOutCubic: (t) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
};

export function resolveKeyframes(
  keys: ShotKeyframe[],
  defaults: Required<ShotPose>,
): Array<Required<ShotPose> & { at: number }> {
  const sorted = [...keys].sort((a, b) => a.at - b.at);
  let previous: Required<ShotPose> = { ...defaults };
  return sorted.map((key) => {
    previous = {
      x: key.x ?? previous.x,
      y: key.y ?? previous.y,
      zoom: key.zoom ?? previous.zoom,
      rotation: key.rotation ?? previous.rotation,
    };
    return {
      x: previous.x,
      y: previous.y,
      zoom: previous.zoom,
      rotation: previous.rotation,
      at: Phaser.Math.Clamp(key.at, 0, 1),
    };
  });
}

function poseOf(key: Required<ShotPose> & { at: number }): Required<ShotPose> {
  return {
    x: key.x,
    y: key.y,
    zoom: key.zoom,
    rotation: key.rotation,
  };
}

export function sampleShotPose(
  shot: CinematicShot,
  keys: Array<Required<ShotPose> & { at: number }>,
  elapsedInShot: number,
): Required<ShotPose> {
  const t = Phaser.Math.Clamp(elapsedInShot / Math.max(1, shot.duration), 0, 1);
  if (keys.length === 0) return { x: 0, y: 0, zoom: 1, rotation: 0 };
  if (keys.length === 1 || t <= keys[0].at) {
    return poseOf(keys[0]);
  }

  let from = keys[0];
  let to = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i].at && t <= keys[i + 1].at) {
      from = keys[i];
      to = keys[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, to.at - from.at);
  const localT = Phaser.Math.Clamp((t - from.at) / span, 0, 1);
  const eased = EASES[shot.ease ?? 'inOutCubic'](localT);
  return {
    x: Phaser.Math.Linear(from.x, to.x, eased),
    y: Phaser.Math.Linear(from.y, to.y, eased),
    zoom: Phaser.Math.Linear(from.zoom, to.zoom, eased),
    rotation: Phaser.Math.Linear(from.rotation, to.rotation, eased),
  };
}

/**
 * Drives the scene camera from cinematic *local* pixel poses. Sets are drawn at
 * `pixelScale` (4x), so a pose zoom of 1 means one art pixel = 4 screen pixels.
 */
export class ShotCamera {
  private camera: Phaser.Cameras.Scene2D.Camera;
  private pixelScale: number;
  private originX = 0;
  private originY = 0;
  private keyCache = new WeakMap<
    CinematicShot,
    Array<Required<ShotPose> & { at: number }>
  >();

  constructor(scene: Phaser.Scene, pixelScale = 4) {
    this.camera = scene.cameras.main;
    this.pixelScale = pixelScale;
    this.camera.setRoundPixels(true);
  }

  public setOrigin(x: number, y: number): void {
    this.originX = x;
    this.originY = y;
  }

  public getOrigin(): { x: number; y: number } {
    return { x: this.originX, y: this.originY };
  }

  public applyPose(pose: Required<ShotPose>): void {
    this.camera.centerOn(
      this.originX + pose.x * this.pixelScale,
      this.originY + pose.y * this.pixelScale,
    );
    this.camera.setZoom(pose.zoom);
    this.camera.setRotation(pose.rotation);
  }

  public applyShot(shot: CinematicShot, elapsedInShot: number): void {
    let keys = this.keyCache.get(shot);
    if (!keys) {
      keys = resolveKeyframes(shot.keys, {
        x: 0,
        y: 0,
        zoom: 1,
        rotation: 0,
      });
      this.keyCache.set(shot, keys);
    }
    this.applyPose(sampleShotPose(shot, keys, elapsedInShot));
  }

  public shake(durationMs: number, intensity: number): void {
    this.camera.shake(durationMs, intensity, true);
  }

  public flash(
    durationMs: number,
    r: number,
    g: number,
    b: number,
    force = true,
  ): void {
    this.camera.flash(durationMs, r, g, b, force);
  }
}
