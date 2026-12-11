import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public preload(): void {
    const { width, height } = this.scale;

    // Warm dark backdrop + pixel loading bar
    this.cameras.main.setBackgroundColor('#120d1a');

    this.add
      .text(width / 2, height / 2 - 58, 'UNIT 5I: BENJAMIN FRANKLIN', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '28px',
        color: '#ffd97d',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 - 22, 'Loading Pixel Adventure Assets...', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '20px',
        color: '#e8d6b3',
      })
      .setOrigin(0.5);

    const barW = 420;
    const barH = 22;
    const barX = width / 2 - barW / 2;
    const barY = height / 2 + 16;

    const frame = this.add.graphics();
    frame.lineStyle(3, 0xd4972a, 1);
    frame.fillStyle(0x21182b, 1);
    frame.fillRect(barX - 4, barY - 4, barW + 8, barH + 8);
    frame.strokeRect(barX - 4, barY - 4, barW + 8, barH + 8);

    const fill = this.add.graphics();

    this.load.on('progress', (val: number) => {
      fill.clear();
      fill.fillStyle(0xf5c84c, 1);
      fill.fillRect(barX, barY, Math.max(4, Math.floor(barW * val)), barH);
    });

    // Tileset
    this.load.image('world_tileset', 'assets/tilesets/world_tileset.png');

    // 6 Tiled JSON Maps
    for (let i = 1; i <= 6; i++) {
      this.load.tilemapTiledJSON(`map${i}`, `assets/maps/map${i}.tmj`);
    }

    // Spritesheets
    this.load.spritesheet('wanderer', 'assets/sprites/wanderer.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.spritesheet('chest', 'assets/sprites/chest.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.spritesheet('scroll', 'assets/sprites/scroll.png', {
      frameWidth: 24,
      frameHeight: 24,
    });
    this.load.spritesheet('portal', 'assets/sprites/portal.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.spritesheet('vfx', 'assets/sprites/vfx.png', {
      frameWidth: 16,
      frameHeight: 16,
    });
    this.load.spritesheet('vfx_guard', 'assets/generated/vfx/vfx_guard.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('props_anim', 'assets/sprites/props_anim.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.spritesheet('boss_fortuna', 'assets/sprites/boss_fortuna.png', {
      frameWidth: 128,
      frameHeight: 128,
    });
    this.load.spritesheet('staff_fp', 'assets/sprites/staff_fp.png', {
      frameWidth: 96,
      frameHeight: 128,
    });
    this.load.spritesheet('cutin_frames', 'assets/sprites/cutin_frames.png', {
      frameWidth: 160,
      frameHeight: 90,
    });
    this.load.spritesheet('soul_heart', 'assets/sprites/soul_heart.png', {
      frameWidth: 32,
      frameHeight: 32,
    });

    // UI Assets
    this.load.image('scroll_panel', 'assets/ui/scroll_panel_9slice.png');
    this.load.image('scroll_roller', 'assets/ui/scroll_roller.png');
    this.load.image('hud_frame', 'assets/ui/hud_frame.png');
    this.load.image('seal', 'assets/ui/seal.png');

    // Audio Assets (11 SFX + 2 Looping BGM)
    const audioKeys = [
      'sfx_interact_chime',
      'sfx_chest_creak_charge',
      'sfx_chest_burst',
      'sfx_scroll_magic_rise',
      'sfx_paper_unfurl',
      'sfx_step',
      'sfx_correct_kp',
      'sfx_wrong_buzz',
      'sfx_portal_open',
      'sfx_thunder',
      'sfx_victory',
      'bgm_adventure',
      'bgm_lab',
      'bgm_boss',
      'sfx_staff_charge',
      'sfx_staff_beam',
      'sfx_boss_hit',
      'sfx_boss_attack',
      'sfx_soul_crack',
      'sfx_soul_shatter',
      'sfx_voice_blip',
      'sfx_undertale_gameover',
      'sfx_rain_loop',
      'sfx_wind_loop',
      'sfx_cutscene_whoosh',
      'sfx_cutscene_impact',
    ];
    for (const key of audioKeys) {
      this.load.audio(key, `assets/audio/${key}.wav`);
    }
  }

  public create(): void {
    this.registerAnimations();
    const startNext = () => {
      this.scene.start(this.shouldAutoPlayIntro() ? 'IntroScene' : 'TitleScene');
    };
    // Wait briefly so bundled Pixelify Sans / Silkscreen web fonts settle cleanly
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(startNext);
    } else {
      startNext();
    }
  }

  private shouldAutoPlayIntro(): boolean {
    try {
      const params = new URLSearchParams(globalThis.location?.search ?? '');
      if (params.get('intro') === '1') return true;
      if (params.get('intro') === '0') return false;
      return globalThis.localStorage?.getItem('unit5i.introSeen') !== '1';
    } catch {
      return true;
    }
  }

  private registerAnimations(): void {
    // Wanderer animations (4 cols x 6 rows)
    const dirs = ['down', 'up', 'left', 'right'];
    dirs.forEach((dir, rowIdx) => {
      this.anims.create({
        key: `wanderer_walk_${dir}`,
        frames: this.anims.generateFrameNumbers('wanderer', {
          start: rowIdx * 4,
          end: rowIdx * 4 + 3,
        }),
        frameRate: 9,
        repeat: -1,
      });
      this.anims.create({
        key: `wanderer_idle_${dir}`,
        frames: [{ key: 'wanderer', frame: 16 + rowIdx }],
        frameRate: 1,
        repeat: 0,
      });
    });

    this.anims.create({
      key: 'wanderer_pickup',
      frames: this.anims.generateFrameNumbers('wanderer', { start: 20, end: 23 }),
      frameRate: 10,
      repeat: 0,
    });

    // Standard Chest animations (row 0: frames 0..9)
    this.anims.create({
      key: 'chest_closed',
      frames: [{ key: 'chest', frame: 0 }],
      frameRate: 1,
    });
    this.anims.create({
      key: 'chest_shake',
      frames: this.anims.generateFrameNumbers('chest', { start: 1, end: 3 }),
      frameRate: 14,
      repeat: -1,
    });
    this.anims.create({
      key: 'chest_burst',
      frames: this.anims.generateFrameNumbers('chest', { start: 4, end: 9 }),
      frameRate: 16,
      repeat: 0,
    });
    this.anims.create({
      key: 'chest_open',
      frames: [{ key: 'chest', frame: 9 }],
      frameRate: 1,
    });

    // Grand Summit Chest animations (row 1: frames 10..19)
    this.anims.create({
      key: 'grand_chest_closed',
      frames: [{ key: 'chest', frame: 10 }],
      frameRate: 1,
    });
    this.anims.create({
      key: 'grand_chest_shake',
      frames: this.anims.generateFrameNumbers('chest', { start: 11, end: 13 }),
      frameRate: 14,
      repeat: -1,
    });
    this.anims.create({
      key: 'grand_chest_burst',
      frames: this.anims.generateFrameNumbers('chest', { start: 14, end: 19 }),
      frameRate: 16,
      repeat: 0,
    });
    this.anims.create({
      key: 'grand_chest_open',
      frames: [{ key: 'chest', frame: 19 }],
      frameRate: 1,
    });

    // Floating Scrolls
    this.anims.create({
      key: 'scroll_float',
      frames: this.anims.generateFrameNumbers('scroll', { start: 0, end: 3 }),
      frameRate: 7,
      repeat: -1,
    });
    this.anims.create({
      key: 'grand_scroll_float',
      frames: this.anims.generateFrameNumbers('scroll', { start: 4, end: 7 }),
      frameRate: 7,
      repeat: -1,
    });

    // Portal
    this.anims.create({
      key: 'portal_dormant',
      frames: this.anims.generateFrameNumbers('portal', { start: 0, end: 1 }),
      frameRate: 2,
      repeat: -1,
    });
    this.anims.create({
      key: 'portal_ignited',
      frames: this.anims.generateFrameNumbers('portal', { start: 2, end: 7 }),
      frameRate: 10,
      repeat: -1,
    });

    // Animated World Props
    this.anims.create({
      key: 'anim_wind_fan',
      frames: this.anims.generateFrameNumbers('props_anim', { start: 0, end: 3 }),
      frameRate: 14,
      repeat: -1,
    });
    this.anims.create({
      key: 'anim_fountain',
      frames: this.anims.generateFrameNumbers('props_anim', { start: 4, end: 7 }),
      frameRate: 8,
      repeat: -1,
    });

    // Guard QTE shield (PixelLab-generated, palette-locked)
    this.anims.create({
      key: 'vfx_guard_flash',
      frames: this.anims.generateFrameNumbers('vfx_guard', { start: 0, end: 5 }),
      frameRate: 14,
      repeat: 0,
    });

    // Boss Stage: Lord Fortuna animations
    this.anims.create({
      key: 'boss_idle',
      frames: this.anims.generateFrameNumbers('boss_fortuna', { start: 0, end: 1 }),
      frameRate: 3,
      repeat: -1,
    });
    this.anims.create({
      key: 'boss_attack',
      frames: this.anims.generateFrameNumbers('boss_fortuna', { start: 2, end: 3 }),
      frameRate: 8,
      repeat: 1,
    });
    this.anims.create({
      key: 'boss_hurt',
      frames: [{ key: 'boss_fortuna', frame: 4 }],
      frameRate: 1,
    });
    this.anims.create({
      key: 'boss_defeated',
      frames: [{ key: 'boss_fortuna', frame: 5 }],
      frameRate: 1,
    });

    // First-Person Magic Staff animations
    this.anims.create({
      key: 'staff_idle',
      frames: [{ key: 'staff_fp', frame: 0 }],
      frameRate: 1,
    });
    this.anims.create({
      key: 'staff_charge',
      frames: [{ key: 'staff_fp', frame: 1 }],
      frameRate: 1,
    });
    this.anims.create({
      key: 'staff_cast',
      frames: this.anims.generateFrameNumbers('staff_fp', { start: 2, end: 3 }),
      frameRate: 10,
      repeat: 0,
    });
  }
}
