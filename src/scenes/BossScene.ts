import Phaser from 'phaser';
import bossQuestionsRaw from '../data/boss_questions.json';
import { MAPS_META } from '../data/mapsMeta';
import { audioManager } from '../systems/AudioManager';
import { gameState } from '../systems/GameState';
import { PixelFX } from '../systems/PixelFX';
import type { BossQuestion } from '../types';

const BOSS_QUESTIONS = bossQuestionsRaw as BossQuestion[];
const MAX_ROUND_SECONDS = 30;
const MAX_PLAYER_HEARTS = 3; // Failing < 3/5 questions means 3 mistakes -> 0 Hearts -> Undertale Fail!
const PASS_THRESHOLD = 3;
const ENABLE_GUARD_QTE = true;
const GUARD_WINDOW_MS = 550;
const PHASE2_HP = 250;

type BossPhase = 'INTRO' | 'QUESTION' | 'ANIMATING' | 'RESULT_WAIT' | 'VICTORY' | 'FAIL';

export class BossScene extends Phaser.Scene {
  private phase: BossPhase = 'INTRO';
  private pixelFX!: PixelFX;

  // Arena & Boss & 1st-Person Staff visuals
  private bossSprite!: Phaser.GameObjects.Sprite;
  private bossAura!: Phaser.GameObjects.Image;
  private bossBaseX = 640;
  private bossBaseY = 236;
  private staffSprite!: Phaser.GameObjects.Sprite;
  private staffBaseX = 1110;
  private staffBaseY = 580;
  private staffSwayTween?: Phaser.Tweens.Tween;

  // Top & Left HUD
  private bossHpFill!: Phaser.GameObjects.Graphics;
  private bossHpLag!: Phaser.GameObjects.Graphics;
  private bossHpText!: Phaser.GameObjects.Text;
  private stormFlash!: Phaser.GameObjects.Rectangle;
  private roundOrbs: Phaser.GameObjects.Graphics[] = [];
  private roundOrbLabels: Phaser.GameObjects.Text[] = [];
  private heartSprites: Phaser.GameObjects.Image[] = [];
  private kpHudText!: Phaser.GameObjects.Text;
  private muteBtnLabel!: Phaser.GameObjects.Text;

  // Cinematic letterbox bars & cut-in
  private topBar!: Phaser.GameObjects.Rectangle;
  private botBar!: Phaser.GameObjects.Rectangle;
  private introSkipped = false;

  // Quiz Panel & 30s Timer
  private quizContainer!: Phaser.GameObjects.Container;
  private timerBarFill!: Phaser.GameObjects.Graphics;
  private timerText!: Phaser.GameObjects.Text;
  private pauseBtnLabel!: Phaser.GameObjects.Text;
  private timerPaused = false;
  private timeLeft = MAX_ROUND_SECONDS;
  private lastWholeSecond = MAX_ROUND_SECONDS;

  // Short-answer DOM overlay input
  private domInput: HTMLInputElement | null = null;

  // Combat Run State
  private currentRoundIdx = 0;
  private bossHp = 500;
  private bossLagHp = 500;
  private playerHearts = MAX_PLAYER_HEARTS;
  private correctCount = 0;
  private wrongCount = 0;
  private sessionKP = 0;
  private roundResults: Array<'pending' | 'hit' | 'miss'> = [
    'pending',
    'pending',
    'pending',
    'pending',
    'pending',
  ];

  // Modals / Overlays
  private hubOverlay: Phaser.GameObjects.Container | null = null;
  private feedbackContainer: Phaser.GameObjects.Container | null = null;
  private onContinueCallback: (() => void) | null = null;

  // Boss juice / Phase 2 / Guard QTE
  private phase2Active = false;
  private bossFloatTween?: Phaser.Tweens.Tween;
  private guardActive = false;
  private guardContainer: Phaser.GameObjects.Container | null = null;
  private guardResolve: ((guarded: boolean) => void) | null = null;
  private guardTimer?: Phaser.Time.TimerEvent;
  private guardBarTween?: Phaser.Tweens.Tween;

  // Undertale Fail State
  private typewriterTimer?: Phaser.Time.TimerEvent;
  private lightningEvent?: Phaser.Time.TimerEvent;

  constructor() {
    super('BossScene');
  }

  public init(): void {
    gameState.currentMapId = 6;
    this.phase = 'INTRO';
    this.introSkipped = false;
    this.currentRoundIdx = 0;
    this.bossHp = 500;
    this.bossLagHp = 500;
    this.playerHearts = MAX_PLAYER_HEARTS;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.sessionKP = 0;
    this.timerPaused = false;
    this.timeLeft = MAX_ROUND_SECONDS;
    this.lastWholeSecond = MAX_ROUND_SECONDS;
    this.roundResults = ['pending', 'pending', 'pending', 'pending', 'pending'];
    this.onContinueCallback = null;
    this.phase2Active = false;
    this.bossFloatTween = undefined;
    this.guardActive = false;
    this.guardResolve = null;
    this.guardContainer = null;
    this.guardTimer = undefined;
    this.guardBarTween = undefined;
  }

  public create(): void {
    audioManager.bind(this);
    audioManager.playBgm('bgm_boss');

    this.buildFirstPersonArena();
    this.buildBossAndStaff();
    this.buildCombatHUD();
    this.buildLetterbox();

    // Procedural PixelFX renderer (inspired by patch-gg/pixelfx & spritefx)
    this.pixelFX = new PixelFX(this, 850);

    // Global keyboard handler
    this.input.keyboard?.on('keydown', this.handleKeyDown, this);
    this.scale.on('resize', this.repositionDomInput, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.removeDomInput();
      this.typewriterTimer?.remove(false);
      this.lightningEvent?.remove(false);
      this.guardTimer?.remove(false);
      this.guardBarTween?.stop();
      this.guardBarTween = undefined;
      this.guardContainer?.destroy();
      this.guardContainer = null;
      this.guardResolve = null;
      this.guardActive = false;
      this.tweens.timeScale = 1;
      this.anims.globalTimeScale = 1;
      this.input.keyboard?.off('keydown', this.handleKeyDown, this);
      this.scale.off('resize', this.repositionDomInput, this);
    });

    this.cameras.main.fadeIn(350, 12, 6, 18);
    this.playMultiAngleBossIntro();
  }

  // ===========================================================================
  // 1. FIRST-PERSON SUMMIT ARENA BACKDROP
  // ===========================================================================
  private buildFirstPersonArena(): void {
    const { width, height } = this.scale;

    // Stormy Golden-Crimson Sunset Sky Gradient
    const sky = this.add.graphics().setDepth(0);
    sky.fillGradientStyle(0x12061e, 0x12061e, 0x451536, 0x6b2638, 1);
    sky.fillRect(0, 0, width, 360);
    sky.fillGradientStyle(0x6b2638, 0x6b2638, 0xd46a3c, 0xbf5236, 1);
    sky.fillRect(0, 220, width, 150);

    // Distant Jagged Mountain Horizon Silhouette
    const mtn = this.add.graphics().setDepth(2);
    mtn.fillStyle(0x1f0c29, 1);
    mtn.fillPoints(
      [
        new Phaser.Geom.Point(0, 360),
        new Phaser.Geom.Point(120, 265),
        new Phaser.Geom.Point(260, 325),
        new Phaser.Geom.Point(410, 238),
        new Phaser.Geom.Point(560, 310),
        new Phaser.Geom.Point(640, 275),
        new Phaser.Geom.Point(750, 312),
        new Phaser.Geom.Point(900, 232),
        new Phaser.Geom.Point(1070, 315),
        new Phaser.Geom.Point(1190, 260),
        new Phaser.Geom.Point(1280, 360),
      ],
      true
    );

    // Perspective Stone Summit Floor receding toward the Boss!
    const floor = this.add.graphics().setDepth(4);
    floor.fillGradientStyle(0x2d1b2e, 0x2d1b2e, 0x180e1d, 0x120916, 1);
    floor.fillRect(0, 348, width, height - 348);

    // Perspective sandstone grid lines & glowing royal red-gold ceremonial runner
    floor.lineStyle(2, 0x6e4738, 0.55);
    for (let i = -8; i <= 8; i++) {
      const topX = width / 2 + i * 44;
      const botX = width / 2 + i * 195;
      floor.lineBetween(topX, 348, botX, height);
    }
    for (let row = 0; row < 7; row++) {
      const t = Math.pow(row / 6, 1.65);
      const y = 348 + t * (height - 348);
      floor.lineBetween(0, y, width, y);
    }

    // Perspective Red & Gold Runner leading directly to Lord Fortuna
    floor.fillStyle(0x7a1c28, 0.72);
    floor.fillPoints(
      [
        new Phaser.Geom.Point(width / 2 - 90, 348),
        new Phaser.Geom.Point(width / 2 + 90, 348),
        new Phaser.Geom.Point(width / 2 + 270, height),
        new Phaser.Geom.Point(width / 2 - 270, height),
      ],
      true
    );
    floor.lineStyle(4, 0xd99b26, 0.85);
    floor.lineBetween(width / 2 - 90, 348, width / 2 - 270, height);
    floor.lineBetween(width / 2 + 90, 348, width / 2 + 270, height);

    // Flanking Stone Pillars & Flaming Braziers in perspective
    const pillars = this.add.graphics().setDepth(6);
    for (const side of [-1, 1]) {
      const px = width / 2 + side * 380;
      pillars.fillStyle(0x3a2433, 1);
      pillars.fillRect(px - 26, 110, 52, 260);
      pillars.lineStyle(3, 0x140a18, 1);
      pillars.strokeRect(px - 26, 110, 52, 260);
      pillars.fillStyle(0xc99655, 0.3);
      pillars.fillRect(px - 14, 120, 10, 240);

      // Brazier flame glow
      const glow = this.add
        .image(px, 110, 'vfx', 0)
        .setDepth(7)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xff9f38)
        .setScale(5.5)
        .setAlpha(0.5);
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.35, to: 0.65 },
        scale: { from: 5.0, to: 6.2 },
        duration: 850,
        yoyo: true,
        repeat: -1,
      });
    }

    // Atmospheric rising storm embers
    const embers = this.add.particles(0, 0, 'vfx', {
      frame: [1, 6],
      x: { min: 40, max: width - 40 },
      y: height + 10,
      speedY: { min: -55, max: -22 },
      speedX: { min: -16, max: 16 },
      lifespan: { min: 3500, max: 6500 },
      scale: { start: 1.5, end: 0.3 },
      alpha: { start: 0.8, end: 0 },
      tint: [0xffd97d, 0xff6b7a, 0x9e6bff],
      blendMode: Phaser.BlendModes.ADD,
      frequency: 140,
    });
    embers.setDepth(8);

    // Periodic distant background storm lightning flash!
    this.stormFlash = this.add
      .rectangle(width / 2, 180, width, 360, 0xf2f7ff, 0)
      .setDepth(3);
    this.lightningEvent = this.time.addEvent({
      delay: 7200,
      loop: true,
      callback: () => this.triggerStormFlash(),
    });
  }

  private triggerStormFlash(): void {
    if (this.phase === 'FAIL') return;
    this.tweens.chain({
      targets: this.stormFlash,
      tweens: [
        { alpha: 0.32, duration: 50 },
        { alpha: 0.04, duration: 60 },
        { alpha: 0.22, duration: 50 },
        { alpha: 0, duration: 220 },
      ],
    });
  }

  private buildBossAndStaff(): void {
    // Boss Arcane Aura
    this.bossAura = this.add
      .image(this.bossBaseX, this.bossBaseY, 'vfx', 0)
      .setDepth(18)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0x9b4dff)
      .setScale(16)
      .setAlpha(0.42);

    this.tweens.add({
      targets: this.bossAura,
      scale: { from: 15, to: 18 },
      alpha: { from: 0.32, to: 0.52 },
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // LORD FORTUNA Boss Sprite (128x128 scaled 2.4x = 307x307 crisp pixel art!)
    this.bossSprite = this.add
      .sprite(this.bossBaseX, this.bossBaseY - 120, 'boss_fortuna', 0)
      .setScale(2.35)
      .setDepth(20)
      .setAlpha(0);
    this.bossSprite.play('boss_idle');

    // First-Person Magic Lightning Staff in bottom-right foreground!
    this.staffSprite = this.add
      .sprite(this.staffBaseX + 80, this.staffBaseY + 240, 'staff_fp', 0)
      .setScale(2.55)
      .setDepth(45);
    this.staffSprite.play('staff_idle');
  }

  private startStaffIdleSway(): void {
    this.staffSwayTween?.stop();
    this.staffSprite.setPosition(this.staffBaseX, this.staffBaseY);
    this.staffSwayTween = this.tweens.add({
      targets: this.staffSprite,
      y: this.staffBaseY + 10,
      x: this.staffBaseX - 6,
      duration: 1350,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ===========================================================================
  // 2. COMBAT HUD (BOSS HP, 5 ROUND ORBS, PLAYER 3 SOUL HEARTS, PRESENTER BAR)
  // ===========================================================================
  private buildCombatHUD(): void {
    const { width } = this.scale;

    // --- TOP-CENTER BOSS HEALTH BAR ---
    const barW = 460;
    const barX = width / 2 - barW / 2;
    const barY = 48;

    this.add
      .text(width / 2, 22, 'LORD FORTUNA — PHANTOM OF BLIND LUCK (EXERCISE 6)', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '15px',
        color: '#ff9ca8',
      })
      .setOrigin(0.5)
      .setDepth(50);

    const hpFrame = this.add.graphics().setDepth(50);
    hpFrame.fillStyle(0x160a1c, 0.94);
    hpFrame.fillRoundedRect(barX - 4, barY - 4, barW + 8, 28, 6);
    hpFrame.lineStyle(2, 0xd99b26, 1);
    hpFrame.strokeRoundedRect(barX - 4, barY - 4, barW + 8, 28, 6);

    this.bossHpLag = this.add.graphics().setDepth(51);
    this.bossHpFill = this.add.graphics().setDepth(52);
    this.bossHpText = this.add
      .text(width / 2, barY + 10, '500 / 500 HP', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '12px',
        color: '#fff8e3',
      })
      .setOrigin(0.5)
      .setDepth(53);

    this.redrawBossHpBar();

    // --- 5 ROUND PROGRESS ORBS (PASS >= 3/5!) ---
    this.roundOrbs = [];
    this.roundOrbLabels = [];
    const orbStartX = width / 2 - 120;
    for (let i = 0; i < 5; i++) {
      const ox = orbStartX + i * 60;
      const oy = 96;
      const g = this.add.graphics().setDepth(52);
      const lbl = this.add
        .text(ox, oy, `${i + 1}`, {
          fontFamily: '"Silkscreen", monospace',
          fontSize: '12px',
          color: '#d9c6b0',
        })
        .setOrigin(0.5)
        .setDepth(53);
      this.roundOrbs.push(g);
      this.roundOrbLabels.push(lbl);
    }
    this.add
      .text(width / 2, 121, 'Cần đúng ≥ 3/5 câu để đánh bại Boss (< 3/5 = FAIL!)', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f2c179',
      })
      .setOrigin(0.5)
      .setDepth(52);
    this.redrawRoundOrbs();

    // --- TOP-LEFT PLAYER SOUL HEARTS (3 HEARTS) ---
    const leftHud = this.add
      .nineslice(16, 14, 'hud_frame', 0, 260, 74, 14, 14, 14, 14)
      .setOrigin(0, 0)
      .setDepth(50);
    leftHud.setAlpha(0.95);

    this.add
      .text(30, 22, 'WANDERER SOUL HP', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '12px',
        color: '#ff8a96',
      })
      .setDepth(51);

    this.heartSprites = [];
    for (let i = 0; i < MAX_PLAYER_HEARTS; i++) {
      const h = this.add
        .image(50 + i * 48, 60, 'soul_heart', 0)
        .setScale(1.15)
        .setDepth(52);
      this.heartSprites.push(h);
    }

    // --- TOP-RIGHT KP & PRESENTER CONTROLS ---
    this.add
      .nineslice(width - 16, 14, 'hud_frame', 0, 355, 74, 14, 14, 14, 14)
      .setOrigin(1, 0)
      .setDepth(50);

    this.add
      .text(width - 354, 22, 'KNOWLEDGE POINTS', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '11px',
        color: '#c9b290',
      })
      .setDepth(51);

    this.kpHudText = this.add
      .text(width - 354, 42, `${gameState.totalKP} KP`, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '21px',
        color: '#ffe169',
      })
      .setDepth(51);

    this.createMiniBtn(width - 148, 51, 56, 36, 'HUB', () => this.toggleHubOverlay());
    this.muteBtnLabel = this.createMiniBtn(
      width - 86,
      51,
      56,
      36,
      gameState.isMuted ? 'MUTE' : 'SFX',
      () => {
        const m = audioManager.toggleMute();
        this.muteBtnLabel.setText(m ? 'MUTE' : 'SFX');
        this.muteBtnLabel.setColor(m ? '#ff8b8b' : '#fff3c4');
      }
    );
    this.createMiniBtn(width - 34, 51, 34, 36, '⛶', () => {
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
    });

    // Quiz Container (positioned in lower-center leaving room on right for 1st-Person Staff!)
    this.quizContainer = this.add.container(520, 535).setDepth(60).setAlpha(0);
  }

  private buildLetterbox(): void {
    const { width, height } = this.scale;
    const barH = Math.round(height * 0.12);
    this.topBar = this.add
      .rectangle(width / 2, barH / 2, width, barH, 0x07040b, 1)
      .setDepth(900);
    this.botBar = this.add
      .rectangle(width / 2, height - barH / 2, width, barH, 0x07040b, 1)
      .setDepth(900);
  }

  private redrawBossHpBar(): void {
    const barW = 460;
    const barX = this.scale.width / 2 - barW / 2;
    const barY = 48;

    this.bossHpLag.clear();
    const lagRatio = Phaser.Math.Clamp(this.bossLagHp / 500, 0, 1);
    if (lagRatio > 0) {
      this.bossHpLag.fillStyle(0xffd966, 0.9);
      this.bossHpLag.fillRoundedRect(barX, barY, barW * lagRatio, 20, 4);
    }

    this.bossHpFill.clear();
    const ratio = Phaser.Math.Clamp(this.bossHp / 500, 0, 1);
    if (ratio > 0) {
      this.bossHpFill.fillGradientStyle(0xe02845, 0xb81a38, 0xa11530, 0x7d1026, 1);
      this.bossHpFill.fillRoundedRect(barX, barY, barW * ratio, 20, 4);
    }

    // 5 segment tick dividers
    this.bossHpFill.lineStyle(2, 0x160a1c, 0.75);
    for (let i = 1; i < 5; i++) {
      const tx = barX + (barW * i) / 5;
      this.bossHpFill.lineBetween(tx, barY, tx, barY + 20);
    }

    this.bossHpText.setText(`${Math.max(0, Math.round(this.bossHp))} / 500 HP`);
  }

  private redrawRoundOrbs(): void {
    const startX = this.scale.width / 2 - 120;
    for (let i = 0; i < 5; i++) {
      const ox = startX + i * 60;
      const oy = 96;
      const g = this.roundOrbs[i];
      const lbl = this.roundOrbLabels[i];
      const st = this.roundResults[i];
      const isCurrent = i === this.currentRoundIdx && this.phase === 'QUESTION';

      g.clear();
      const fill = st === 'hit' ? 0x2e8555 : st === 'miss' ? 0xa82032 : isCurrent ? 0x4d3418 : 0x1c1226;
      const stroke = st === 'hit' ? 0x8ef0b0 : st === 'miss' ? 0xff7082 : isCurrent ? 0xffe169 : 0x5d4770;
      g.fillStyle(fill, 1);
      g.fillCircle(ox, oy, 15);
      g.lineStyle(isCurrent ? 3 : 2, stroke, 1);
      g.strokeCircle(ox, oy, 15);

      lbl.setText(st === 'hit' ? '✓' : st === 'miss' ? '✕' : `${i + 1}`);
      lbl.setColor(st === 'hit' ? '#d9ffe6' : st === 'miss' ? '#ffd6dc' : isCurrent ? '#fff4a8' : '#b8a8c7');
    }
  }

  private redrawHearts(): void {
    for (let i = 0; i < MAX_PLAYER_HEARTS; i++) {
      const h = this.heartSprites[i];
      if (i < this.playerHearts) {
        h.setFrame(0).setTint(0xffffff).setAlpha(1);
      } else {
        h.setFrame(1).setTint(0x47333c).setAlpha(0.5);
      }
    }
  }

  // ===========================================================================
  // 3. MULTI-ANGLE CINEMATIC BOSS INTRO CUTSCENE (~3.0s)
  // ===========================================================================
  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.time.delayedCall(ms, () => resolve());
    });
  }

  private async playMultiAngleBossIntro(): Promise<void> {
    const { width, height } = this.scale;
    const barH = Math.round(height * 0.12);

    // Discrete skip hint during intro
    const skipHint = this.add
      .text(width - 28, height - barH / 2, '[SPACE] SKIP INTRO ⏭', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '13px',
        color: '#c9b290',
      })
      .setOrigin(1, 0.5)
      .setDepth(920)
      .setInteractive({ useHandCursor: true });
    skipHint.on('pointerdown', () => {
      this.introSkipped = true;
    });

    // Angle 1: Boss descends from storm clouds into Summit Arena!
    this.tweens.add({
      targets: this.bossSprite,
      y: this.bossBaseY,
      alpha: 1,
      duration: 750,
      ease: 'Cubic.easeOut',
    });
    this.cameras.main.setZoom(1.12);
    this.tweens.add({
      targets: this.cameras.main,
      zoom: 1.0,
      duration: 800,
      ease: 'Cubic.easeOut',
    });
    audioManager.playSfx('sfx_thunder', 0.55);
    await this.wait(720);

    if (!this.introSkipped) {
      // Angle 2: Boss Low-Angle Eye Ignition Cut-In!
      const bossCutin = this.spawnCutin(2, 'LORD FORTUNA: "LUCK ALONE RULES THIS SUMMIT!"', '#ff6b7a', 'left');
      this.cameras.main.shake(220, 0.004);
      await this.wait(950);
      this.destroyCutin(bossCutin);
    }

    if (!this.introSkipped) {
      // Angle 3: Hero POV Weapon Draw — First-Person Magic Lightning Staff rises!
      const heroCutin = this.spawnCutin(1, 'WANDERER: "HARD WORK IS THE MOTHER OF GOOD LUCK!"', '#5ee6ff', 'right');
      audioManager.playSfx('sfx_staff_charge', 0.72);
      this.tweens.add({
        targets: this.staffSprite,
        x: this.staffBaseX,
        y: this.staffBaseY,
        duration: 520,
        ease: 'Back.easeOut',
      });
      this.pixelFX.playRuneConverge(this.staffBaseX - 55, this.staffBaseY - 125, '#5ee6ff', 0.45);
      await this.wait(900);
      this.destroyCutin(heroCutin);
    } else {
      this.staffSprite.setPosition(this.staffBaseX, this.staffBaseY);
    }

    skipHint.destroy();

    // Angle 4: Anime Impact Frame Splash -> Combat Start!
    audioManager.playSfx('sfx_chest_burst', 0.7);
    await this.pixelFX.playImpactFrame(this.bossBaseX, this.bossBaseY, '#14081f', '#fff3c4');

    // Retract letterbox bars
    this.tweens.add({ targets: this.topBar, y: -barH / 2, duration: 300, ease: 'Cubic.easeIn' });
    this.tweens.add({ targets: this.botBar, y: height + barH / 2, duration: 300, ease: 'Cubic.easeIn' });

    // Start Boss float & Staff idle sway
    this.bossFloatTween = this.tweens.add({
      targets: this.bossSprite,
      y: this.bossBaseY - 12,
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.startStaffIdleSway();

    // Begin Round 1!
    this.startRound(0);
  }

  private spawnCutin(
    frame: number,
    caption: string,
    accentHex: string,
    side: 'left' | 'right'
  ): Phaser.GameObjects.Container {
    const { width, height } = this.scale;
    const isLeft = side === 'left';
    const startX = isLeft ? -300 : width + 300;
    const endX = isLeft ? 280 : width - 280;
    const c = this.add.container(startX, height / 2 - 12).setDepth(910);

    const fw = 420;
    const fh = 236;
    const accent = Phaser.Display.Color.HexStringToColor(accentHex).color;
    const bg = this.add.graphics();
    bg.fillStyle(0x100818, 0.96);
    bg.fillRoundedRect(-fw / 2 - 8, -fh / 2 - 8, fw + 16, fh + 48, 8);
    bg.lineStyle(4, accent, 1);
    bg.strokeRoundedRect(-fw / 2 - 8, -fh / 2 - 8, fw + 16, fh + 48, 8);

    const img = this.add.image(0, 0, 'cutin_frames', frame).setDisplaySize(fw, fh);
    const txt = this.add
      .text(0, fh / 2 + 19, caption, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: accentHex,
      })
      .setOrigin(0.5);

    c.add([bg, img, txt]);
    c.setAngle(isLeft ? -2 : 2);
    this.tweens.add({ targets: c, x: endX, duration: 220, ease: 'Back.easeOut' });
    return c;
  }

  private destroyCutin(c: Phaser.GameObjects.Container): void {
    this.tweens.add({
      targets: c,
      alpha: 0,
      scale: 0.92,
      duration: 160,
      onComplete: () => c.destroy(),
    });
  }

  // ===========================================================================
  // 4. ROUND QUESTION PANEL & 30-SECOND COUNTDOWN
  // ===========================================================================
  private startRound(idx: number): void {
    this.currentRoundIdx = idx;
    this.phase = 'QUESTION';
    this.timeLeft = MAX_ROUND_SECONDS;
    this.lastWholeSecond = MAX_ROUND_SECONDS;
    this.timerPaused = false;
    this.onContinueCallback = null;
    this.removeDomInput();
    this.feedbackContainer?.destroy();
    this.feedbackContainer = null;

    this.redrawRoundOrbs();
    this.renderQuestionPanel(BOSS_QUESTIONS[idx]);

    if (!this.phase2Active && (idx >= 3 || this.bossHp <= PHASE2_HP)) {
      this.activatePhase2();
    }
  }

  private renderQuestionPanel(q: BossQuestion): void {
    this.quizContainer.removeAll(true);
    this.quizContainer.setAlpha(1);

    const panelW = 880;
    const panelH = 310;

    // Dark Mystic Battle Frame
    const frame = this.add.graphics();
    frame.fillStyle(0x140d1e, 0.93);
    frame.fillRoundedRect(-panelW / 2, -panelH / 2, panelW, panelH, 10);
    frame.lineStyle(3, 0xd4972a, 1);
    frame.strokeRoundedRect(-panelW / 2, -panelH / 2, panelW, panelH, 10);
    frame.lineStyle(1.5, 0x5c3e6b, 0.9);
    frame.strokeRoundedRect(-panelW / 2 + 6, -panelH / 2 + 6, panelW - 12, panelH - 12, 6);

    // Top Header: Round Tag + 30s Timer Bar + Pause toggle
    const tag = this.add.text(
      -panelW / 2 + 22,
      -panelH / 2 + 16,
      `ROUND ${q.round}/5 • ${q.type === 'mcq' ? 'MULTIPLE CHOICE' : 'SHORT ANSWER'}`,
      {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '13px',
        color: '#ffd97d',
      }
    );

    const timerBg = this.add.graphics();
    timerBg.fillStyle(0x2a1d38, 1);
    timerBg.fillRoundedRect(-70, -panelH / 2 + 16, 320, 18, 5);
    timerBg.lineStyle(1.5, 0x73578a, 1);
    timerBg.strokeRoundedRect(-70, -panelH / 2 + 16, 320, 18, 5);

    this.timerBarFill = this.add.graphics();
    this.timerText = this.add
      .text(262, -panelH / 2 + 25, '⏱ 30s', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '16px',
        color: '#ffe169',
      })
      .setOrigin(0, 0.5);

    // Presenter Timer Pause Button
    const pauseBg = this.add.graphics();
    const drawPause = (hover: boolean) => {
      pauseBg.clear();
      pauseBg.fillStyle(hover ? 0x453159 : 0x2a1d38, 1);
      pauseBg.fillRoundedRect(panelW / 2 - 102, -panelH / 2 + 11, 86, 28, 5);
      pauseBg.lineStyle(1.5, hover ? 0xffe169 : 0x73578a, 1);
      pauseBg.strokeRoundedRect(panelW / 2 - 102, -panelH / 2 + 11, 86, 28, 5);
    };
    drawPause(false);
    this.pauseBtnLabel = this.add
      .text(panelW / 2 - 59, -panelH / 2 + 25, '⏸ PAUSE', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '10px',
        color: '#e8d6b3',
      })
      .setOrigin(0.5);
    const pauseHit = this.add
      .zone(panelW / 2 - 59, -panelH / 2 + 25, 86, 28)
      .setInteractive({ useHandCursor: true });
    pauseHit.on('pointerover', () => drawPause(true));
    pauseHit.on('pointerout', () => drawPause(false));
    pauseHit.on('pointerdown', () => {
      if (this.phase !== 'QUESTION') return;
      this.timerPaused = !this.timerPaused;
      this.pauseBtnLabel.setText(this.timerPaused ? '▶ RESUME' : '⏸ PAUSE');
      this.pauseBtnLabel.setColor(this.timerPaused ? '#6ee895' : '#e8d6b3');
    });

    // Question Prompt
    const promptTxt = this.add
      .text(0, -panelH / 2 + 74, q.prompt, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#fff8e8',
        align: 'center',
        wordWrap: { width: panelW - 56 },
      })
      .setOrigin(0.5);

    this.quizContainer.add([
      frame,
      tag,
      timerBg,
      this.timerBarFill,
      this.timerText,
      pauseBg,
      this.pauseBtnLabel,
      pauseHit,
      promptTxt,
    ]);

    if (q.subPrompt) {
      const sub = this.add
        .text(0, -panelH / 2 + 116, q.subPrompt, {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '15px',
          color: '#c9b4d6',
          align: 'center',
          wordWrap: { width: panelW - 60 },
        })
        .setOrigin(0.5);
      this.quizContainer.add(sub);
    }

    if (q.type === 'mcq' && q.options) {
      this.buildMcqGrid(q, panelW);
    } else {
      this.buildShortAnswerUI(q, panelW);
    }

    this.redrawTimerBar();
  }

  private buildMcqGrid(q: BossQuestion, panelW: number): void {
    const opts = q.options ?? [];
    const btnW = (panelW - 68) / 2;
    const btnH = 66;
    const gapX = 18;
    const gapY = 14;

    opts.forEach((opt, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = (col === 0 ? -1 : 1) * (btnW / 2 + gapX / 2);
      const by = 22 + row * (btnH + gapY);

      const g = this.add.graphics();
      const draw = (hover: boolean) => {
        g.clear();
        g.fillStyle(hover ? 0x3b2852 : 0x241833, 1);
        g.fillRoundedRect(bx - btnW / 2, by - btnH / 2, btnW, btnH, 8);
        g.lineStyle(hover ? 3 : 2, hover ? 0xffe169 : 0x7b5e96, 1);
        g.strokeRoundedRect(bx - btnW / 2, by - btnH / 2, btnW, btnH, 8);
      };
      draw(false);

      const txt = this.add
        .text(bx - btnW / 2 + 16, by, opt, {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#fff6e0',
          wordWrap: { width: btnW - 28 },
        })
        .setOrigin(0, 0.5);

      const hit = this.add
        .zone(bx, by, btnW, btnH)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => draw(true));
      hit.on('pointerout', () => draw(false));
      hit.on('pointerdown', () => {
        if (this.phase !== 'QUESTION') return;
        this.submitAnswer(idx === q.answerIndex, q, false);
      });

      this.quizContainer.add([g, txt, hit]);
    });
  }

  private buildShortAnswerUI(q: BossQuestion, panelW: number): void {
    // Visual slot outline in canvas where crisp HTML input sits
    const boxY = 20;
    const boxW = 460;
    const boxH = 50;
    const slot = this.add.graphics();
    slot.fillStyle(0x0c0714, 1);
    slot.fillRoundedRect(-boxW / 2 - 90, boxY - boxH / 2, boxW, boxH, 8);
    slot.lineStyle(2, 0x5ee6ff, 1);
    slot.strokeRoundedRect(-boxW / 2 - 90, boxY - boxH / 2, boxW, boxH, 8);
    this.quizContainer.add(slot);

    // Attack Submit Button right next to input!
    const submitBtn = this.createActionButton(
      268,
      boxY,
      200,
      50,
      '⚡ CAST ATTACK',
      0x2c6e49,
      0x3d9160,
      '#fffdf0',
      () => this.evaluateShortInput(q)
    );
    this.quizContainer.add(submitBtn);

    // Optional Quick-Pick Chips (Round 5 Grade 11 connection) OR Hint Toggle (Round 3)
    if (q.quickSuggestions && q.quickSuggestions.length > 0) {
      const chipY = 82;
      const chipW = 104;
      const gap = 8;
      q.quickSuggestions.forEach((word, i) => {
        const cx = -414 + chipW / 2 + i * (chipW + gap);
        const chip = this.createActionButton(cx, chipY, chipW, 36, word, 0x2b1e3b, 0x453161, '#ffe89c', () => {
          if (this.domInput) {
            this.domInput.value = word;
            this.domInput.focus();
          }
        });
        this.quizContainer.add(chip);
      });

      // Presenter Override button: accept great spoken student answers directly!
      const acceptBtn = this.createActionButton(
        304,
        chipY,
        220,
        36,
        '✓ CLASS SPOKE IT',
        0x7a5118,
        0xa87122,
        '#fff6d6',
        () => {
          if (this.phase === 'QUESTION') this.submitAnswer(true, q, false);
        }
      );
      this.quizContainer.add(acceptBtn);
    } else {
      const hintTxt = this.add
        .text(0, 86, q.hint, {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#ffe599',
          align: 'center',
          wordWrap: { width: panelW - 80 },
        })
        .setOrigin(0.5);
      this.quizContainer.add(hintTxt);
    }

    // Create actual responsive HTML <input> aligned cleanly inside the canvas box!
    this.createDomInput(q);
  }

  private createDomInput(q: BossQuestion): void {
    this.removeDomInput();
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Type your English answer here...';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.style.position = 'fixed';
    input.style.background = 'transparent';
    input.style.border = 'none';
    input.style.outline = 'none';
    input.style.color = '#ffffff';
    input.style.fontFamily = '"Chakra Petch", "VT323", monospace';
    input.style.fontWeight = '700';
    input.style.textAlign = 'center';
    input.style.zIndex = '1000';
    input.style.caretColor = '#5ee6ff';

    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') {
        ev.preventDefault();
        this.evaluateShortInput(q);
      }
    });

    document.body.appendChild(input);
    this.domInput = input;
    this.repositionDomInput();
    this.time.delayedCall(60, () => this.domInput?.focus());
  }

  private repositionDomInput(): void {
    if (!this.domInput) return;
    const rect = this.game.canvas.getBoundingClientRect();
    const scaleX = rect.width / this.scale.width;
    const scaleY = rect.height / this.scale.height;

    // Input slot in game coordinates: quizContainer (520, 535) + offset (-90, +20), size 452x46
    const gx = 520 - 90 - 226;
    const gy = 535 + 20 - 23;

    this.domInput.style.left = `${rect.left + gx * scaleX}px`;
    this.domInput.style.top = `${rect.top + gy * scaleY}px`;
    this.domInput.style.width = `${452 * scaleX}px`;
    this.domInput.style.height = `${46 * scaleY}px`;
    this.domInput.style.fontSize = `${Math.max(14, Math.round(22 * scaleY))}px`;
  }

  private removeDomInput(): void {
    if (this.domInput) {
      this.domInput.remove();
      this.domInput = null;
    }
  }

  private evaluateShortInput(q: BossQuestion): void {
    if (this.phase !== 'QUESTION' || !this.domInput) return;
    const raw = this.domInput.value.trim().toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ');
    if (!raw) {
      this.domInput.focus();
      return;
    }
    const accepted = (q.acceptedAnswers ?? []).map((a) => a.toLowerCase());
    const matched = accepted.some((ans) => raw === ans || raw.includes(ans));
    this.submitAnswer(matched, q, false);
  }

  private redrawTimerBar(): void {
    if (!this.timerBarFill || !this.timerText) return;
    this.timerBarFill.clear();
    const ratio = Phaser.Math.Clamp(this.timeLeft / MAX_ROUND_SECONDS, 0, 1);
    const color = this.timeLeft <= 5 ? 0xff3b54 : this.timeLeft <= 10 ? 0xffae42 : 0x5ee6ff;
    if (ratio > 0) {
      this.timerBarFill.fillStyle(color, 1);
      this.timerBarFill.fillRoundedRect(-68, -155 + 18, Math.max(4, 316 * ratio), 14, 4);
    }
    this.timerText.setText(`⏱ ${Math.ceil(this.timeLeft)}s`);
    this.timerText.setColor(this.timeLeft <= 5 ? '#ff5c70' : this.timeLeft <= 10 ? '#ffbe55' : '#ffe169');
  }

  public update(_time: number, delta: number): void {
    if (this.phase === 'QUESTION' && !this.timerPaused && !this.hubOverlay) {
      this.timeLeft = Math.max(0, this.timeLeft - delta / 1000);
      this.redrawTimerBar();

      const whole = Math.ceil(this.timeLeft);
      if (whole !== this.lastWholeSecond) {
        this.lastWholeSecond = whole;
        if (whole <= 5 && whole > 0) {
          audioManager.playSfx('sfx_interact_chime', 0.35, 1.45);
        }
      }

      if (this.timeLeft <= 0) {
        this.submitAnswer(false, BOSS_QUESTIONS[this.currentRoundIdx], true);
      }
    }
  }

  // ===========================================================================
  // 5. FIRST-PERSON STAFF ATTACK VS BOSS COUNTERATTACK ANIMATIONS
  // ===========================================================================
  private async submitAnswer(
    isCorrect: boolean,
    q: BossQuestion,
    timedOut: boolean
  ): Promise<void> {
    if (this.phase !== 'QUESTION') return;
    this.phase = 'ANIMATING';
    this.removeDomInput();
    this.quizContainer.setAlpha(0.2);

    let guarded = false;
    if (isCorrect) {
      this.correctCount += 1;
      this.sessionKP += q.kpReward;
      this.roundResults[this.currentRoundIdx] = 'hit';
      this.redrawRoundOrbs();

      await this.playStaffAttackSequence(q.kpReward);
    } else {
      guarded = await this.runGuardQTE();
      this.wrongCount += 1;
      if (guarded) {
        this.sessionKP += 5;
      } else {
        this.playerHearts = Math.max(0, this.playerHearts - 1);
      }
      this.roundResults[this.currentRoundIdx] = 'miss';
      this.redrawRoundOrbs();

      await this.playBossCounterattackSequence(timedOut, guarded);
    }

    // Immediate Fail Check: 3 mistakes (0 Hearts) => impossible to reach 3/5 => Undertale Fail!
    if (this.playerHearts <= 0 || this.wrongCount >= MAX_PLAYER_HEARTS) {
      await this.wait(380);
      this.playUndertaleFailSequence();
      return;
    }

    // Show clean round explanation & NEXT ROUND / FINISH button
    this.showRoundFeedback(isCorrect, timedOut, q, guarded);
  }

  private async playStaffAttackSequence(kpReward: number): Promise<void> {
    this.staffSwayTween?.stop();

    // 1. Staff Pull-Back & Arcane Crystal Charge (0.34s)
    audioManager.playSfx('sfx_staff_charge', 0.78);
    this.staffSprite.play('staff_charge');
    this.tweens.add({
      targets: this.staffSprite,
      x: this.staffBaseX + 34,
      y: this.staffBaseY + 28,
      angle: 8,
      duration: 280,
      ease: 'Cubic.easeOut',
    });
    const tipX = this.staffBaseX - 58;
    const tipY = this.staffBaseY - 120;
    await this.pixelFX.playRuneConverge(tipX + 20, tipY + 18, '#5ee6ff', 0.32);

    // 2. Staff Thrust Forward + Anime Impact Frame + Helical Lightning Beam!
    audioManager.playSfx('sfx_staff_beam', 0.85);
    this.staffSprite.play('staff_cast');
    this.tweens.add({
      targets: this.staffSprite,
      x: this.staffBaseX - 58,
      y: this.staffBaseY - 46,
      angle: -10,
      duration: 110,
      ease: 'Back.easeOut',
    });

    // Brief 55ms true hitstop + pixelfx Impact Frame on Boss!
    await this.impactHitstop(55);
    this.pixelFX.playImpactFrame(this.bossBaseX, this.bossBaseY, '#14081f', '#e6fbff');
    this.cameras.main.shake(280, 0.011);

    // Launch Helical Pixel Arcane Lightning Beam from 1st-Person Staff Tip -> Boss!
    const beamPalette = this.phase2Active
      ? ['#fffdf5', '#f5c84c', '#5ee6ff', '#d94e3b', '#5a3080']
      : undefined;
    const beamPromise = this.pixelFX.playArcaneStaffBeam(
      tipX - 36,
      tipY - 30,
      this.bossBaseX,
      this.bossBaseY,
      beamPalette
    );

    // Boss Hurt Stagger + Flash + Knockback!
    audioManager.playSfx('sfx_boss_hit', 0.82);
    this.bossSprite.play('boss_hurt');
    this.bossSprite.setTintFill(0xffffff);
    this.time.delayedCall(70, () => this.bossSprite.clearTint());
    this.tweens.chain({
      targets: this.bossSprite,
      tweens: [
        { x: this.bossBaseX + 22, y: this.bossBaseY - 24, angle: 9, duration: 90 },
        { x: this.bossBaseX - 16, angle: -6, duration: 90 },
        { x: this.bossBaseX, y: this.bossBaseY, angle: 0, duration: 180, ease: 'Back.easeOut' },
      ],
    });

    // Floating Damage (-100 HP) & Knowledge Points (+KP)
    const dmgTxt = this.add
      .text(this.bossBaseX, this.bossBaseY - 50, '-100 HP!', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '40px',
        color: '#ffe169',
        stroke: '#240b18',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(880)
      .setScale(1.55)
      .setAngle(Phaser.Math.Between(-4, 4));
    this.tweens.add({
      targets: dmgTxt,
      scale: 1,
      angle: 0,
      duration: 180,
      ease: 'Back.easeOut',
    });
    this.tweens.add({
      targets: dmgTxt,
      y: this.bossBaseY - 140,
      alpha: 0,
      duration: 950,
      ease: 'Cubic.easeOut',
      onComplete: () => dmgTxt.destroy(),
    });

    const kpFloat = this.add
      .text(this.bossBaseX + 120, this.bossBaseY - 10, `+${kpReward} KP`, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '26px',
        color: '#5ee6ff',
        stroke: '#101826',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(880);
    this.tweens.add({
      targets: kpFloat,
      y: this.bossBaseY - 90,
      alpha: 0,
      duration: 950,
      onComplete: () => kpFloat.destroy(),
    });

    // Smooth Boss HP Drop + Delayed Yellow Lag Bar Drain
    const prevHp = this.bossHp;
    this.bossHp = Math.max(0, this.bossHp - 100);
    this.redrawBossHpBar();
    const lagObj = { v: prevHp };
    this.tweens.add({
      targets: lagObj,
      v: this.bossHp,
      delay: 240,
      duration: 460,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        this.bossLagHp = lagObj.v;
        this.redrawBossHpBar();
      },
    });

    // Update KP HUD live
    this.kpHudText.setText(`${gameState.totalKP + this.sessionKP} KP`);

    if (!this.phase2Active && this.bossHp <= PHASE2_HP && this.bossHp > 0) {
      this.activatePhase2();
    }

    await beamPromise;

    // Reset Staff & Boss back to idle pose
    this.bossSprite.play('boss_idle');
    this.staffSprite.play('staff_idle');
    this.tweens.add({
      targets: this.staffSprite,
      x: this.staffBaseX,
      y: this.staffBaseY,
      angle: 0,
      duration: 240,
      onComplete: () => this.startStaffIdleSway(),
    });
  }

  private async playBossCounterattackSequence(
    timedOut: boolean,
    guarded = false
  ): Promise<void> {
    this.staffSwayTween?.stop();

    // 1. Boss Windup & Crimson Surge
    this.bossSprite.play('boss_attack');
    audioManager.playSfx('sfx_boss_attack', 0.85);
    this.tweens.add({
      targets: this.bossSprite,
      scale: 2.72,
      y: this.bossBaseY - 16,
      duration: 220,
      ease: 'Back.easeOut',
    });
    await this.wait(220);

    if (guarded) {
      // 2A. Perfect Guard: cyan shield eats the crimson slash, no heart lost!
      audioManager.playSfx('sfx_correct_kp', 0.62);
      audioManager.playSfx('sfx_interact_chime', {
        volume: 0.5,
        rate: 1.35,
        bus: 'ui',
        cooldownMs: 200,
      });
      this.playGuardShield(this.scale.width / 2, this.scale.height / 2 + 8);
      this.cameras.main.flash(130, 120, 240, 255, true);
      this.cameras.main.shake(240, 0.009);
      this.pixelFX.playImpactFrame(
        this.bossBaseX,
        this.bossBaseY,
        '#071822',
        '#d8fbff'
      );

      this.tweens.chain({
        targets: this.bossSprite,
        tweens: [
          { x: this.bossBaseX - 20, angle: -9, duration: 90 },
          { x: this.bossBaseX, angle: 0, duration: 220, ease: 'Back.easeOut' },
        ],
      });

      const guardTxt = this.add
        .text(this.scale.width / 2, this.scale.height / 2 - 30, '🛡 PERFECT GUARD! +5 KP', {
          fontFamily: '"Silkscreen", monospace',
          fontSize: '38px',
          color: '#8ef4ff',
          stroke: '#071822',
          strokeThickness: 7,
        })
        .setOrigin(0.5)
        .setDepth(880)
        .setScale(1.25);
      this.tweens.add({
        targets: guardTxt,
        scale: 1,
        duration: 160,
        ease: 'Back.easeOut',
      });
      this.tweens.add({
        targets: guardTxt,
        y: this.scale.height / 2 - 110,
        alpha: 0,
        delay: 380,
        duration: 700,
        onComplete: () => guardTxt.destroy(),
      });

      // Staff absorbs the recoil instead of the player's soul.
      this.tweens.chain({
        targets: this.staffSprite,
        tweens: [
          { x: this.staffBaseX + 24, y: this.staffBaseY + 20, angle: 10, duration: 90 },
          { x: this.staffBaseX, y: this.staffBaseY, angle: 0, duration: 260, ease: 'Cubic.easeOut' },
        ],
      });

      this.kpHudText.setText(`${gameState.totalKP + this.sessionKP} KP`);
      await this.wait(560);
    } else {
      // 2B. First-Person Crimson Storm Slash + Heavy Shake + Staff Recoil!
      await this.impactHitstop(70);
      const slashPromise = this.pixelFX.playBossStormSlash(
        this.scale.width / 2,
        this.scale.height / 2
      );
      this.cameras.main.shake(380, 0.018);
      this.cameras.main.flash(140, 220, 25, 45, true);

      this.tweens.chain({
        targets: this.staffSprite,
        tweens: [
          { x: this.staffBaseX + 42, y: this.staffBaseY + 42, angle: 16, duration: 90 },
          { x: this.staffBaseX, y: this.staffBaseY, angle: 0, duration: 240, ease: 'Cubic.easeOut' },
        ],
      });

      // Crack the lost Player SOUL Heart!
      audioManager.playSfx('sfx_soul_crack', 0.72);
      this.redrawHearts();

      const hurtTxt = this.add
        .text(
          this.scale.width / 2,
          this.scale.height / 2 - 40,
          timedOut ? 'TIME UP! -1 ♥' : 'BOSS STRIKE! -1 ♥',
          {
            fontFamily: '"Silkscreen", monospace',
            fontSize: '38px',
            color: '#ff425b',
            stroke: '#1c050a',
            strokeThickness: 7,
          }
        )
        .setOrigin(0.5)
        .setDepth(880);
      this.tweens.add({
        targets: hurtTxt,
        y: this.scale.height / 2 - 120,
        alpha: 0,
        duration: 950,
        onComplete: () => hurtTxt.destroy(),
      });

      await slashPromise;
    }

    this.tweens.add({
      targets: this.bossSprite,
      scale: 2.35,
      y: this.bossBaseY,
      duration: 220,
    });
    this.bossSprite.play('boss_idle');
    this.startStaffIdleSway();
  }

  // ===========================================================================
  // 5B. GUARD QTE, PHASE 2 & TRUE HITSTOP
  // ===========================================================================
  private runGuardQTE(): Promise<boolean> {
    if (!ENABLE_GUARD_QTE) return Promise.resolve(false);

    const { width, height } = this.scale;
    audioManager.playSfx('sfx_boss_attack', {
      volume: 0.42,
      rate: 1.12,
      bus: 'sfx',
      cooldownMs: 250,
    });

    return new Promise<boolean>((resolve) => {
      this.guardActive = true;
      this.guardResolve = resolve;

      const c = this.add.container(width / 2, height / 2 + 86).setDepth(935);
      this.guardContainer = c;

      const bg = this.add.graphics();
      bg.fillStyle(0x07131c, 0.9);
      bg.fillRoundedRect(-196, -64, 392, 128, 12);
      bg.lineStyle(3, 0x5ee6ff, 1);
      bg.strokeRoundedRect(-196, -64, 392, 128, 12);
      bg.lineStyle(1.5, 0x8ef4ff, 0.45);
      bg.strokeRoundedRect(-188, -56, 376, 112, 8);

      const label = this.add
        .text(0, -22, '[SPACE] GUARD', {
          fontFamily: '"Silkscreen", monospace',
          fontSize: '28px',
          color: '#8ef4ff',
        })
        .setOrigin(0.5);
      const sub = this.add
        .text(0, 12, 'Chặn đòn phản công của Lord Fortuna!', {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#d8f7ff',
        })
        .setOrigin(0.5);

      const barBg = this.add.graphics();
      barBg.fillStyle(0x102734, 1);
      barBg.fillRoundedRect(-166, 38, 332, 12, 4);
      const bar = this.add.graphics();
      const barState = { value: 1 };
      const drawBar = () => {
        bar.clear();
        bar.fillStyle(barState.value < 0.35 ? 0xff5c70 : 0x5ee6ff, 1);
        bar.fillRoundedRect(-166, 38, Math.max(2, 332 * barState.value), 12, 4);
      };
      drawBar();

      const hit = this.add
        .zone(0, 0, 392, 128)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.resolveGuard(true));

      c.add([bg, label, sub, barBg, bar, hit]);
      c.setScale(0.92).setAlpha(0);
      this.tweens.add({
        targets: c,
        scale: 1,
        alpha: 1,
        duration: 110,
        ease: 'Back.easeOut',
      });

      this.guardBarTween = this.tweens.add({
        targets: barState,
        value: 0,
        duration: GUARD_WINDOW_MS,
        ease: 'Linear',
        onUpdate: drawBar,
      });

      this.guardTimer = this.time.delayedCall(GUARD_WINDOW_MS, () =>
        this.resolveGuard(false)
      );
    });
  }

  private resolveGuard(guarded: boolean): void {
    if (!this.guardActive || !this.guardResolve) return;
    this.guardActive = false;
    this.guardTimer?.remove(false);
    this.guardTimer = undefined;
    this.guardBarTween?.stop();
    this.guardBarTween = undefined;

    const resolve = this.guardResolve;
    this.guardResolve = null;

    const container = this.guardContainer;
    this.guardContainer = null;
    if (container) {
      this.tweens.add({
        targets: container,
        alpha: 0,
        scale: 0.94,
        duration: 120,
        onComplete: () => container.destroy(),
      });
    }

    if (guarded) {
      this.cameras.main.flash(80, 120, 240, 255, true);
    }
    resolve(guarded);
  }

  private playGuardShield(x: number, y: number): void {
    if (!this.anims.exists('vfx_guard_flash')) return;
    const shield = this.add
      .sprite(x, y, 'vfx_guard', 0)
      .setDepth(885)
      .setScale(4.4)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xc8fbff);
    shield.play('vfx_guard_flash');
    this.tweens.add({
      targets: shield,
      scale: 5.1,
      duration: 420,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: shield,
      alpha: 0,
      delay: 260,
      duration: 240,
      onComplete: () => shield.destroy(),
    });
  }

  private activatePhase2(): void {
    if (this.phase2Active) return;
    this.phase2Active = true;

    // Aura: arcane purple -> luck-frenzy orange.
    this.tweens.killTweensOf(this.bossAura);
    this.bossAura.setTint(0xff5a2a);
    this.tweens.add({
      targets: this.bossAura,
      scale: { from: 18, to: 22 },
      alpha: { from: 0.46, to: 0.68 },
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Faster boss float.
    this.bossFloatTween?.stop();
    this.bossFloatTween = this.tweens.add({
      targets: this.bossSprite,
      y: this.bossBaseY - 18,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Denser storm lightning.
    this.lightningEvent?.remove(false);
    this.lightningEvent = this.time.addEvent({
      delay: 4200,
      loop: true,
      callback: () => this.triggerStormFlash(),
    });

    const banner = this.add
      .text(this.scale.width / 2, this.scale.height / 2 - 8, 'LUCK FRENZY — PHASE 2', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '40px',
        color: '#ffb347',
        stroke: '#2a0708',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(940)
      .setScale(0.7)
      .setAlpha(0);
    const bannerSub = this.add
      .text(this.scale.width / 2, this.scale.height / 2 + 42, 'FORTUNA KHÔNG CÒN ĐÙA NỮA!', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffd97d',
      })
      .setOrigin(0.5)
      .setDepth(940)
      .setAlpha(0);

    this.tweens.add({
      targets: [banner, bannerSub],
      alpha: 1,
      scale: 1,
      duration: 260,
      ease: 'Back.easeOut',
    });
    this.tweens.add({
      targets: [banner, bannerSub],
      alpha: 0,
      delay: 1500,
      duration: 420,
      onComplete: () => {
        banner.destroy();
        bannerSub.destroy();
      },
    });

    this.cameras.main.flash(220, 255, 120, 40, true);
    this.cameras.main.shake(280, 0.009);
    audioManager.playSfx('sfx_thunder', { volume: 0.5, rate: 0.92 });
    audioManager.playSfx('sfx_boss_attack', { volume: 0.4, rate: 0.86 });
  }

  private async impactHitstop(ms = 55): Promise<void> {
    const previousTweenScale = this.tweens.timeScale;
    const previousAnimScale = this.anims.globalTimeScale;
    this.tweens.timeScale = 0.05;
    this.anims.globalTimeScale = 0.05;
    try {
      await this.wait(ms);
    } finally {
      this.tweens.timeScale = previousTweenScale;
      this.anims.globalTimeScale = previousAnimScale;
    }
  }

  private showRoundFeedback(
    isCorrect: boolean,
    timedOut: boolean,
    q: BossQuestion,
    guarded = false,
  ): void {
    this.phase = 'RESULT_WAIT';
    this.quizContainer.setAlpha(0);

    const fb = this.add.container(520, 540).setDepth(75);
    this.feedbackContainer = fb;

    const w = 860;
    const h = 152;
    const g = this.add.graphics();
    const fillColor = isCorrect ? 0x163d2b : guarded ? 0x12303a : 0x451422;
    const accentColor = isCorrect ? 0x6ee895 : guarded ? 0x5ee6ff : 0xff6b7a;
    g.fillStyle(fillColor, 0.96);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
    g.lineStyle(3, accentColor, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 10);

    const headline = isCorrect
      ? `⚡ DIRECT STAFF HIT! (+${q.kpReward} KP)`
      : guarded
        ? '🛡 PERFECT GUARD! (+5 KP) — CÂU TRẢ LỜI CHƯA ĐÚNG'
        : timedOut
          ? '⏱ HẾT GIỜ 30s — BOSS ĐÃ CẤU MÁU! (-1 ♥)'
          : '✕ CHƯA CHÍNH XÁC — BOSS ĐÃ CẤU MÁU! (-1 ♥)';

    const title = this.add.text(-w / 2 + 28, -h / 2 + 20, headline, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '16px',
      color: isCorrect ? '#8ef0b0' : guarded ? '#8ef4ff' : '#ff9ca8',
    });

    const body = this.add.text(-w / 2 + 28, -h / 2 + 54, isCorrect ? q.explanation : `${q.hint}\n${q.explanation}`, {
      fontFamily: '"Chakra Petch", "VT323", monospace',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#fff8eb',
      wordWrap: { width: w - 260 },
    });

    const isLast = this.currentRoundIdx >= BOSS_QUESTIONS.length - 1;
    const btnLabel = isLast ? '★ FINISH BATTLE' : '▶ NEXT ROUND';
    const nextBtn = this.createActionButton(
      w / 2 - 122,
      8,
      204,
      54,
      btnLabel,
      0xd99b26,
      0xf5bd45,
      '#1a0f08',
      () => this.advanceAfterFeedback()
    );

    fb.add([g, title, body, nextBtn]);
    this.onContinueCallback = () => this.advanceAfterFeedback();
  }

  private advanceAfterFeedback(): void {
    if (this.phase !== 'RESULT_WAIT') return;
    this.onContinueCallback = null;
    this.feedbackContainer?.destroy();
    this.feedbackContainer = null;

    if (this.currentRoundIdx < BOSS_QUESTIONS.length - 1) {
      this.startRound(this.currentRoundIdx + 1);
    } else if (this.correctCount >= PASS_THRESHOLD) {
      this.playBossVictorySequence();
    } else {
      this.playUndertaleFailSequence();
    }
  }

  // ===========================================================================
  // 6. BOSS VICTORY FINISHING BLOW & CERTIFICATE (>= 3/5 CORRECT!)
  // ===========================================================================
  private async playBossVictorySequence(): Promise<void> {
    this.phase = 'VICTORY';
    this.removeDomInput();
    this.quizContainer.setAlpha(0);

    // Epic Finishing Blow!
    this.bossSprite.play('boss_defeated');
    audioManager.playSfx('sfx_staff_beam', 0.9);
    await this.pixelFX.playImpactFrame(this.bossBaseX, this.bossBaseY, '#14081f', '#fff3a8');
    this.cameras.main.shake(480, 0.016);
    this.bossHp = 0;
    this.bossLagHp = 0;
    this.redrawBossHpBar();

    // Boss dissolves into golden sparks of enlightenment!
    const shatter = this.add.particles(this.bossBaseX, this.bossBaseY, 'vfx', {
      frame: [1, 2, 6, 11],
      speed: { min: 60, max: 280 },
      angle: { min: 0, max: 360 },
      gravityY: 140,
      lifespan: 1300,
      scale: { start: 2.5, end: 0.2 },
      emitting: false,
    });
    shatter.setDepth(860);
    shatter.explode(60);

    this.tweens.add({
      targets: [this.bossSprite, this.bossAura],
      alpha: 0,
      scale: 0.4,
      angle: 22,
      duration: 900,
      ease: 'Cubic.easeIn',
    });

    await this.wait(950);
    shatter.destroy();

    const bonusKP = 300;
    gameState.recordBossResult(this.correctCount, this.sessionKP + bonusKP, true);
    this.kpHudText.setText(`${gameState.totalKP} KP`);
    audioManager.playSfx('sfx_victory', 0.85);

    this.showBossVictoryCertificate(bonusKP);
  }

  private showBossVictoryCertificate(bonusKP: number): void {
    const { width, height } = this.scale;
    const modal = this.add.container(width / 2, height / 2).setDepth(950);

    const shade = this.add.rectangle(0, 0, width, height, 0x090510, 0.8).setInteractive();
    const panelW = 880;
    const panelH = 540;
    const parchment = this.add
      .nineslice(0, 0, 'scroll_panel', 0, panelW, panelH, 28, 28, 28, 28)
      .setOrigin(0.5);

    const sealL = this.add.image(-345, -192, 'seal').setScale(1.15);
    const sealR = this.add.image(345, -192, 'seal').setScale(1.15);

    const heading = this.add
      .text(0, -206, 'BOSS DEFEATED — QUEST COMPLETE!', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '30px',
        color: '#8f242e',
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(0, -160, `Lord Fortuna Vanquished! (${this.correctCount}/5 Correct • +${bonusKP} Boss Bonus KP)`, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#4a2a18',
      })
      .setOrigin(0.5);

    const quote = this.add
      .text(0, -110, '“Hard work is the mother of good luck.” — Benjamin Franklin', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '22px',
        fontStyle: 'italic',
        color: '#6e4514',
      })
      .setOrigin(0.5);

    const statsBg = this.add.graphics();
    statsBg.fillStyle(0xe8d3aa, 1);
    statsBg.fillRoundedRect(-365, -72, 730, 146, 10);
    statsBg.lineStyle(2, 0xb88b52, 1);
    statsBg.strokeRoundedRect(-365, -72, 730, 146, 10);

    modal.add([shade, parchment, sealL, sealR, heading, sub, quote, statsBg]);

    const stats = [
      { label: 'TOTAL KNOWLEDGE POINTS', value: `${gameState.totalKP} KP`, x: -240 },
      { label: 'BOSS SCORE', value: `${this.correctCount} / 5`, x: 0 },
      { label: 'SOUL HEARTS LEFT', value: `♥ ${this.playerHearts} / ${MAX_PLAYER_HEARTS}`, x: 240 },
    ];
    for (const st of stats) {
      modal.add(
        this.add
          .text(st.x, -36, st.label, {
            fontFamily: '"Silkscreen", monospace',
            fontSize: '12px',
            color: '#6b472a',
          })
          .setOrigin(0.5)
      );
      modal.add(
        this.add
          .text(st.x, 12, st.value, {
            fontFamily: '"Silkscreen", monospace',
            fontSize: '26px',
            color: '#8c2828',
          })
          .setOrigin(0.5)
      );
    }

    // 6 Exercise Completion Badges
    MAPS_META.forEach((meta, idx) => {
      const bx = -300 + idx * 120;
      const by = 114;
      const done = gameState.isMapComplete(meta.id);
      const pill = this.add.graphics();
      pill.fillStyle(done ? 0x2c6e49 : 0x736252, 1);
      pill.fillRoundedRect(bx - 52, by - 22, 104, 44, 8);
      pill.lineStyle(2, done ? 0xf5c84c : 0x4a3b2c, 1);
      pill.strokeRoundedRect(bx - 52, by - 22, 104, 44, 8);
      const lbl = this.add
        .text(bx, by, done ? `✓ Ex.${meta.id}` : `Ex.${meta.id}`, {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#fff8e3',
        })
        .setOrigin(0.5);
      modal.add([pill, lbl]);
    });

    const replayBoss = this.createActionButton(
      -230,
      198,
      220,
      52,
      '⚔ REPLAY BOSS',
      0x8c2832,
      0xb53642,
      '#fff5dc',
      () => this.scene.restart()
    );
    const hubBtn = this.createActionButton(
      0,
      198,
      200,
      52,
      '🗺 MAP HUB',
      0x4e3b2b,
      0x6b523d,
      '#fff4cc',
      () => this.goToWorldMap(1, true)
    );
    const restartAll = this.createActionButton(
      230,
      198,
      220,
      52,
      '↻ FULL QUEST',
      0x2c6e49,
      0x3a8f5f,
      '#fffdf0',
      () => {
        gameState.reset();
        this.goToWorldMap(1, false);
      }
    );

    modal.add([replayBoss, hubBtn, restartAll]);
    modal.setScale(0.86).setAlpha(0);
    this.tweens.add({ targets: modal, scale: 1, alpha: 1, duration: 360, ease: 'Back.easeOut' });
  }

  // ===========================================================================
  // 7. UNDERTALE-STYLE FAIL ANIMATION (< 3/5 CORRECT!)
  // ===========================================================================
  private async playUndertaleFailSequence(): Promise<void> {
    this.phase = 'FAIL';
    this.removeDomInput();
    this.quizContainer.setAlpha(0);
    this.feedbackContainer?.destroy();
    this.feedbackContainer = null;

    // Cut Boss BGM dead silent immediately (authentic Undertale blackout!)
    audioManager.stopBgm();

    const { width, height } = this.scale;
    const root = this.add.container(0, 0).setDepth(980);

    // 1. Pitch-black Undertale void isolating ONLY the crimson pixel SOUL Heart!
    const voidBg = this.add
      .rectangle(width / 2, height / 2, width, height, 0x000000, 1)
      .setInteractive();
    const soul = this.add
      .image(width / 2, height / 2 + 20, 'soul_heart', 0)
      .setScale(2.6);
    root.add([voidBg, soul]);

    await this.wait(520);

    // 2. Heartbeat vibration -> CRACK! Heart splits cleanly down the center!
    this.tweens.add({
      targets: soul,
      x: width / 2 + 4,
      duration: 45,
      yoyo: true,
      repeat: 5,
    });
    await this.wait(320);

    audioManager.playSfx('sfx_soul_crack', 0.9);
    soul.setX(width / 2).setFrame(1); // Cracked split-in-two heart!
    await this.wait(820);

    // 3. SOUL SHATTER! Explodes into 6 tumbling crimson pixel heart shards with gravity!
    audioManager.playSfx('sfx_soul_shatter', 0.9);
    soul.setVisible(false);

    const shardConfigs = [
      { vx: -210, vy: -290, frame: 2 },
      { vx: -115, vy: -350, frame: 3 },
      { vx: -55, vy: -230, frame: 2 },
      { vx: 65, vy: -260, frame: 3 },
      { vx: 135, vy: -340, frame: 2 },
      { vx: 225, vy: -275, frame: 3 },
    ];

    const shards: Array<{ img: Phaser.GameObjects.Image; vx: number; vy: number; vr: number }> = [];
    for (const sc of shardConfigs) {
      const img = this.add
        .image(width / 2, height / 2 + 20, 'soul_heart', sc.frame)
        .setScale(1.85);
      root.add(img);
      shards.push({ img, vx: sc.vx, vy: sc.vy, vr: Phaser.Math.Between(-360, 360) });
    }

    const shardUpdate = (_t: number, delta: number) => {
      const dt = delta / 1000;
      for (const sh of shards) {
        sh.vy += 580 * dt;
        sh.img.x += sh.vx * dt;
        sh.img.y += sh.vy * dt;
        sh.img.angle += sh.vr * dt;
      }
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, shardUpdate);

    await this.wait(1150);
    this.events.off(Phaser.Scenes.Events.UPDATE, shardUpdate);

    // 4. Slow Iconic Undertale "GAME OVER" + Determination Music + Typewriter Dialogue!
    audioManager.playSfx('sfx_undertale_gameover', 0.72);

    const gameOverTitle = this.add
      .text(width / 2, 172, 'GAME\nOVER', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '78px',
        color: '#ffffff',
        align: 'center',
        lineSpacing: 12,
      })
      .setOrigin(0.5)
      .setAlpha(0);

    const scoreNote = this.add
      .text(
        width / 2,
        296,
        `Score: ${this.correctCount} / 5  (Cần ít nhất 3/5 câu đúng để chiến thắng!)`,
        {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '20px',
          color: '#ff6e7f',
        }
      )
      .setOrigin(0.5)
      .setAlpha(0);

    const dialogueTxt = this.add
      .text(width / 2 - 330, 355, '', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '25px',
        fontStyle: 'bold',
        color: '#ffffff',
        lineSpacing: 12,
        wordWrap: { width: 660 },
      })
      .setOrigin(0, 0);

    root.add([gameOverTitle, scoreNote, dialogueTxt]);

    this.tweens.add({ targets: [gameOverTitle, scoreNote], alpha: 1, duration: 950 });

    const fullText =
      '* You cannot give up just yet...\n' +
      '* "Hard work is the mother of good luck."\n' +
      '* Wanderer! Stay determined!';

    await this.wait(700);

    let charIdx = 0;
    this.typewriterTimer = this.time.addEvent({
      delay: 42,
      repeat: fullText.length - 1,
      callback: () => {
        charIdx += 1;
        const ch = fullText[charIdx - 1];
        dialogueTxt.setText(fullText.slice(0, charIdx));
        if (ch !== ' ' && ch !== '\n' && charIdx % 2 === 0) {
          audioManager.playSfx('sfx_voice_blip', 0.35, Phaser.Math.FloatBetween(0.95, 1.05));
        }
      },
    });

    await this.wait(fullText.length * 42 + 420);

    // 5. Classic Undertale Yellow-Highlighted Choice Menu with Floating Red SOUL Cursor!
    const cursorHeart = this.add.image(width / 2 - 220, 560, 'soul_heart', 0).setScale(1.1);

    const retryTxt = this.add
      .text(width / 2 - 190, 560, 'RETRY BOSS (TRY AGAIN)', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '22px',
        color: '#ffff44',
      })
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true });

    const hubTxt = this.add
      .text(width / 2 - 190, 616, 'RETURN TO MAP HUB', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '20px',
        color: '#cccccc',
      })
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true });

    retryTxt.on('pointerover', () => {
      cursorHeart.setY(560);
      retryTxt.setColor('#ffff44');
      hubTxt.setColor('#cccccc');
      audioManager.playSfx('sfx_interact_chime', 0.35);
    });
    hubTxt.on('pointerover', () => {
      cursorHeart.setY(616);
      hubTxt.setColor('#ffff44');
      retryTxt.setColor('#cccccc');
      audioManager.playSfx('sfx_interact_chime', 0.35);
    });

    retryTxt.on('pointerdown', () => {
      audioManager.playSfx('sfx_interact_chime', 0.65);
      this.scene.restart();
    });
    hubTxt.on('pointerdown', () => {
      audioManager.playSfx('sfx_interact_chime', 0.65);
      this.goToWorldMap(1, true);
    });

    root.add([cursorHeart, retryTxt, hubTxt]);
  }

  // ===========================================================================
  // 8. KEYBOARD, PRESENTER HUB & SCENE NAVIGATION
  // ===========================================================================
  private handleKeyDown(ev: KeyboardEvent): void {
    // Ignore global hotkeys while typing in Short Answer input
    if (document.activeElement === this.domInput) return;

    // Guard QTE captures Space/Enter before any other action.
    if (
      this.guardActive &&
      (ev.key === ' ' || ev.code === 'Space' || ev.key === 'Enter')
    ) {
      ev.preventDefault();
      this.resolveGuard(true);
      return;
    }

    if (ev.key.toLowerCase() === 'f') {
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
      return;
    }

    if (this.phase === 'INTRO' && (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'Escape')) {
      this.introSkipped = true;
      return;
    }

    if (this.phase === 'RESULT_WAIT' && (ev.key === ' ' || ev.key === 'Enter')) {
      this.onContinueCallback?.();
      return;
    }

    if (this.phase === 'FAIL' && (ev.key === ' ' || ev.key === 'Enter')) {
      this.scene.restart();
      return;
    }

    if (this.phase === 'QUESTION') {
      const q = BOSS_QUESTIONS[this.currentRoundIdx];
      if (q.type === 'mcq' && q.options) {
        const k = ev.key.toLowerCase();
        const map: Record<string, number> = { a: 0, b: 1, c: 2, d: 3 };
        if (k in map && map[k] < q.options.length) {
          this.submitAnswer(map[k] === q.answerIndex, q, false);
          return;
        }
      }
    }

    // Presenter hotkeys 1-5 jump cleanly back to Exploration Maps 1-5!
    if (ev.key >= '1' && ev.key <= '5' && this.phase !== 'ANIMATING') {
      this.goToWorldMap(Number(ev.key), false);
    } else if (ev.key.toLowerCase() === 'm' || ev.key === 'Escape') {
      if (this.phase === 'QUESTION' || this.phase === 'RESULT_WAIT') {
        this.toggleHubOverlay();
      }
    }
  }

  private toggleHubOverlay(): void {
    if (this.hubOverlay) {
      this.hubOverlay.destroy();
      this.hubOverlay = null;
      if (this.domInput) this.domInput.style.display = '';
      return;
    }
    if (this.domInput) this.domInput.style.display = 'none';

    const { width, height } = this.scale;
    const modal = this.add.container(width / 2, height / 2).setDepth(920);
    this.hubOverlay = modal;

    const shade = this.add.rectangle(0, 0, width, height, 0x090510, 0.78).setInteractive();
    shade.on('pointerdown', () => this.toggleHubOverlay());

    const panelW = 900;
    const panelH = 460;
    const panel = this.add
      .nineslice(0, 0, 'hud_frame', 0, panelW, panelH, 16, 16, 16, 16)
      .setOrigin(0.5)
      .setInteractive();

    const title = this.add
      .text(0, -panelH / 2 + 38, 'PRESENTER MAP HUB — JUMP TO ANY STAGE (1–6)', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '18px',
        color: '#ffd97d',
      })
      .setOrigin(0.5);

    const closeBtn = this.createActionButton(
      panelW / 2 - 68,
      -panelH / 2 + 38,
      92,
      36,
      '✕ CLOSE',
      0x5e2832,
      0x823645,
      '#fff5e6',
      () => this.toggleHubOverlay()
    );
    modal.add([shade, panel, title, closeBtn]);

    const cardW = 266;
    const cardH = 148;
    MAPS_META.forEach((meta, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cx = (col - 1) * (cardW + 20);
      const cy = -58 + row * (cardH + 20) + 50;

      const btn = this.createActionButton(
        cx,
        cy,
        cardW,
        cardH,
        `[${meta.id}] ${meta.titleEn}\n${meta.titleVi}`,
        meta.id === 6 ? 0x45152c : 0x20172b,
        meta.id === 6 ? 0x6b2042 : 0x35254a,
        '#fff6e0',
        () => {
          this.toggleHubOverlay();
          if (meta.id === 6) this.scene.restart();
          else this.goToWorldMap(meta.id, false);
        }
      );
      modal.add(btn);
    });
  }

  private goToWorldMap(mapId: number, toTitle: boolean): void {
    this.removeDomInput();
    this.cameras.main.fadeOut(280, 10, 6, 16);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (toTitle) {
        this.scene.start('TitleScene');
      } else {
        gameState.currentMapId = mapId;
        this.scene.start('WorldScene', { mapId });
        if (!this.scene.isActive('UIScene')) {
          this.scene.launch('UIScene');
        }
      }
    });
  }

  // ===========================================================================
  // UI BUTTON HELPERS
  // ===========================================================================
  private createMiniBtn(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    onClick: () => void
  ): Phaser.GameObjects.Text {
    const g = this.add.graphics().setDepth(51);
    const draw = (hover: boolean) => {
      g.clear();
      g.fillStyle(hover ? 0x45324e : 0x2b1e33, 0.96);
      g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 5);
      g.lineStyle(2, hover ? 0xffe27a : 0x8f6b3e, 1);
      g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 5);
    };
    draw(false);

    const txt = this.add
      .text(x, y, label, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '11px',
        color: '#fff3c4',
      })
      .setOrigin(0.5)
      .setDepth(52);

    const hit = this.add.zone(x, y, w, h).setDepth(53).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', () => {
      audioManager.playSfx('sfx_interact_chime', 0.45);
      onClick();
    });
    return txt;
  }

  private createActionButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    baseColor: number,
    hoverColor: number,
    textColor: string,
    onClick: () => void
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    const draw = (hover: boolean) => {
      g.clear();
      g.fillStyle(hover ? hoverColor : baseColor, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
      g.lineStyle(2, hover ? 0xfff3b0 : 0xd4972a, 1);
      g.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
    };
    draw(false);

    const txt = this.add
      .text(0, 0, label, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: textColor,
        align: 'center',
        wordWrap: { width: w - 18 },
      })
      .setOrigin(0.5);

    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', () => {
      audioManager.playSfx('sfx_interact_chime', 0.45);
      onClick();
    });

    c.add([g, txt, hit]);
    return c;
  }
}
