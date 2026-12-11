import Phaser from 'phaser';

const VIGNETTE_KEY = 'cinematic_vignette';
const GRAIN_KEY = 'cinematic_grain';

/**
 * Lightweight canvas fallback film grade: vignette, animated grain, colour
 * wash, lightning flash and a clean fade-to-black layer. No shaders, so it
 * behaves identically on WebGL and Canvas.
 */
export class FilmGrade {
  public readonly layer: Phaser.GameObjects.Container;

  private scene: Phaser.Scene;
  private grainTile: Phaser.GameObjects.TileSprite;
  private grainCanvas: Phaser.Textures.CanvasTexture;
  private tintRect: Phaser.GameObjects.Rectangle;
  private flashRect: Phaser.GameObjects.Rectangle;
  private fadeRect: Phaser.GameObjects.Rectangle;
  private grainTimer?: Phaser.Time.TimerEvent;
  private rng: () => number;

  constructor(scene: Phaser.Scene, depth = 9000) {
    this.scene = scene;
    this.rng = mulberry32(1337);

    this.ensureVignette(scene);
    const grainTexture = this.ensureGrain(scene);
    this.grainCanvas = grainTexture;

    this.layer = scene.add.container(0, 0).setDepth(depth).setScrollFactor(0);

    const vignette = scene.add
      .image(scene.scale.width / 2, scene.scale.height / 2, VIGNETTE_KEY)
      .setDisplaySize(scene.scale.width, scene.scale.height)
      .setScrollFactor(0);

    this.grainTile = scene.add
      .tileSprite(
        0,
        0,
        scene.scale.width,
        scene.scale.height,
        GRAIN_KEY,
      )
      .setOrigin(0)
      .setTileScale(4)
      .setAlpha(0.07)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScrollFactor(0);

    this.tintRect = scene.add
      .rectangle(
        0,
        0,
        scene.scale.width,
        scene.scale.height,
        0x2b5c6e,
        0.05,
      )
      .setOrigin(0)
      .setScrollFactor(0);

    this.flashRect = scene.add
      .rectangle(
        0,
        0,
        scene.scale.width,
        scene.scale.height,
        0xf2f7ff,
        0,
      )
      .setOrigin(0)
      .setScrollFactor(0);

    this.fadeRect = scene.add
      .rectangle(
        0,
        0,
        scene.scale.width,
        scene.scale.height,
        0x0d0614,
        1,
      )
      .setOrigin(0)
      .setScrollFactor(0);

    this.layer.add([
      vignette,
      this.grainTile,
      this.tintRect,
      this.flashRect,
      this.fadeRect,
    ]);

    // 12fps grain, like film stock rather than per-frame TV static.
    this.grainTimer = scene.time.addEvent({
      delay: 83,
      loop: true,
      callback: () => this.redrawGrain(),
    });
    this.redrawGrain();
    this.grainTile.setTilePosition(
      Math.floor(this.rng() * 320),
      Math.floor(this.rng() * 180),
    );

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  public fadeTo(alpha: number, durationMs: number): Promise<void> {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.fadeRect,
        alpha: Phaser.Math.Clamp(alpha, 0, 1),
        duration: Math.max(0, durationMs),
        ease: 'Sine.easeInOut',
        onComplete: () => resolve(),
      });
    });
  }

  public fadeFromBlack(durationMs = 900): void {
    this.fadeRect.setAlpha(1);
    this.scene.tweens.add({
      targets: this.fadeRect,
      alpha: 0,
      duration: durationMs,
      ease: 'Sine.easeInOut',
    });
  }

  public flash(
    color = 0xf2f7ff,
    alpha = 0.7,
    durationMs = 140,
  ): void {
    this.scene.tweens.killTweensOf(this.flashRect);
    this.flashRect.setFillStyle(color, 1);
    this.flashRect.setAlpha(alpha);
    this.scene.tweens.add({
      targets: this.flashRect,
      alpha: 0,
      duration: durationMs,
      ease: 'Quad.easeOut',
    });
  }

  public setTint(color: number, alpha: number): void {
    this.tintRect.setFillStyle(color, Phaser.Math.Clamp(alpha, 0, 1));
  }

  public setGrain(alpha: number): void {
    this.grainTile.setAlpha(Phaser.Math.Clamp(alpha, 0, 0.3));
  }

  public destroy(): void {
    this.grainTimer?.remove(false);
    this.grainTimer = undefined;
    this.layer.destroy(true);
  }

  private redrawGrain(): void {
    const ctx = this.grainCanvas.getContext();
    const { width, height } = this.grainCanvas;
    ctx.clearRect(0, 0, width, height);
    const count = 460;
    for (let i = 0; i < count; i++) {
      const x = (this.rng() * width) | 0;
      const y = (this.rng() * height) | 0;
      const a = 0.18 + this.rng() * 0.6;
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.fillRect(x, y, 1, 1);
    }
    this.grainCanvas.refresh();
    this.grainTile.setTilePosition(
      (this.grainTile.tilePositionX + 7) % 320,
      (this.grainTile.tilePositionY + 3) % 180,
    );
  }

  private ensureVignette(scene: Phaser.Scene): void {
    if (scene.textures.exists(VIGNETTE_KEY)) return;
    const tex = scene.textures.createCanvas(VIGNETTE_KEY, 320, 180);
    if (!tex) return;
    const ctx = tex.getContext();
    const gradient = ctx.createRadialGradient(160, 90, 32, 160, 90, 168);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.08)');
    gradient.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 320, 180);

    const bottom = ctx.createLinearGradient(0, 110, 0, 180);
    bottom.addColorStop(0, 'rgba(0,0,0,0)');
    bottom.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 110, 320, 70);
    tex.refresh();
  }

  private ensureGrain(scene: Phaser.Scene): Phaser.Textures.CanvasTexture {
    const existing = scene.textures.get(GRAIN_KEY);
    if (scene.textures.exists(GRAIN_KEY)) {
      return existing as Phaser.Textures.CanvasTexture;
    }
    const tex = scene.textures.createCanvas(GRAIN_KEY, 320, 180);
    if (!tex) {
      // Extremely defensive fallback: a 1x1 canvas texture keeps the grade alive.
      const fallback = scene.textures.createCanvas(GRAIN_KEY, 1, 1);
      return fallback as Phaser.Textures.CanvasTexture;
    }
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return tex;
  }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
