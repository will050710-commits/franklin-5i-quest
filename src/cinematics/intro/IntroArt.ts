import Phaser from 'phaser';

export const PIXEL_SCALE = 4;

/** Palette pulled from src/data/palette.json — keep plates on-palette. */
export const C = {
  ink: 0x0d0614,
  night: 0x12091c,
  coal: 0x140c18,
  plum: 0x160e1f,
  purple: 0x1f1130,
  violet: 0x241038,
  brown: 0x24171d,
  wine: 0x381d52,
  royal: 0x5a3080,
  teal: 0x2b5c6e,
  deepTeal: 0x1c3d4a,
  leather: 0x5d3722,
  wood: 0x7c4e32,
  tan: 0x9e6946,
  crimson: 0xb82c38,
  ember: 0xd94e3b,
  rose: 0xe3525b,
  gold: 0xf5c84c,
  butter: 0xfff09c,
  parchment: 0xf3e3c2,
  white: 0xfffdf5,
  cyan: 0x5ee6ff,
  brass: 0x8c5818,
  skin: 0xf5cba7,
  black: 0x000000,
} as const;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function ensureIntroTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('intro_rain')) {
    const tex = scene.textures.createCanvas('intro_rain', 3, 14);
    if (tex) {
      const ctx = tex.getContext();
      ctx.clearRect(0, 0, 3, 14);
      ctx.fillStyle = 'rgba(205,236,248,0.9)';
      for (let y = 0; y < 14; y++) {
        const x = y < 5 ? 2 : y < 10 ? 1 : 0;
        ctx.fillRect(x, y, 1, 1);
      }
      tex.refresh();
    }
  }

  if (!scene.textures.exists('intro_wind')) {
    const tex = scene.textures.createCanvas('intro_wind', 32, 2);
    if (tex) {
      const ctx = tex.getContext();
      const grad = ctx.createLinearGradient(0, 0, 32, 0);
      grad.addColorStop(0, 'rgba(210,240,255,0)');
      grad.addColorStop(0.55, 'rgba(210,240,255,0.8)');
      grad.addColorStop(1, 'rgba(210,240,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 32, 1);
      tex.refresh();
    }
  }

  if (!scene.textures.exists('intro_glow')) {
    const tex = scene.textures.createCanvas('intro_glow', 128, 128);
    if (tex) {
      const ctx = tex.getContext();
      const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.3, 'rgba(255,255,255,0.5)');
      grad.addColorStop(0.62, 'rgba(255,255,255,0.16)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      tex.refresh();
    }
  }
}

export class IntroSet {
  public readonly scene: Phaser.Scene;
  public readonly id: string;
  public readonly index: number;
  public readonly originX: number;
  public readonly originY: number;
  public readonly width: number;
  public readonly height: number;
  public readonly root: Phaser.GameObjects.Container;

  private enterFns: Array<() => void> = [];
  private exitFns: Array<() => void> = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private entered = false;

  constructor(
    scene: Phaser.Scene,
    id: string,
    index: number,
    originX: number,
    originY: number,
    width = 480,
    height = 270,
  ) {
    this.scene = scene;
    this.id = id;
    this.index = index;
    this.originX = originX;
    this.originY = originY;
    this.width = width;
    this.height = height;
    this.root = scene.add
      .container(originX, originY)
      .setScale(PIXEL_SCALE);
  }

  public graphics(): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics();
    this.root.add(g);
    return g;
  }

  public add<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.root.add(obj);
    return obj;
  }

  public onEnter(fn: () => void): void {
    this.enterFns.push(fn);
  }

  public onExit(fn: () => void): void {
    this.exitFns.push(fn);
  }

  public later(ms: number, fn: () => void): void {
    this.timers.push(this.scene.time.delayedCall(ms, fn));
  }

  public enter(): void {
    if (this.entered) return;
    this.entered = true;
    for (const fn of this.enterFns) fn();
  }

  public exit(): void {
    for (const timer of this.timers) timer.remove(false);
    this.timers = [];
    for (const fn of this.exitFns) fn();
    this.exitFns = [];
    this.entered = false;
  }
}

// ---------------------------------------------------------------------------
// Painting helpers
// ---------------------------------------------------------------------------

export function drawSky(
  set: IntroSet,
  top: number = C.night,
  mid: number = C.violet,
  bottom: number = C.deepTeal,
): Phaser.GameObjects.Graphics {
  const g = set.graphics();
  const h = set.height;
  const w = set.width;
  g.fillGradientStyle(top, top, mid, mid, 1);
  g.fillRect(0, 0, w, Math.round(h * 0.56));
  g.fillGradientStyle(mid, mid, C.wine, C.wine, 1);
  g.fillRect(0, Math.round(h * 0.56), w, Math.round(h * 0.24));
  g.fillGradientStyle(C.wine, C.wine, bottom, bottom, 1);
  g.fillRect(0, Math.round(h * 0.8), w, Math.round(h * 0.2));
  return g;
}

export function drawStars(
  set: IntroSet,
  count: number,
  maxY: number,
  seed: number,
): Phaser.GameObjects.Graphics {
  const g = set.graphics();
  const rng = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rng() * set.width);
    const y = Math.floor(rng() * maxY);
    const bright = rng();
    g.fillStyle(
      bright > 0.82 ? C.butter : bright > 0.5 ? C.parchment : C.royal,
      bright > 0.7 ? 0.9 : 0.5,
    );
    g.fillRect(x, y, 1, 1);
  }
  return g;
}

export function drawClouds(
  set: IntroSet,
  y0: number,
  y1: number,
  count: number,
  seed: number,
  body: number = C.purple,
  rim: number = C.royal,
): Phaser.GameObjects.Graphics {
  const g = set.graphics();
  const rng = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const cx = Math.floor(rng() * set.width);
    const cy = Math.floor(y0 + rng() * (y1 - y0));
    const w = 26 + Math.floor(rng() * 54);
    const h = 4 + Math.floor(rng() * 4);
    g.fillStyle(body, 0.82);
    g.fillRect(cx - Math.floor(w / 2), cy, w, h);
    g.fillRect(cx - Math.floor(w * 0.35), cy - 3, Math.floor(w * 0.7), 4);
    g.fillRect(cx - Math.floor(w * 0.18), cy - 5, Math.floor(w * 0.4), 3);
    if (rng() > 0.45) {
      g.fillStyle(rim, 0.5);
      g.fillRect(cx - Math.floor(w * 0.35), cy - 3, Math.floor(w * 0.7), 1);
    }
  }
  return g;
}

export interface SkylineOptions {
  minH?: number;
  maxH?: number;
  minW?: number;
  maxW?: number;
  windows?: boolean;
  windowChance?: number;
  antennas?: boolean;
}

export function drawSkyline(
  set: IntroSet,
  baseY: number,
  color: number,
  seed: number,
  options: SkylineOptions = {},
): Phaser.GameObjects.Graphics {
  const g = set.graphics();
  const rng = mulberry32(seed);
  const {
    minH = 14,
    maxH = 58,
    minW = 9,
    maxW = 24,
    windows = true,
    windowChance = 0.18,
    antennas = true,
  } = options;

  let x = -6;
  while (x < set.width + 10) {
    const w = minW + Math.floor(rng() * (maxW - minW + 1));
    const h = minH + Math.floor(rng() * (maxH - minH + 1));
    g.fillStyle(color, 1);
    g.fillRect(x, baseY - h, w, h);
    // Flat / stepped roof caps.
    if (rng() > 0.6) {
      g.fillRect(x + 2, baseY - h - 2, Math.max(2, w - 4), 2);
    }
    if (antennas && rng() > 0.82) {
      g.fillRect(x + Math.floor(w / 2), baseY - h - 6, 1, 6);
    }
    if (windows) {
      const cols = Math.floor((w - 3) / 4);
      const rows = Math.floor((h - 4) / 5);
      for (let cx = 0; cx < cols; cx++) {
        for (let cy = 0; cy < rows; cy++) {
          if (rng() < windowChance) {
            g.fillStyle(rng() > 0.32 ? C.gold : C.cyan, 0.55 + rng() * 0.35);
            g.fillRect(x + 2 + cx * 4, baseY - h + 3 + cy * 5, 1, 2);
          }
        }
      }
    }
    x += w + Math.floor(rng() * 3);
  }
  return g;
}

export function drawMoon(
  set: IntroSet,
  x: number,
  y: number,
  radius: number,
): void {
  const g = set.graphics();
  g.fillStyle(C.parchment, 0.14);
  g.fillCircle(x, y, radius + 7);
  g.fillStyle(C.parchment, 0.2);
  g.fillCircle(x, y, radius);
  g.fillStyle(C.white, 0.24);
  g.fillCircle(x - radius * 0.25, y - radius * 0.2, Math.max(1, radius * 0.45));
}

export function drawRoofPlane(
  set: IntroSet,
  y: number,
  color: number = C.ink,
  tileColor: number = C.brown,
): Phaser.GameObjects.Graphics {
  const g = set.graphics();
  g.fillStyle(color, 1);
  g.fillRect(0, y, set.width, set.height - y);
  g.fillStyle(tileColor, 0.6);
  for (let ty = y + 3; ty < set.height; ty += 4) {
    g.fillRect(0, ty, set.width, 1);
  }
  g.fillStyle(C.royal, 0.35);
  for (let tx = 0; tx < set.width; tx += 12) {
    g.fillRect(tx, y, 1, 4);
  }
  return g;
}

export function drawChimney(
  set: IntroSet,
  x: number,
  baseY: number,
  w: number,
  h: number,
  color: number = C.ink,
): void {
  const g = set.graphics();
  g.fillStyle(color, 1);
  g.fillRect(x, baseY - h, w, h);
  g.fillRect(x - 2, baseY - h - 3, w + 4, 3);
  g.fillStyle(C.brown, 0.5);
  g.fillRect(x + 1, baseY - h + 2, w - 2, h - 3);
  g.fillStyle(color, 1);
  g.fillRect(x + 3, baseY - h + 4, 2, h - 4);
}

export function drawWarmWindow(
  set: IntroSceneLike,
  x: number,
  y: number,
  w: number,
  h: number,
  tint: number = C.gold,
  addGlow = true,
): void {
  const g = set.graphics();
  g.fillStyle(C.brass, 1);
  g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle(tint, 0.92);
  g.fillRect(x, y, w, h);
  g.fillStyle(C.butter, 0.6);
  g.fillRect(x + 1, y + 1, w - 2, Math.max(1, Math.floor(h * 0.35)));
  g.fillStyle(C.brown, 1);
  g.fillRect(x + Math.floor(w / 2) - 1, y, 2, h);
  g.fillRect(x, y + Math.floor(h / 2) - 1, w, 2);
  if (addGlow) addGlowAt(set, x + w / 2, y + h / 2, w * 3.4, tint, 0.28);
}

interface IntroSceneLike {
  graphics(): Phaser.GameObjects.Graphics;
  add<T extends Phaser.GameObjects.GameObject>(obj: T): T;
  scene: Phaser.Scene;
}

export function addGlowAt(
  set: IntroSceneLike,
  x: number,
  y: number,
  size: number,
  tint: number,
  alpha = 0.3,
): Phaser.GameObjects.Image {
  const glow = set.scene.add
    .image(x, y, 'intro_glow')
    .setDisplaySize(size, size)
    .setTint(tint)
    .setAlpha(alpha)
    .setBlendMode(Phaser.BlendModes.ADD);
  set.add(glow);
  return glow;
}

export function drawKite(
  set: IntroSet,
  x: number,
  y: number,
  size = 1,
): Phaser.GameObjects.Container {
  const c = set.scene.add.container(x, y);
  const s = size;
  const g = set.scene.add.graphics();
  g.fillStyle(C.crimson, 1);
  g.fillTriangle(0, -11 * s, 9 * s, 0, 0, 11 * s);
  g.fillTriangle(0, -11 * s, -9 * s, 0, 0, 11 * s);
  g.lineStyle(Math.max(1, Math.round(s)), C.gold, 0.95);
  g.lineBetween(0, -11 * s, 0, 11 * s);
  g.lineBetween(-9 * s, 0, 9 * s, 0);
  g.fillStyle(C.butter, 0.9);
  g.fillRect(-2 * s, -3 * s, 4 * s, 2 * s);
  c.add(g);

  const tail = set.scene.add.graphics();
  tail.lineStyle(Math.max(1, Math.round(s)), C.gold, 0.8);
  let tx = 0;
  let ty = 11 * s;
  for (let i = 0; i < 7; i++) {
    const nx = tx + (i % 2 === 0 ? 6 : -6) * s;
    const ny = ty + 5 * s;
    tail.lineBetween(tx, ty, nx, ny);
    tx = nx;
    ty = ny;
  }
  tail.fillStyle(C.rose, 0.85);
  tail.fillRect(tx - 2 * s, ty - 1 * s, 4 * s, 2 * s);
  c.add(tail);

  set.add(c);
  return c;
}

export function drawKey(
  set: IntroSet,
  x: number,
  y: number,
  size = 1,
  withGlow = true,
): { container: Phaser.GameObjects.Container; glow?: Phaser.GameObjects.Image } {
  const c = set.scene.add.container(x, y);
  const s = size;
  const g = set.scene.add.graphics();
  const metal = C.gold;
  const shade = C.brass;
  const light = C.butter;

  g.lineStyle(Math.max(2, Math.round(3 * s)), shade, 1);
  g.strokeCircle(0, -7 * s, 7 * s);
  g.lineStyle(Math.max(1, Math.round(2 * s)), metal, 1);
  g.strokeCircle(0, -7 * s, 6 * s);
  g.fillStyle(shade, 1);
  g.fillRect(-1.5 * s, -1 * s, 3 * s, 20 * s);
  g.fillStyle(metal, 1);
  g.fillRect(-1.5 * s, -1 * s, 2 * s, 20 * s);
  g.fillRect(0.5 * s, 12 * s, 5 * s, 3 * s);
  g.fillRect(0.5 * s, 17 * s, 7 * s, 3 * s);
  g.fillStyle(light, 0.85);
  g.fillRect(-1 * s, 1 * s, 1 * s, 12 * s);
  g.fillRect(-1 * s, 12 * s, 4 * s, 1 * s);
  c.add(g);

  let glow: Phaser.GameObjects.Image | undefined;
  if (withGlow) {
    glow = set.scene.add
      .image(0, 2 * s, 'intro_glow')
      .setDisplaySize(36 * s, 36 * s)
      .setTint(C.gold)
      .setAlpha(0.28)
      .setBlendMode(Phaser.BlendModes.ADD);
    c.addAt(glow, 0);
  }

  set.add(c);
  return { container: c, glow };
}

export interface RunnerRig {
  container: Phaser.GameObjects.Container;
  legFront: Phaser.GameObjects.Container;
  legBack: Phaser.GameObjects.Container;
  arm: Phaser.GameObjects.Container;
  coatTail: Phaser.GameObjects.Graphics;
}

export function drawRunner(
  set: IntroSet,
  x: number,
  y: number,
  scale = 1,
): RunnerRig {
  const c = set.scene.add.container(x, y);
  const s = scale;
  const silhouette = C.ink;

  const legBack = set.scene.add.container(-2 * s, -8 * s);
  const lb = set.scene.add.graphics();
  lb.fillStyle(silhouette, 1);
  lb.fillRect(-1.5 * s, 0, 3 * s, 8 * s);
  lb.fillRect(-2.5 * s, 6 * s, 4 * s, 2.5 * s);
  legBack.add(lb);

  const legFront = set.scene.add.container(2 * s, -8 * s);
  const lf = set.scene.add.graphics();
  lf.fillStyle(silhouette, 1);
  lf.fillRect(-1.5 * s, 0, 3 * s, 8 * s);
  lf.fillRect(-1.5 * s, 6 * s, 4 * s, 2.5 * s);
  legFront.add(lf);

  const body = set.scene.add.graphics();
  body.fillStyle(silhouette, 1);
  body.fillRect(-5 * s, -22 * s, 10 * s, 15 * s);
  // Tricorn hat + head profile.
  body.fillRect(-3.5 * s, -28 * s, 7 * s, 7 * s);
  body.fillRect(-7 * s, -30 * s, 14 * s, 2.5 * s);
  body.fillRect(-4 * s, -33 * s, 8 * s, 3 * s);
  body.fillRect(3 * s, -12 * s, 5 * s, 2 * s);

  const arm = set.scene.add.container(4 * s, -18 * s);
  const ag = set.scene.add.graphics();
  ag.fillStyle(silhouette, 1);
  ag.fillRect(0, 0, 2.5 * s, 10 * s);
  arm.add(ag);

  const coatTail = set.scene.add.graphics();
  coatTail.fillStyle(silhouette, 1);
  coatTail.fillTriangle(
    -5 * s,
    -20 * s,
    -12 * s,
    -10 * s,
    -4 * s,
    -8 * s,
  );

  c.add([coatTail, legBack, legFront, arm, body]);
  set.add(c);

  return { container: c, legFront, legBack, arm, coatTail };
}

export function animateRun(
  scene: Phaser.Scene,
  rig: RunnerRig,
  scale = 1,
): Phaser.Tweens.Tween[] {
  const s = scale;
  const tweens: Phaser.Tweens.Tween[] = [];
  tweens.push(
    scene.tweens.add({
      targets: rig.legFront,
      rotation: 0.62,
      duration: 165,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    }),
  );
  tweens.push(
    scene.tweens.add({
      targets: rig.legBack,
      rotation: -0.62,
      duration: 165,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    }),
  );
  tweens.push(
    scene.tweens.add({
      targets: rig.container,
      y: rig.container.y - 1.5 * s,
      duration: 165,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    }),
  );
  tweens.push(
    scene.tweens.add({
      targets: rig.coatTail,
      angle: { from: -6, to: 8 },
      duration: 240,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    }),
  );
  return tweens;
}

export function drawBolt(
  set: IntroSet,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  color: number = C.cyan,
): Phaser.GameObjects.Graphics {
  const g = set.graphics();
  const rng = mulberry32(seed);
  const segments = 11;
  const points: Array<[number, number]> = [[x0, y0]];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const jitter = (rng() - 0.5) * 18;
    points.push([
      Math.round(Phaser.Math.Linear(x0, x1, t) + jitter),
      Math.round(Phaser.Math.Linear(y0, y1, t)),
    ]);
  }

  // Outer glow pass.
  g.lineStyle(4, color, 0.22);
  for (let i = 0; i < points.length - 1; i++) {
    g.lineBetween(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
  }
  // White core.
  g.lineStyle(1, C.white, 0.98);
  for (let i = 0; i < points.length - 1; i++) {
    g.lineBetween(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
  }
  // Branches.
  for (let b = 0; b < 3; b++) {
    const start = points[2 + Math.floor(rng() * (points.length - 4))];
    let bx = start[0];
    let by = start[1];
    g.lineStyle(1, color, 0.65);
    for (let i = 0; i < 4; i++) {
      const nx = bx + (rng() - 0.5) * 18;
      const ny = by + 5 + rng() * 10;
      g.lineBetween(bx, by, nx, ny);
      bx = nx;
      by = ny;
    }
  }

  g.setAlpha(0);
  return g;
}

export function flickerBolt(
  scene: Phaser.Scene,
  bolt: Phaser.GameObjects.Graphics,
): void {
  bolt.setAlpha(1);
  scene.tweens.chain({
    targets: bolt,
    tweens: [
      { alpha: 0.15, duration: 40 },
      { alpha: 1, duration: 30 },
      { alpha: 0.25, duration: 60 },
      { alpha: 0.9, duration: 40 },
      { alpha: 0, duration: 180 },
    ],
    onComplete: () => bolt.destroy(),
  });
}

export function drawImpactRings(
  set: IntroSet,
  x: number,
  y: number,
  tint = C.butter,
  rings = 3,
): void {
  for (let i = 0; i < rings; i++) {
    const ring = set.scene.add
      .circle(x, y, 3, tint, 0)
      .setStrokeStyle(2, tint, 0.9)
      .setScale(0.2);
    set.add(ring);
    set.scene.tweens.add({
      targets: ring,
      scale: 5 + i * 2.4,
      alpha: 0,
      duration: 520 + i * 140,
      delay: i * 70,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }
}

export function drawRainStrokes(
  set: IntroSet,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
  seed: number,
): void {
  const g = set.graphics();
  const rng = mulberry32(seed);
  g.lineStyle(1, C.parchment, 0.18);
  for (let i = 0; i < count; i++) {
    const rx = x + Math.floor(rng() * w);
    const ry = y + Math.floor(rng() * h);
    const len = 3 + Math.floor(rng() * 5);
    g.lineBetween(rx, ry, rx - 1, ry + len);
  }
}

export function drawCandle(
  set: IntroSet,
  x: number,
  y: number,
  height = 10,
): { glow: Phaser.GameObjects.Image; flame: Phaser.GameObjects.Graphics } {
  const g = set.graphics();
  g.fillStyle(C.parchment, 0.9);
  g.fillRect(x - 1, y - height, 3, height);
  g.fillStyle(C.tan, 0.8);
  g.fillRect(x - 1, y - height, 1, height);
  const flame = set.graphics();
  flame.fillStyle(C.ember, 1);
  flame.fillRect(x, y - height - 3, 2, 3);
  flame.fillStyle(C.gold, 1);
  flame.fillRect(x, y - height - 2, 1, 2);
  flame.fillStyle(C.butter, 1);
  flame.fillRect(x, y - height - 4, 1, 1);

  const glow = addGlowAt(set, x, y - height - 2, 46, C.gold, 0.42);
  set.scene.tweens.add({
    targets: glow,
    alpha: { from: 0.42, to: 0.28 },
    displayWidth: { from: 46, to: 54 },
    displayHeight: { from: 46, to: 54 },
    duration: 620,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  set.scene.tweens.add({
    targets: flame,
    scaleX: { from: 1, to: 0.7 },
    duration: 180,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  return { glow, flame };
}

export function drawScholar(
  set: IntroSet,
  x: number,
  y: number,
  scale = 1,
): { container: Phaser.GameObjects.Container; arm: Phaser.GameObjects.Container } {
  const c = set.scene.add.container(x, y);
  const s = scale;
  const ink = C.ink;

  const g = set.scene.add.graphics();
  g.fillStyle(ink, 1);
  // Long coat.
  g.fillRect(-6 * s, -30 * s, 12 * s, 24 * s);
  g.fillTriangle(-6 * s, -8 * s, -12 * s, -1 * s, -2 * s, -2 * s);
  // Head + queue + tricorn.
  g.fillRect(-3 * s, -38 * s, 6 * s, 8 * s);
  g.fillRect(-8 * s, -40 * s, 16 * s, 2 * s);
  g.fillRect(-5 * s, -43 * s, 10 * s, 3 * s);
  g.fillRect(-7 * s, -36 * s, 2 * s, 4 * s);
  // Legs.
  g.fillRect(-4 * s, -7 * s, 4 * s, 7 * s);
  g.fillRect(1 * s, -7 * s, 4 * s, 7 * s);
  // Eyes catching candlelight.
  g.fillStyle(C.skin, 0.9);
  g.fillRect(2 * s, -35 * s, 1 * s, 1 * s);

  const arm = set.scene.add.container(3 * s, -28 * s);
  const ag = set.scene.add.graphics();
  ag.fillStyle(ink, 1);
  ag.fillRect(0, 0, 2.2 * s, 10 * s);
  ag.fillRect(0, 8 * s, 5 * s, 2 * s);
  arm.add(ag);

  c.add([g, arm]);
  set.add(c);
  set.scene.tweens.add({
    targets: arm,
    rotation: { from: 0.1, to: 0.34 },
    duration: 700,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  return { container: c, arm };
}

export function drawCrate(
  set: IntroSet,
  x: number,
  y: number,
  w: number,
  h: number,
  color = C.leather,
): void {
  const g = set.graphics();
  g.fillStyle(color, 1);
  g.fillRect(x, y - h, w, h);
  g.lineStyle(1, C.brown, 0.9);
  g.strokeRect(x, y - h, w, h);
  g.lineBetween(x, y - h, x + w, y);
  g.lineBetween(x + w, y - h, x, y);
}
