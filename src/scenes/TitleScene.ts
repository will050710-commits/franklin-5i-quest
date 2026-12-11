import Phaser from 'phaser';
import { MAPS_META } from '../data/mapsMeta';
import { audioManager } from '../systems/AudioManager';
import { gameState } from '../systems/GameState';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  public create(): void {
    const { width, height } = this.scale;
    audioManager.bind(this);

    // Rich warm night-to-sunset pixel gradient backdrop
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x161024, 0x161024, 0x2d1b2e, 0x3b2226, 1);
    bg.fillRect(0, 0, width, height);

    // Subtle pixel starfield + golden firefly glow
    const stars = this.add.particles(0, 0, 'vfx', {
      frame: [1, 6],
      x: { min: 20, max: width - 20 },
      y: { min: 20, max: height - 20 },
      speedY: { min: -14, max: -4 },
      speedX: { min: -5, max: 5 },
      lifespan: { min: 3500, max: 6500 },
      scale: { start: 1.4, end: 0.2 },
      alpha: { start: 0.85, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      frequency: 170,
    });
    stars.setDepth(1);

    // Decorative pixel border frame
    const frame = this.add.graphics().setDepth(2);
    frame.lineStyle(4, 0xd4972a, 0.75);
    frame.strokeRoundedRect(24, 20, width - 48, height - 40, 10);
    frame.lineStyle(2, 0x5c3e26, 0.9);
    frame.strokeRoundedRect(32, 28, width - 64, height - 56, 6);

    // Top badge
    this.add
      .text(width / 2, 58, 'TIẾNG ANH 11 (FRIENDS GLOBAL) • UNIT 5I: CULTURE (TRANG 70)', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f5c84c',
        letterSpacing: 1,
      })
      .setOrigin(0.5)
      .setDepth(5);

    // Replay intro link (top-right)
    const introBtn = this.add.container(width - 34, 20).setDepth(6);
    const introBg = this.add
      .rectangle(-80, 0, 160, 30, 0x1e1628, 0.88)
      .setOrigin(0.5, 0)
      .setStrokeStyle(1, 0x5d3722, 1);
    const introTxt = this.add
      .text(-80, 8, '🎬 INTRO (I)', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '12px',
        color: '#f3e3c2',
      })
      .setOrigin(0.5, 0);
    const introHit = this.add
      .zone(-80, 15, 164, 32)
      .setOrigin(0.5, 0)
      .setInteractive({ useHandCursor: true });
    introHit.on('pointerover', () => {
      introTxt.setColor('#fff2be');
      introBg.setStrokeStyle(1, 0xf5c84c, 1);
    });
    introHit.on('pointerout', () => {
      introTxt.setColor('#f3e3c2');
      introBg.setStrokeStyle(1, 0x5d3722, 1);
    });
    introHit.on('pointerdown', () => {
      audioManager.playSfx('sfx_interact_chime', 0.55);
      this.scene.start('IntroScene');
    });
    introBtn.add([introBg, introTxt, introHit]);

    // Hero Title with warm shadow
    this.add
      .text(width / 2 + 4, 114, 'BENJAMIN FRANKLIN', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '50px',
        color: '#2b151c',
      })
      .setOrigin(0.5)
      .setDepth(4);
    this.add
      .text(width / 2, 110, 'BENJAMIN FRANKLIN', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '50px',
        color: '#fff2be',
      })
      .setOrigin(0.5)
      .setDepth(5);

    this.add
      .text(width / 2, 160, 'PIXEL ADVENTURE QUEST — HÀNH TRÌNH KHÁM PHÁ CUỘN GIẤY TRI THỨC', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '21px',
        color: '#f2c179',
      })
      .setOrigin(0.5)
      .setDepth(5);

    // Animated Hero Diorama (Wanderer + Chest + Floating Scroll!)
    const wanderer = this.add
      .sprite(width / 2 - 170, 224, 'wanderer', 0)
      .setScale(2.5)
      .setDepth(5);
    wanderer.play('wanderer_walk_right');

    const chest = this.add
      .sprite(width / 2 + 170, 226, 'chest', 0)
      .setScale(2.4)
      .setDepth(5);
    this.tweens.add({
      targets: chest,
      scaleX: 2.52,
      scaleY: 2.34,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const scroll = this.add
      .sprite(width / 2 + 170, 180, 'scroll', 0)
      .setScale(1.9)
      .setDepth(6);
    scroll.play('scroll_float');

    // Primary Start Button
    this.createStartButton(width / 2, 232, '▶  START QUEST (MAP 1)', () => {
      this.launchMap(1);
    });

    // Presenter Quick Map Hub Section (Ex. 1 -> Ex. 6)
    this.add
      .text(width / 2, 294, 'MAP HUB — CHỌN NHANH BÀI TẬP (PHÍM TẮT 1–6)', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#e8d6b3',
      })
      .setOrigin(0.5)
      .setDepth(5);

    const cols = 3;
    const cardW = 360;
    const cardH = 128;
    const gapX = 24;
    const gapY = 20;
    const gridW = cols * cardW + (cols - 1) * gapX;
    const startX = (width - gridW) / 2;
    const startY = 326;

    MAPS_META.forEach((meta, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / 3);
      const cx = startX + col * (cardW + gapX) + cardW / 2;
      const cy = startY + row * (cardH + gapY) + cardH / 2;
      this.createMapCard(cx, cy, cardW, cardH, meta.id);
    });

    // Footer controls guide
    this.add
      .text(
        width / 2,
        height - 46,
        'WASD / Arrows: Di chuyển   •   E / Space: Mở Rương   •   1–6: Nhảy Map   •   I: Xem lại Intro   •   F: Toàn màn hình',
        {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '17px',
          color: '#c9b79c',
        }
      )
      .setOrigin(0.5)
      .setDepth(5);

    // Keyboard shortcuts 1-6 and Enter/Space to start immediately
    this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => {
      if (ev.key >= '1' && ev.key <= '6') {
        this.launchMap(Number(ev.key));
      } else if (ev.key === 'Enter' || ev.key === ' ') {
        this.launchMap(gameState.currentMapId || 1);
      } else if (ev.key.toLowerCase() === 'i') {
        this.scene.start('IntroScene');
      } else if (ev.key.toLowerCase() === 'f') {
        if (this.scale.isFullscreen) this.scale.stopFullscreen();
        else this.scale.startFullscreen();
      }
    });
  }

  private createStartButton(
    x: number,
    y: number,
    label: string,
    onClick: () => void
  ): void {
    const btnW = 290;
    const btnH = 54;
    const container = this.add.container(x, y).setDepth(6);

    const bg = this.add.graphics();
    const drawBg = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(hover ? 0xd99b26 : 0xb8761c, 1);
      bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 8);
      bg.lineStyle(3, hover ? 0xfff3b0 : 0xf5c84c, 1);
      bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 8);
    };
    drawBg(false);

    const txt = this.add
      .text(0, 0, label, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '18px',
        color: '#1b1014',
      })
      .setOrigin(0.5);

    const hit = this.add
      .zone(0, 0, btnW, btnH)
      .setInteractive({ useHandCursor: true });

    hit.on('pointerover', () => {
      drawBg(true);
      this.tweens.add({ targets: container, scale: 1.04, duration: 90 });
    });
    hit.on('pointerout', () => {
      drawBg(false);
      this.tweens.add({ targets: container, scale: 1.0, duration: 90 });
    });
    hit.on('pointerdown', () => {
      audioManager.playSfx('sfx_interact_chime', 0.65);
      onClick();
    });

    container.add([bg, txt, hit]);
  }

  private createMapCard(
    x: number,
    y: number,
    w: number,
    h: number,
    mapId: number
  ): void {
    const meta = MAPS_META.find((m) => m.id === mapId)!;
    const opened = gameState.getMapOpenedCount(mapId);
    const total = meta.chestCount;
    const done = opened >= total;

    const container = this.add.container(x, y).setDepth(5);
    const accentNum = Phaser.Display.Color.HexStringToColor(meta.accentColor).color;

    const bg = this.add.graphics();
    const drawCard = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(hover ? 0x2c2038 : 0x1e1628, 0.96);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
      bg.lineStyle(hover ? 3 : 2, hover ? accentNum : done ? 0x62d482 : 0x73573d, 1);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
      // Left accent stripe
      bg.fillStyle(accentNum, 1);
      bg.fillRoundedRect(-w / 2 + 4, -h / 2 + 10, 6, h - 20, 3);
    };
    drawCard(false);

    const badge = this.add.text(-w / 2 + 22, -h / 2 + 12, `[${meta.id}] ${meta.exercise.toUpperCase()}`, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '14px',
      color: meta.accentColor,
    });

    const progressTxt = this.add
      .text(w / 2 - 16, -h / 2 + 13, done ? `✓ ${opened}/${total}` : `🗝 ${opened}/${total}`, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: done ? '#6ee895' : '#ffd97d',
      })
      .setOrigin(1, 0);

    const title = this.add.text(-w / 2 + 22, -h / 2 + 36, meta.titleEn, {
      fontFamily: '"Chakra Petch", "VT323", monospace',
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#fff7e6',
    });

    const subVi = this.add.text(-w / 2 + 22, -h / 2 + 64, meta.titleVi, {
      fontFamily: '"Chakra Petch", "VT323", monospace',
      fontSize: '16px',
      color: '#d9c5a3',
    });

    const desc = this.add.text(-w / 2 + 22, -h / 2 + 89, meta.shortDesc, {
      fontFamily: '"Chakra Petch", "VT323", monospace',
      fontSize: '14px',
      color: '#a89cb5',
      wordWrap: { width: w - 36 },
    });

    const hit = this.add
      .zone(0, 0, w, h)
      .setInteractive({ useHandCursor: true });

    hit.on('pointerover', () => {
      drawCard(true);
      this.tweens.add({ targets: container, y: y - 3, duration: 90 });
    });
    hit.on('pointerout', () => {
      drawCard(false);
      this.tweens.add({ targets: container, y, duration: 90 });
    });
    hit.on('pointerdown', () => {
      audioManager.playSfx('sfx_interact_chime', 0.65);
      this.launchMap(mapId);
    });

    container.add([bg, badge, progressTxt, title, subVi, desc, hit]);
  }

  private launchMap(mapId: number): void {
    gameState.currentMapId = mapId;
    this.cameras.main.fadeOut(280, 12, 8, 18);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (mapId === 6) {
        if (this.scene.isActive('UIScene')) {
          this.scene.stop('UIScene');
        }
        this.scene.start('BossScene');
      } else {
        this.scene.start('WorldScene', { mapId });
        if (!this.scene.isActive('UIScene')) {
          this.scene.launch('UIScene');
        }
      }
    });
  }
}
