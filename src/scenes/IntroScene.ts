import Phaser from 'phaser';
import {
  CinematicDirector,
  type CinematicCue,
} from '../cinematics/CinematicDirector';
import { FilmGrade } from '../cinematics/FilmGrade';
import {
  type CinematicShot,
  ShotCamera,
} from '../cinematics/ShotCamera';
import {
  buildIntroSets,
  type IntroFxHooks,
} from '../cinematics/intro/IntroSets';
import {
  ensureIntroTextures,
  type IntroSet,
} from '../cinematics/intro/IntroArt';
import { audioManager } from '../systems/AudioManager';

const INTRO_SEEN_KEY = 'unit5i.introSeen';

const SHOTS: CinematicShot[] = [
  {
    id: 'establishing',
    start: 0,
    duration: 8000,
    ease: 'inOutSine',
    chapter: 'I • ĐÊM BÃO',
    subtitle:
      'Philadelphia, 1752. Một cơn bão cuộn qua những mái nhà và ô cửa sổ của Franklin.',
    keys: [
      { at: 0, x: 212, y: 150, zoom: 1.0, rotation: 0 },
      { at: 1, x: 266, y: 144, zoom: 1.12, rotation: 0 },
    ],
  },
  {
    id: 'kite-sky',
    start: 8000,
    duration: 7000,
    ease: 'inOutCubic',
    chapter: 'II • CÁNH DIỀU',
    subtitle:
      'Trên dải lụa, chiếc chìa khóa khẽ run trong gió — vật dẫn cho tia sét đầu tiên.',
    keys: [
      { at: 0, x: 246, y: 140, zoom: 1.18, rotation: -0.012 },
      { at: 1, x: 236, y: 132, zoom: 1.3, rotation: -0.028 },
    ],
  },
  {
    id: 'workshop',
    start: 15000,
    duration: 9000,
    ease: 'inOutCubic',
    chapter: 'III • PHÒNG THÍ NGHIỆM',
    subtitle:
      'Bên ngọn nến, Franklin nối chiếc chìa khóa với cột thu lôi và chờ đợi cơn bão.',
    keys: [
      { at: 0, x: 232, y: 142, zoom: 1.02, rotation: 0 },
      { at: 1, x: 312, y: 140, zoom: 1.06, rotation: 0 },
    ],
  },
  {
    id: 'key-macro',
    start: 24000,
    duration: 6000,
    ease: 'inOutSine',
    chapter: 'IV • TIA LỬA',
    subtitle:
      'Một tia lửa xanh lóe lên. Trong khoảnh khắc ấy, một ý tưởng bắt đầu thành hình.',
    keys: [
      { at: 0, x: 244, y: 146, zoom: 1.82, rotation: 0 },
      { at: 1, x: 248, y: 146, zoom: 2.12, rotation: 0 },
    ],
  },
  {
    id: 'rooftop-run',
    start: 30000,
    duration: 8000,
    ease: 'linear',
    chapter: 'V • CUỘC CHẠY',
    subtitle:
      'Ông kéo cánh diều lên cao, chạy giữa sấm chớp để giữ dây căng trong gió.',
    keys: [
      { at: 0, x: 348, y: 150, zoom: 1.1, rotation: 0 },
      { at: 1, x: 890, y: 146, zoom: 1.12, rotation: 0 },
    ],
  },
  {
    id: 'city-above',
    start: 38000,
    duration: 8000,
    ease: 'inOutCubic',
    chapter: 'VI • THÀNH PHỐ',
    subtitle:
      'Từ trên cao, cả thành phố chìm trong ánh chớp. Cánh diều vẫn bay, chiếc chìa khóa vẫn sáng.',
    keys: [
      { at: 0, x: 240, y: 140, zoom: 0.98, rotation: 0 },
      { at: 1, x: 240, y: 164, zoom: 0.92, rotation: 0 },
    ],
  },
  {
    id: 'finale',
    start: 46000,
    duration: 6000,
    ease: 'inOutCubic',
    chapter: 'VII • CHÌA KHÓA',
    subtitle:
      'Sấm sét đánh dấu chiếc chìa khóa. Điện đã được chứng minh — và hành trình bắt đầu.',
    keys: [
      { at: 0, x: 250, y: 138, zoom: 1.0, rotation: 0 },
      { at: 0.58, x: 250, y: 134, zoom: 1.2, rotation: 0 },
      { at: 1, x: 250, y: 130, zoom: 0.94, rotation: 0 },
    ],
  },
];

const SHOT_ORIGIN_BASE = 8000;
const SHOT_ORIGIN_GAP = 5000;

export class IntroScene extends Phaser.Scene {
  private worldLayer!: Phaser.GameObjects.Container;
  private uiLayer!: Phaser.GameObjects.Container;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private sets: IntroSet[] = [];
  private shotCamera!: ShotCamera;
  private director!: CinematicDirector;
  private film!: FilmGrade;

  private rain!: Phaser.GameObjects.Particles.ParticleEmitter;
  private wind!: Phaser.GameObjects.Particles.ParticleEmitter;

  private chapterText!: Phaser.GameObjects.Text;
  private subtitleText!: Phaser.GameObjects.Text;
  private brandText!: Phaser.GameObjects.Text;
  private progressFill!: Phaser.GameObjects.Rectangle;
  private skipContainer!: Phaser.GameObjects.Container;
  private skipLabel!: Phaser.GameObjects.Text;

  private activeSet: IntroSet | null = null;
  private finished = false;
  private started = false;
  private indicators: Phaser.GameObjects.GameObject[] = [];
  private sceneTimers: Phaser.Time.TimerEvent[] = [];

  constructor() {
    super('IntroScene');
  }

  public create(): void {
    const { width, height } = this.scale;
    audioManager.bind(this);
    ensureIntroTextures(this);
    audioManager.stopBgm(400);
    this.cameras.main.setBackgroundColor('#0d0614');

    this.worldLayer = this.add.container(0, 0);
    this.sets = buildIntroSets(
      this,
      (index) => SHOT_ORIGIN_BASE + index * SHOT_ORIGIN_GAP,
      0,
      this.fxHooks(),
    );
    for (const set of this.sets) this.worldLayer.add(set.root);

    this.uiLayer = this.add.container(0, 0);

    // Weather lives in screen space so it follows every shot.
    this.rain = this.add.particles(0, 0, 'intro_rain', {
      x: { min: -40, max: width + 60 },
      y: -30,
      speedX: { min: -180, max: -120 },
      speedY: { min: 980, max: 1360 },
      lifespan: { min: 820, max: 1080 },
      scale: { start: 2.1, end: 2.1 },
      alpha: { start: 0.5, end: 0.08 },
      frequency: 14,
      quantity: 2,
      blendMode: Phaser.BlendModes.NORMAL,
    });
    this.rain.setScrollFactor(0);
    this.uiLayer.add(this.rain);

    this.wind = this.add.particles(0, 0, 'intro_wind', {
      x: { min: 0, max: width },
      y: { min: -20, max: height - 80 },
      speedX: { min: -820, max: -520 },
      speedY: { min: 30, max: 90 },
      lifespan: { min: 900, max: 1500 },
      scale: { start: 1.4, end: 0.7 },
      alpha: { start: 0.22, end: 0 },
      frequency: 240,
      quantity: 1,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.wind.setScrollFactor(0);
    this.uiLayer.add(this.wind);

    this.film = new FilmGrade(this, 9000);
    this.uiLayer.add(this.film.layer);

    this.buildOverlay(width, height);
    this.buildSkipButton(width);

    // Two cameras: world camera for the sets, UI camera for the frame.
    this.cameras.main.ignore(this.uiLayer);
    this.uiCamera = this.cameras.add(0, 0, width, height);
    this.uiCamera.ignore(this.worldLayer);

    this.shotCamera = new ShotCamera(this, 4);
    this.director = new CinematicDirector(
      this,
      SHOTS,
      this.buildCues(),
      this.shotCamera,
      {
        originOf: (_shot, index) => ({
          x: SHOT_ORIGIN_BASE + index * SHOT_ORIGIN_GAP,
          y: 0,
        }),
        onShotEnter: (shot, index) => this.enterShot(shot, index),
        onTick: (elapsed) => this.updateProgress(elapsed),
        onComplete: () => this.finish(false),
      },
    );

    this.input.keyboard?.on('keydown', this.handleKey, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', this.handleKey, this);
      this.clearTimers();
      audioManager.stopAmbience(0);
      audioManager.stopBgm(0);
      if (this.activeSet) {
        this.activeSet.exit();
        this.activeSet = null;
      }
    });

    this.film.fadeFromBlack(1300);
    this.startIntro();
  }

  // -------------------------------------------------------------------------
  // Intro lifecycle
  // -------------------------------------------------------------------------

  private startIntro(): void {
    if (this.started) return;
    this.started = true;
    audioManager.playAmbience('sfx_rain_loop', {
      volume: 0.34,
      fadeMs: 1600,
    });
    audioManager.playAmbience('sfx_wind_loop', {
      volume: 0.22,
      fadeMs: 1800,
    });
    this.director.start();
  }

  private finish(skipped: boolean): void {
    if (this.finished) return;
    this.finished = true;
    this.director?.stop();
    this.clearTimers();
    this.markSeen();

    audioManager.stopAmbience(skipped ? 250 : 600);
    audioManager.stopBgm(skipped ? 250 : 600);

    const fadeMs = skipped ? 320 : 820;
    this.film.fadeTo(1, fadeMs).then(() => {
      this.scene.start('TitleScene');
    });
  }

  private markSeen(): void {
    try {
      globalThis.localStorage?.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // Storage can be unavailable; the intro will simply auto-play again.
    }
  }

  private handleKey(ev: KeyboardEvent): void {
    if (ev.key === 'Escape' || ev.key === ' ' || ev.key === 'Enter') {
      ev.preventDefault();
      this.finish(true);
    }
  }

  // -------------------------------------------------------------------------
  // Shot entry
  // -------------------------------------------------------------------------

  private enterShot(shot: CinematicShot, index: number): void {
    if (this.finished) return;

    if (this.activeSet && this.activeSet !== this.sets[index]) {
      this.activeSet.exit();
    }
    this.activeSet = this.sets[index];
    this.activeSet.enter();

    this.chapterText.setText(shot.chapter ?? '');
    this.subtitleText.setText(shot.subtitle ?? '');
    this.subtitleText.setAlpha(0);
    this.tweens.add({
      targets: this.subtitleText,
      alpha: 1,
      duration: 420,
      ease: 'Sine.easeOut',
    });

    // Weather levels per location.
    if (index === 2 || index === 3) {
      this.rain.stop();
      this.wind.setFrequency(420);
    } else {
      if (!this.rain.emitting) this.rain.start();
      this.rain.setFrequency(index === 6 ? 9 : index === 5 ? 11 : 13);
      this.wind.setFrequency(index === 6 ? 180 : 250);
    }

    // Colour grade shifts with the location.
    if (index === 2 || index === 3) {
      this.film.setTint(0xf5c84c, 0.045);
    } else if (index === 6) {
      this.film.setTint(0x5ee6ff, 0.035);
    } else {
      this.film.setTint(0x2b5c6e, 0.055);
    }

    // Music arc: storm silence -> workshop theme -> adventure theme.
    if (index === 2) {
      audioManager.playBgm('bgm_lab', {
        volume: 0.52,
        fadeMs: 1800,
        loop: true,
      });
    } else if (index === 4) {
      audioManager.playBgm('bgm_adventure', {
        volume: 0.68,
        fadeMs: 1300,
        loop: true,
      });
      this.film.flash(0xf2f7ff, 0.16, 110);
    } else if (index === 6) {
      audioManager.duckBgm(true, 900);
      this.film.flash(0xf2f7ff, 0.24, 130);
    }

    if (index === 3) {
      this.schedule(2850, () => this.showEyeCutIn());
    }
    if (index === 6) {
      this.schedule(3400, () => this.showTitleCard());
    }
  }

  private buildCues(): CinematicCue[] {
    return [
      {
        at: 700,
        run: () =>
          audioManager.playSfx('sfx_thunder', {
            volume: 0.44,
            rate: 0.86,
            bus: 'sfx',
            variation: false,
          }),
      },
      {
        at: 45500,
        run: () =>
          audioManager.playSfx('sfx_staff_charge', {
            volume: 0.18,
            rate: 0.7,
            bus: 'sfx',
            variation: false,
          }),
      },
    ];
  }

  private fxHooks(): IntroFxHooks {
    return {
      flash: (color = 0xf2f7ff, alpha = 0.6, durationMs = 160) =>
        this.film.flash(color, alpha, durationMs),
      shake: (durationMs, intensity) =>
        this.cameras.main.shake(durationMs, intensity, true),
      thunder: (volume = 0.6, pitch = 0.94) =>
        audioManager.playSfx('sfx_thunder', {
          volume,
          rate: pitch,
          bus: 'sfx',
          variation: false,
          cooldownMs: 120,
        }),
    };
  }

  // -------------------------------------------------------------------------
  // Overlay: letterbox, chapter, subtitle, progress, skip
  // -------------------------------------------------------------------------

  private buildOverlay(width: number, height: number): void {
    const bar = 64;
    const top = this.add
      .rectangle(0, 0, width, bar, 0x0d0614, 0.94)
      .setOrigin(0, 0)
      .setScrollFactor(0);
    const bottom = this.add
      .rectangle(0, height, width, bar, 0x0d0614, 0.94)
      .setOrigin(0, 1)
      .setScrollFactor(0);
    top.setScale(1, 0);
    bottom.setScale(1, 0);
    this.tweens.add({
      targets: [top, bottom],
      scaleY: 1,
      duration: 620,
      delay: 180,
      ease: 'Cubic.easeOut',
    });

    const hairlines = this.add.graphics().setScrollFactor(0);
    hairlines.lineStyle(1, 0xf5c84c, 0.3);
    hairlines.lineBetween(0, bar + 1, width, bar + 1);
    hairlines.lineBetween(0, height - bar - 1, width, height - bar - 1);

    this.progressFill = this.add
      .rectangle(0, bar, width, 2, 0xf5c84c, 0.7)
      .setOrigin(0, 0)
      .setScrollFactor(0);
    this.progressFill.setScale(0, 1);

    this.chapterText = this.add
      .text(34, 25, '', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '13px',
        color: '#f5c84c',
        letterSpacing: 2,
      })
      .setScrollFactor(0);

    this.brandText = this.add
      .text(width / 2, 27, 'A BENJAMIN FRANKLIN STORY', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#c9b79c',
        letterSpacing: 4,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0);

    const captionLabel = this.add
      .text(width / 2, height - 50, 'PHILADELPHIA • 1752', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '11px',
        color: '#f5c84c',
        letterSpacing: 3,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0);

    this.subtitleText = this.add
      .text(width / 2, height - 28, '', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f3e3c2',
        align: 'center',
        wordWrap: { width: 1000 },
        shadow: { offsetX: 1, offsetY: 1, color: '#0d0614', blur: 0, fill: true },
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0);

    for (const item of [
      top,
      bottom,
      hairlines,
      this.progressFill,
      this.chapterText,
      this.brandText,
      captionLabel,
      this.subtitleText,
    ]) {
      this.uiLayer.add(item);
    }

    this.tweens.add({
      targets: [this.chapterText, this.brandText, captionLabel, this.subtitleText],
      alpha: { from: 0, to: 1 },
      duration: 700,
      delay: 700,
      ease: 'Sine.easeOut',
    });
  }

  private buildSkipButton(width: number): void {
    this.skipContainer = this.add
      .container(width - 30, 18)
      .setScrollFactor(0);

    const bg = this.add
      .rectangle(-88, 2, 176, 30, 0x0d0614, 0.45)
      .setOrigin(0.5, 0)
      .setStrokeStyle(1, 0x5d3722, 1);
    this.skipLabel = this.add
      .text(-88, 9, 'BỎ QUA  ▸  ESC', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '12px',
        color: '#f3e3c2',
      })
      .setOrigin(0.5, 0);

    const hit = this.add
      .zone(-88, 17, 180, 32)
      .setOrigin(0.5, 0)
      .setInteractive({ useHandCursor: true });

    hit.on('pointerover', () => {
      this.skipLabel.setColor('#fff2be');
      bg.setStrokeStyle(1, 0xf5c84c, 1);
    });
    hit.on('pointerout', () => {
      this.skipLabel.setColor('#f3e3c2');
      bg.setStrokeStyle(1, 0x5d3722, 1);
    });
    hit.on('pointerdown', () => this.finish(true));

    this.skipContainer.add([bg, this.skipLabel, hit]);
    this.uiLayer.add(this.skipContainer);
  }

  private updateProgress(elapsed: number): void {
    if (!this.director) return;
    const t = Phaser.Math.Clamp(elapsed / this.director.total, 0, 1);
    this.progressFill.setScale(t, 1);
  }

  // -------------------------------------------------------------------------
  // Shot 4 insert: Franklin's eye (screen-space cut-in)
  // -------------------------------------------------------------------------

  private showEyeCutIn(): void {
    if (this.finished || !this.scene.isActive()) return;
    const { width } = this.scale;

    const panel = this.add
      .container(width + 260, 336)
      .setScrollFactor(0)
      .setAlpha(0.98);
    this.indicators.push(panel);

    const frame = this.add.graphics();
    frame.fillStyle(0x0d0614, 0.94);
    frame.fillRoundedRect(-210, -142, 420, 284, 14);
    frame.lineStyle(3, 0xf5c84c, 0.9);
    frame.strokeRoundedRect(-210, -142, 420, 284, 14);
    frame.lineStyle(1, 0x5a3080, 1);
    frame.strokeRoundedRect(-201, -133, 402, 266, 10);

    const eye = this.add.graphics();
    // Almond eye white.
    eye.fillStyle(0xf3e3c2, 1);
    eye.beginPath();
    eye.moveTo(-132, -6);
    eye.lineTo(-64, -44);
    eye.lineTo(0, -52);
    eye.lineTo(64, -44);
    eye.lineTo(132, -6);
    eye.lineTo(64, 30);
    eye.lineTo(0, 38);
    eye.lineTo(-64, 30);
    eye.closePath();
    eye.fillPath();
    // Lids.
    eye.lineStyle(3, 0x5d3722, 1);
    eye.lineBetween(-132, -6, -64, -44);
    eye.lineBetween(-64, -44, 0, -52);
    eye.lineBetween(0, -52, 64, -44);
    eye.lineBetween(64, -44, 132, -6);
    eye.lineStyle(2, 0xb82c38, 0.65);
    eye.lineBetween(-124, 2, -60, 33);
    eye.lineBetween(-60, 33, 0, 40);
    eye.lineBetween(0, 40, 60, 33);
    eye.lineBetween(60, 33, 124, 2);

    const iris = this.add.container(2, -5);
    const irisG = this.add.graphics();
    irisG.fillStyle(0x2b5c6e, 1);
    irisG.fillCircle(0, 0, 27);
    irisG.lineStyle(2, 0x5ee6ff, 0.75);
    irisG.strokeCircle(0, 0, 27);
    irisG.fillStyle(0x5ee6ff, 0.65);
    irisG.fillCircle(0, 0, 21);
    irisG.fillStyle(0x0d0614, 1);
    irisG.fillCircle(0, 0, 10);
    irisG.fillStyle(0xfffdf5, 0.9);
    irisG.fillCircle(-7, -9, 5);
    irisG.fillStyle(0xf5c84c, 0.9);
    irisG.fillRect(6, 7, 3, 3);
    iris.add(irisG);
    iris.setScale(0.72);

    const label = this.add
      .text(-186, 106, 'FRANKLIN • Ý TƯỞNG', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '11px',
        color: '#f5c84c',
        letterSpacing: 2,
      })
      .setOrigin(0, 0);
    const note = this.add
      .text(186, 106, '1752', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '11px',
        color: '#5ee6ff',
      })
      .setOrigin(1, 0);

    panel.add([frame, eye, iris, label, note]);
    this.uiLayer.add(panel);

    this.tweens.add({
      targets: panel,
      x: width - 246,
      duration: 340,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: iris,
      scale: 1.06,
      duration: 900,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: 1,
    });
    this.tweens.add({
      targets: panel,
      alpha: 0,
      delay: 2350,
      duration: 320,
      onComplete: () => {
        panel.destroy(true);
        this.indicators = this.indicators.filter((item) => item !== panel);
      },
    });
  }

  // -------------------------------------------------------------------------
  // Shot 7 insert: title card
  // -------------------------------------------------------------------------

  private showTitleCard(): void {
    if (this.finished || !this.scene.isActive()) return;
    const { width, height } = this.scale;

    const card = this.add
      .container(width / 2, height / 2 - 24)
      .setScrollFactor(0)
      .setAlpha(0)
      .setScale(0.96);
    this.indicators.push(card);

    const glow = this.add
      .image(0, -8, 'intro_glow')
      .setDisplaySize(940, 320)
      .setTint(0xf5c84c)
      .setAlpha(0.18)
      .setBlendMode(Phaser.BlendModes.ADD);

    const ruleTop = this.add.rectangle(0, -78, 520, 2, 0xf5c84c, 0.75);
    const title = this.add
      .text(0, -34, 'BENJAMIN FRANKLIN', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '56px',
        color: '#fff2be',
        stroke: '#2b151c',
        strokeThickness: 8,
      })
      .setOrigin(0.5);
    const sub = this.add
      .text(0, 28, 'PIXEL ADVENTURE QUEST', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '21px',
        color: '#f5c84c',
        letterSpacing: 3,
      })
      .setOrigin(0.5);
    const unit = this.add
      .text(0, 64, 'UNIT 5I — CULTURE • TIẾNG ANH 11', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#8ef4ff',
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    const ruleBottom = this.add.rectangle(0, 94, 520, 2, 0xf5c84c, 0.75);

    card.add([glow, ruleTop, title, sub, unit, ruleBottom]);
    this.uiLayer.add(card);

    this.tweens.add({
      targets: card,
      alpha: 1,
      scale: 1,
      duration: 700,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: glow,
      alpha: { from: 0.12, to: 0.3 },
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  private schedule(ms: number, fn: () => void): void {
    this.sceneTimers.push(
      this.time.delayedCall(ms, () => {
        if (!this.finished) fn();
      }),
    );
  }

  private clearTimers(): void {
    for (const timer of this.sceneTimers) timer.remove(false);
    this.sceneTimers = [];
  }
}
