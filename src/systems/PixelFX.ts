import Phaser from 'phaser';

// 4x4 Bayer ordered dithering threshold matrix (inspired by patch-gg/pixelfx Painter)
const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => (v + 0.5) / 16);

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

/**
 * Low-resolution (320x180, scaled 4x nearest-neighbor) procedural pixel-art VFX renderer
 * inspired by patch-gg/pixelfx (Bayer 4x4 ordered dither, anime impact frames, helical
 * arcane beams, stepped-leader lightning) & HoangLong256/spritefx (palette-locked crisp craft).
 */
export class PixelFX {
  private scene: Phaser.Scene;
  private texKey: string;
  private canvasTex: Phaser.Textures.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private display: Phaser.GameObjects.Image;

  private readonly W = 320;
  private readonly H = 180;

  private activeTasks: Array<(dt: number) => boolean> = [];
  private updateListener: (_time: number, delta: number) => void;

  constructor(scene: Phaser.Scene, depth = 9500) {
    this.scene = scene;
    this.texKey = `pixelfx_buf_${scene.scene.key}_${Date.now()}`;

    if (scene.textures.exists(this.texKey)) {
      scene.textures.remove(this.texKey);
    }
    this.canvasTex = scene.textures.createCanvas(this.texKey, this.W, this.H)!;
    this.canvasTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.ctx = this.canvasTex.getContext();
    this.ctx.imageSmoothingEnabled = false;

    this.display = scene.add
      .image(scene.scale.width / 2, scene.scale.height / 2, this.texKey)
      .setDisplaySize(scene.scale.width, scene.scale.height)
      .setScrollFactor(0)
      .setDepth(depth);

    this.updateListener = (_time: number, delta: number) => this.tick(delta / 1000);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.updateListener);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  private toLocal(screenX: number, screenY: number): [number, number] {
    return [
      Math.round((screenX / this.scene.scale.width) * this.W),
      Math.round((screenY / this.scene.scale.height) * this.H),
    ];
  }

  private putPx(x: number, y: number, color: string, alpha = 1): void {
    const xi = x | 0;
    const yi = y | 0;
    if (xi < 0 || yi < 0 || xi >= this.W || yi >= this.H) return;
    if (alpha < 1) {
      const thresh = BAYER4[((yi & 3) << 2) | (xi & 3)];
      if (alpha <= thresh) return;
    }
    this.ctx.fillStyle = color;
    this.ctx.fillRect(xi, yi, 1, 1);
  }

  private drawLine(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string,
    thickness = 1,
    alpha = 1
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
    const half = Math.floor(thickness / 2);
    for (let s = 0; s <= steps; s++) {
      const px = Math.round(x0 + (dx * s) / steps);
      const py = Math.round(y0 + (dy * s) / steps);
      for (let oy = -half; oy <= half; oy++) {
        for (let ox = -half; ox <= half; ox++) {
          if (ox * ox + oy * oy <= half * half + 1) {
            this.putPx(px + ox, py + oy, color, alpha);
          }
        }
      }
    }
  }

  private drawRing(
    cx: number,
    cy: number,
    radius: number,
    color: string,
    alpha = 1,
    thickness = 1
  ): void {
    const segs = Math.max(18, Math.ceil(radius * 6));
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      for (let t = 0; t < thickness; t++) {
        const r = radius + t * 0.8;
        this.putPx(cx + Math.cos(a) * r, cy + Math.sin(a) * r, color, alpha);
      }
    }
  }

  private drawDisc(cx: number, cy: number, radius: number, color: string, alpha = 1): void {
    const r = Math.ceil(radius);
    const r2 = radius * radius;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r2) {
          this.putPx(cx + dx, cy + dy, color, alpha);
        }
      }
    }
  }

  private drawLightningBolt(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    segments: number,
    jitter: number,
    coreColor: string,
    rimColor: string
  ): void {
    const pts: Array<[number, number]> = [[x0, y0]];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const off = (Math.random() * 2 - 1) * jitter * Math.sin(t * Math.PI);
      pts.push([x0 + dx * t + nx * off, y0 + dy * t + ny * off]);
    }
    pts.push([x1, y1]);

    for (let i = 0; i < pts.length - 1; i++) {
      this.drawLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], rimColor, 3, 0.8);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      this.drawLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], coreColor, 1, 1);
    }
  }

  /**
   * Anime Impact Frame (directly inspired by patch-gg/pixelfx/src/fx/impacts/impact-frame.js):
   * 2 frames ink-on-white radial speed lines + spiky center star, 2 frames inverted,
   * then 4 frames of speed-lines pulling out to the screen edges!
   */
  public playImpactFrame(
    screenX: number,
    screenY: number,
    inkHex = '#120a1c',
    paperHex = '#fffdf0'
  ): Promise<void> {
    const [cx, cy] = this.toLocal(screenX, screenY);
    const rays = Array.from({ length: 48 }, (_, i) => ({
      a: ((i + Math.random() * 0.7) / 48) * Math.PI * 2,
      inner: 16 + Math.random() * 44,
      w: Math.random() < 0.22 ? 4 : 2,
    }));

    return new Promise((resolve) => {
      let elapsed = 0;
      const frameDur = 1 / 30;
      this.activeTasks.push((dt) => {
        elapsed += dt;
        const f = Math.floor(elapsed / frameDur);
        if (f >= 8) {
          resolve();
          return false;
        }

        const inv = f === 2 || f === 3;
        const ink = inv ? paperHex : inkHex;
        const paper = inv ? inkHex : paperHex;

        if (f < 4) {
          // Full crisp flash canvas
          this.ctx.fillStyle = paper;
          this.ctx.fillRect(0, 0, this.W, this.H);

          // Spiky manga star at impact center
          const ph = f * 1.4;
          for (let a = 0; a < 36; a++) {
            const ang = (a / 36) * Math.PI * 2;
            const spikeR =
              14 +
              7 * Math.abs(Math.sin(ang * 5 + ph)) +
              4 * Math.abs(Math.sin(ang * 11 + ph * 2.3));
            this.drawLine(
              cx,
              cy,
              cx + Math.cos(ang) * spikeR,
              cy + Math.sin(ang) * spikeR,
              ink,
              2
            );
          }
          this.drawDisc(cx, cy, 6 + f, paper);
        }

        // Radial speed-line wedges pulling outward after frame 3
        const pull = f < 4 ? 0 : Math.pow((f - 3) / 4, 1.4) * 145;
        const lineCol = f < 4 ? ink : paperHex;
        const alpha = f < 4 ? 1 : Math.max(0.25, 1 - (f - 3) / 5);

        for (const r of rays) {
          const r0 = r.inner + pull;
          const r1 = 220;
          if (r0 >= r1) continue;
          const x0 = cx + Math.cos(r.a) * r0;
          const y0 = cy + Math.sin(r.a) * r0 * 0.72;
          const x1 = cx + Math.cos(r.a) * r1;
          const y1 = cy + Math.sin(r.a) * r1 * 0.72;
          this.drawLine(x0, y0, x1, y1, lineCol, f < 4 ? r.w : 1, alpha);
        }

        return true;
      });
    });
  }

  /**
   * Helical Arcane Lightning Beam (inspired by pixelfx arcane-beam.js + lightning-strike.js):
   * Multi-band palette-locked beam with Bayer 4x4 dithered edge, 3 spiraling energy strands,
   * jagged lightning arcs, expanding impact rings, and gravity-arcing pixel spark fountain!
   */
  public playArcaneStaffBeam(
    fromScreenX: number,
    fromScreenY: number,
    toScreenX: number,
    toScreenY: number,
    palette = ['#ffffff', '#fff09c', '#5ee6ff', '#2b82d9', '#5a3080']
  ): Promise<void> {
    const [x0, y0] = this.toLocal(fromScreenX, fromScreenY);
    const [x1, y1] = this.toLocal(toScreenX, toScreenY);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    const sparks: Spark[] = Array.from({ length: 42 }, () => {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      return {
        x: x1,
        y: y1,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.38,
        color: Math.random() < 0.45 ? palette[0] : Math.random() < 0.75 ? palette[1] : palette[2],
      };
    });

    return new Promise((resolve) => {
      let elapsed = 0;
      const duration = 0.72;

      this.activeTasks.push((dt) => {
        elapsed += dt;
        if (elapsed >= duration) {
          resolve();
          return false;
        }
        const p = elapsed / duration;

        // Beam active phase (0.0 -> 0.65)
        if (p < 0.65) {
          const beamP = p / 0.65;
          const taper = beamP < 0.15 ? beamP / 0.15 : 1 - Math.pow((beamP - 0.15) / 0.85, 1.6);
          const halfW = Math.max(1, 9.5 * taper);

          // Step along beam length drawing palette-locked core -> mid -> Bayer-dithered rim
          for (let d = 0; d <= len; d += 1.5) {
            const bx = x0 + ux * d;
            const by = y0 + uy * d;
            const wobble = 1 + 0.14 * Math.sin(d * 0.28 - elapsed * 42);
            const w = halfW * wobble;

            for (let q = -w * 1.3; q <= w * 1.3; q += 1) {
              const frac = Math.abs(q) / Math.max(1, w);
              let col = palette[0];
              let a = 1;
              if (frac < 0.25) col = palette[0];
              else if (frac < 0.52) col = palette[1];
              else if (frac < 0.78) col = palette[2];
              else if (frac < 1.0) col = palette[3];
              else {
                col = palette[4];
                a = Math.max(0, (1.3 - frac) / 0.3);
              }
              this.putPx(bx + nx * q, by + ny * q, col, a);
            }

            // 3 Helical twisting strands wrapping around the beam!
            for (let s = 0; s < 3; s++) {
              const ang = d * 0.16 - elapsed * 28 + (s * Math.PI * 2) / 3;
              if (Math.cos(ang) > -0.1) {
                const off = Math.sin(ang) * (w * 1.15);
                this.putPx(
                  bx + nx * off,
                  by + ny * off,
                  Math.cos(ang) > 0.5 ? palette[0] : palette[2]
                );
              }
            }
          }

          // Stepped-leader crackling lightning alongside beam
          if (Math.random() < 0.85) {
            this.drawLightningBolt(x0, y0, x1, y1, 9, 10 * taper, palette[0], palette[2]);
          }

          // Source flare at Staff crystal orb
          this.drawDisc(x0, y0, 4 + 5 * taper, palette[2], 0.85);
          this.drawDisc(x0, y0, 2 + 3 * taper, palette[0], 1);
        }

        // Expanding crisp pixel shockwave rings at Boss impact point
        for (let k = 0; k < 3; k++) {
          const rp = Math.max(0, Math.min(1, (p - k * 0.1) / 0.55));
          if (rp > 0 && rp < 1) {
            const easeOut = 1 - Math.pow(1 - rp, 3);
            const r = 4 + 34 * easeOut;
            this.drawRing(x1, y1, r, rp < 0.3 ? palette[0] : k % 2 === 0 ? palette[1] : palette[2], 1 - rp, rp < 0.4 ? 2 : 1);
          }
        }

        // Impact core starburst
        if (p < 0.45) {
          const k = 1 - p / 0.45;
          this.drawDisc(x1, y1, 10 * k, palette[1], 0.9);
          this.drawDisc(x1, y1, 5 * k, palette[0], 1);
        }

        // Velocity-stretched sparks arcing with gravity!
        for (const sp of sparks) {
          sp.life += dt;
          if (sp.life >= sp.maxLife) continue;
          sp.vy += 260 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          const fade = 1 - sp.life / sp.maxLife;
          const tailX = sp.x - sp.vx * 0.028;
          const tailY = sp.y - sp.vy * 0.028;
          this.drawLine(tailX, tailY, sp.x, sp.y, sp.color, 1, fade);
        }

        return true;
      });
    });
  }

  /**
   * Menacing crimson-violet Boss Storm Slash across the 1st-person screen
   * when the player answers wrong or runs out of the 30s timer!
   */
  public playBossStormSlash(centerScreenX: number, centerScreenY: number): Promise<void> {
    const [cx, cy] = this.toLocal(centerScreenX, centerScreenY);
    const slashes = [
      { x0: cx - 95, y0: cy - 58, x1: cx + 95, y1: cy + 52, delay: 0.0 },
      { x0: cx + 90, y0: cy - 55, x1: cx - 88, y1: cy + 58, delay: 0.11 },
    ];

    return new Promise((resolve) => {
      let elapsed = 0;
      const duration = 0.56;

      this.activeTasks.push((dt) => {
        elapsed += dt;
        if (elapsed >= duration) {
          resolve();
          return false;
        }

        for (const sl of slashes) {
          const lt = elapsed - sl.delay;
          if (lt < 0 || lt > 0.4) continue;
          const lp = lt / 0.4;
          const head = Math.min(1, lp * 2.8);
          const tail = Math.max(0, (lp - 0.28) / 0.72);
          const sx = sl.x0 + (sl.x1 - sl.x0) * tail;
          const sy = sl.y0 + (sl.y1 - sl.y0) * tail;
          const ex = sl.x0 + (sl.x1 - sl.x0) * head;
          const ey = sl.y0 + (sl.y1 - sl.y0) * head;
          const fade = 1 - lp;

          // Dark purple Bayer-dithered aura + bright crimson mid + hot white core
          this.drawLine(sx, sy, ex, ey, '#3b124d', 11, fade * 0.85);
          this.drawLine(sx, sy, ex, ey, '#e32948', 6, fade);
          this.drawLine(sx, sy, ex, ey, '#fff2b2', 2, fade);
          if (lp < 0.5) {
            this.drawLightningBolt(sx, sy, ex, ey, 7, 9, '#fff2b2', '#ff4d6d');
          }
        }

        // Crimson vignette dithered border pulse
        const vigA = Math.sin((elapsed / duration) * Math.PI) * 0.65;
        if (vigA > 0.05) {
          for (let i = 0; i < 10; i++) {
            const a = vigA * (1 - i / 10);
            this.drawLine(i, i, this.W - 1 - i, i, '#c91c36', 1, a);
            this.drawLine(i, this.H - 1 - i, this.W - 1 - i, this.H - 1 - i, '#c91c36', 1, a);
            this.drawLine(i, i, i, this.H - 1 - i, '#c91c36', 1, a);
            this.drawLine(this.W - 1 - i, i, this.W - 1 - i, this.H - 1 - i, '#c91c36', 1, a);
          }
        }

        return true;
      });
    });
  }

  /**
   * Converging magic rune circle + inward-sucked energy motes (Staff charge & Portal ignition).
   */
  public playRuneConverge(
    screenX: number,
    screenY: number,
    accentHex = '#5ee6ff',
    duration = 0.42
  ): Promise<void> {
    const [cx, cy] = this.toLocal(screenX, screenY);
    const motes = Array.from({ length: 18 }, (_, i) => ({
      a: (i / 18) * Math.PI * 2 + Math.random() * 0.2,
      r0: 26 + Math.random() * 24,
    }));

    return new Promise((resolve) => {
      let elapsed = 0;
      this.activeTasks.push((dt) => {
        elapsed += dt;
        if (elapsed >= duration) {
          resolve();
          return false;
        }
        const p = elapsed / duration;
        const r = Math.max(2, 28 * (1 - p * 0.72));
        this.drawRing(cx, cy, r, accentHex, 0.9, 1);
        this.drawRing(cx, cy, r * 0.65, '#fff4b8', 0.75, 1);

        for (const m of motes) {
          const dist = m.r0 * (1 - p);
          const ang = m.a + p * 2.4;
          const mx = cx + Math.cos(ang) * dist;
          const my = cy + Math.sin(ang) * dist;
          this.putPx(mx, my, p > 0.6 ? '#ffffff' : accentHex, 1);
          this.putPx(mx + 1, my, '#fff09c', 0.7);
        }
        return true;
      });
    });
  }

  private tick(dt: number): void {
    if (this.activeTasks.length === 0) return;

    this.ctx.clearRect(0, 0, this.W, this.H);
    const next: Array<(d: number) => boolean> = [];
    for (const task of this.activeTasks) {
      if (task(dt)) {
        next.push(task);
      }
    }
    this.activeTasks = next;
    this.canvasTex.refresh();
  }

  public destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.updateListener);
    this.activeTasks = [];
    this.display.destroy();
    if (this.scene.textures.exists(this.texKey)) {
      this.scene.textures.remove(this.texKey);
    }
  }
}
