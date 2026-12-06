import Phaser from 'phaser';
import type { MapMeta } from '../types';
import { audioManager } from './AudioManager';

interface TiledObjProp {
  name: string;
  value: string | number | boolean;
}

function getProp<T>(obj: Phaser.Types.Tilemaps.TiledObject, key: string, fallback: T): T {
  const props = obj.properties as TiledObjProp[] | undefined;
  if (!props) return fallback;
  const found = props.find((p) => p.name === key);
  return found ? (found.value as T) : fallback;
}

export class AmbientVFX {
  private scene: Phaser.Scene;
  private mapW: number;
  private mapH: number;
  private disposables: Phaser.GameObjects.GameObject[] = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private lightningOverlay: Phaser.GameObjects.Rectangle | null = null;
  private waterToggle = false;

  constructor(
    scene: Phaser.Scene,
    meta: MapMeta,
    map: Phaser.Tilemaps.Tilemap,
    groundLayer: Phaser.Tilemaps.TilemapLayer
  ) {
    this.scene = scene;
    this.mapW = meta.widthTiles * 16;
    this.mapH = meta.heightTiles * 16;

    this.spawnLightingLayerObjects(map);
    this.setupThemeAtmosphere(meta, groundLayer);
  }

  private spawnLightingLayerObjects(map: Phaser.Tilemaps.Tilemap): void {
    const lightLayer = map.getObjectLayer('07_Lighting_VFX');
    if (!lightLayer) return;

    for (const obj of lightLayer.objects) {
      const ox = obj.x ?? 0;
      const oy = obj.y ?? 0;

      if (obj.type === 'LanternLight' || obj.name === 'LanternLight') {
        const hex = getProp<string>(obj, 'color', '#ffd478');
        const radius = getProp<number>(obj, 'radius', 42);
        const flicker = getProp<boolean>(obj, 'flicker', true);
        const tint = Phaser.Display.Color.HexStringToColor(hex).color;

        const glow = this.scene.add
          .image(ox, oy, 'vfx', 0)
          .setDepth(6200)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(tint)
          .setScale(radius / 8)
          .setAlpha(0.36);

        this.disposables.push(glow);

        if (flicker) {
          this.scene.tweens.add({
            targets: glow,
            alpha: { from: 0.28, to: 0.46 },
            scale: { from: (radius / 8) * 0.94, to: (radius / 8) * 1.07 },
            duration: Phaser.Math.Between(900, 1600),
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      } else if (obj.type === 'AnimFountain' || obj.name === 'AnimFountain') {
        // Animated Civic Park Fountain water spray + droplets!
        const spray = this.scene.add
          .sprite(ox, oy - 4, 'props_anim', 4)
          .setDepth(5200);
        spray.play('anim_fountain');
        this.disposables.push(spray);

        const droplets = this.scene.add.particles(ox, oy - 8, 'vfx', {
          frame: 9,
          speedX: { min: -18, max: 18 },
          speedY: { min: -28, max: -12 },
          gravityY: 65,
          lifespan: 550,
          scale: { start: 0.75, end: 0.2 },
          alpha: { start: 0.9, end: 0 },
          frequency: 110,
        });
        droplets.setDepth(5250);
        this.disposables.push(droplets);
      } else if (obj.type === 'AnimWindFan' || obj.name === 'AnimWindFan') {
        // Spinning NASA Wind Tunnel Fan + horizontal airflow streaks!
        const fan = this.scene.add
          .sprite(ox, oy, 'props_anim', 0)
          .setDepth(5200);
        fan.play('anim_wind_fan');
        this.disposables.push(fan);

        const airflow = this.scene.add.particles(ox - 12, oy, 'vfx', {
          frame: 10,
          x: { min: -2, max: 2 },
          y: { min: -10, max: 10 },
          speedX: { min: -95, max: -65 },
          speedY: { min: -3, max: 3 },
          lifespan: 1050,
          alpha: { start: 0.65, end: 0 },
          scale: { start: 0.85, end: 1.1 },
          frequency: 130,
        });
        airflow.setDepth(5250);
        this.disposables.push(airflow);
      } else if (obj.type === 'GodRay' || obj.name === 'GodRay') {
        // Vertical golden light shaft descending onto Map 6 Grand Chest!
        const ray = this.scene.add.graphics().setDepth(6100);
        ray.setBlendMode(Phaser.BlendModes.ADD);
        ray.fillStyle(0xffe78a, 0.14);
        ray.fillPoints(
          [
            new Phaser.Geom.Point(ox - 20, -20),
            new Phaser.Geom.Point(ox + 20, -20),
            new Phaser.Geom.Point(ox + 44, oy + 24),
            new Phaser.Geom.Point(ox - 44, oy + 24),
          ],
          true
        );
        ray.fillStyle(0xfff5c2, 0.18);
        ray.fillPoints(
          [
            new Phaser.Geom.Point(ox - 9, -20),
            new Phaser.Geom.Point(ox + 9, -20),
            new Phaser.Geom.Point(ox + 22, oy + 18),
            new Phaser.Geom.Point(ox - 22, oy + 18),
          ],
          true
        );
        this.disposables.push(ray);

        this.scene.tweens.add({
          targets: ray,
          alpha: { from: 0.65, to: 1.0 },
          duration: 2100,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });

        const basePool = this.scene.add
          .image(ox, oy + 2, 'vfx', 0)
          .setDepth(6150)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xffe57f)
          .setScale(5.2)
          .setAlpha(0.45);
        this.disposables.push(basePool);
      }
    }
  }

  private setupThemeAtmosphere(
    meta: MapMeta,
    groundLayer: Phaser.Tilemaps.TilemapLayer
  ): void {
    switch (meta.ambientTheme) {
      case 'petals': {
        // Map 1: Gentle blossom petals drifting across Hall of Legends
        const petals = this.scene.add.particles(0, 0, 'vfx', {
          frame: 3,
          x: { min: -20, max: this.mapW + 20 },
          y: -10,
          speedX: { min: -14, max: 10 },
          speedY: { min: 14, max: 26 },
          rotate: { min: 0, max: 360 },
          lifespan: { min: 7000, max: 11000 },
          scale: { start: 0.9, end: 0.65 },
          alpha: { start: 0.9, end: 0.2 },
          frequency: 260,
        });
        petals.setDepth(6500);
        this.disposables.push(petals);
        break;
      }

      case 'harbor': {
        // Map 2: Shimmering colonial harbor water animation + warm dust motes
        const waterTimer = this.scene.time.addEvent({
          delay: 680,
          loop: true,
          callback: () => {
            this.waterToggle = !this.waterToggle;
            groundLayer.forEachTile((tile) => {
              if (tile.index === 23 || tile.index === 24) {
                tile.index = this.waterToggle ? 24 : 23;
              }
            });
          },
        });
        this.timers.push(waterTimer);

        const motes = this.scene.add.particles(0, 0, 'vfx', {
          frame: 1,
          x: { min: 16, max: this.mapW - 16 },
          y: { min: 32, max: this.mapH - 48 },
          speedX: { min: -6, max: 6 },
          speedY: { min: -8, max: -2 },
          lifespan: { min: 2500, max: 4200 },
          scale: { start: 0.45, end: 0.1 },
          alpha: { start: 0.55, end: 0 },
          tint: 0xffdf88,
          frequency: 340,
        });
        motes.setDepth(6400);
        this.disposables.push(motes);
        break;
      }

      case 'autumn': {
        // Map 3: Warm autumn leaves drifting across Pennsylvania Civic Park
        const leaves = this.scene.add.particles(0, 0, 'vfx', {
          frame: 4,
          x: { min: -16, max: this.mapW + 24 },
          y: -8,
          speedX: { min: -22, max: -6 },
          speedY: { min: 16, max: 30 },
          rotate: { min: -180, max: 180 },
          lifespan: { min: 6500, max: 10500 },
          scale: { start: 0.95, end: 0.7 },
          alpha: { start: 0.95, end: 0.35 },
          frequency: 240,
        });
        leaves.setDepth(6500);
        this.disposables.push(leaves);
        break;
      }

      case 'storm': {
        // Map 4: Moody storm tint + diagonal pixel rain + lightning flashes every 6-8s!
        const stormShade = this.scene.add
          .rectangle(this.mapW / 2, this.mapH / 2, this.mapW + 64, this.mapH + 64, 0x0c1b2e, 0.24)
          .setDepth(6050);
        this.disposables.push(stormShade);

        const rain = this.scene.add.particles(0, 0, 'vfx', {
          frame: 5,
          x: { min: -30, max: this.mapW + 80 },
          y: -12,
          speedX: { min: -80, max: -62 },
          speedY: { min: 185, max: 230 },
          lifespan: 1600,
          scale: { min: 0.8, max: 1.1 },
          alpha: { start: 0.75, end: 0.35 },
          quantity: 2,
          frequency: 42,
        });
        rain.setDepth(6600);
        this.disposables.push(rain);

        this.lightningOverlay = this.scene.add
          .rectangle(this.mapW / 2, this.mapH / 2, this.mapW + 64, this.mapH + 64, 0xe8f6ff, 0)
          .setDepth(6700);
        this.disposables.push(this.lightningOverlay);

        this.scheduleNextLightning();
        break;
      }

      case 'nasa': {
        // Map 5: Cool subtle sci-fi lab ambient glow + drifting data dust
        const labShade = this.scene.add
          .rectangle(this.mapW / 2, this.mapH / 2, this.mapW + 64, this.mapH + 64, 0x0a1628, 0.14)
          .setDepth(6050);
        this.disposables.push(labShade);

        const sparks = this.scene.add.particles(0, 0, 'vfx', {
          frame: 1,
          x: { min: 32, max: this.mapW - 32 },
          y: { min: 48, max: this.mapH - 24 },
          speedX: { min: -5, max: 5 },
          speedY: { min: -6, max: 2 },
          lifespan: 2400,
          scale: { start: 0.4, end: 0 },
          alpha: { start: 0.5, end: 0 },
          tint: 0x5ee6ff,
          frequency: 380,
        });
        sparks.setDepth(6400);
        this.disposables.push(sparks);
        break;
      }

      case 'sunset': {
        // Map 6: Warm golden-hour bloom + lazily floating glowing fireflies
        const warmTint = this.scene.add
          .rectangle(this.mapW / 2, this.mapH / 2, this.mapW + 64, this.mapH + 64, 0xff9e3d, 0.1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(6050);
        this.disposables.push(warmTint);

        const fireflies = this.scene.add.particles(0, 0, 'vfx', {
          frame: 6,
          x: { min: 24, max: this.mapW - 24 },
          y: { min: 40, max: this.mapH - 24 },
          speedX: { min: -10, max: 10 },
          speedY: { min: -12, max: 6 },
          lifespan: { min: 3200, max: 5200 },
          scale: { start: 0.85, end: 0.2 },
          alpha: { start: 0.95, end: 0 },
          blendMode: Phaser.BlendModes.ADD,
          frequency: 220,
        });
        fireflies.setDepth(6550);
        this.disposables.push(fireflies);
        break;
      }
    }
  }

  private scheduleNextLightning(): void {
    const delay = Phaser.Math.Between(6000, 8000);
    const timer = this.scene.time.delayedCall(delay, () => {
      if (!this.scene.sys.isActive() || !this.lightningOverlay) return;
      audioManager.playSfx('sfx_thunder', 0.32);

      // Double-flash lightning pulse!
      this.scene.tweens.chain({
        targets: this.lightningOverlay,
        tweens: [
          { alpha: 0.52, duration: 55 },
          { alpha: 0.08, duration: 70 },
          { alpha: 0.36, duration: 50 },
          { alpha: 0, duration: 240, ease: 'Quad.easeOut' },
        ],
      });

      this.scheduleNextLightning();
    });
    this.timers.push(timer);
  }

  public destroy(): void {
    for (const t of this.timers) {
      t.remove(false);
    }
    this.timers = [];
    for (const d of this.disposables) {
      d.destroy();
    }
    this.disposables = [];
  }
}
