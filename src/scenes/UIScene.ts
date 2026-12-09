import Phaser from 'phaser';
import { getMapMeta, MAPS_META } from '../data/mapsMeta';
import { audioManager } from '../systems/AudioManager';
import { gameState } from '../systems/GameState';
import { GameEvents, type MapMeta, type QuestionData } from '../types';

export class UIScene extends Phaser.Scene {
  // Cinematic overlays
  private topBar!: Phaser.GameObjects.Rectangle;
  private botBar!: Phaser.GameObjects.Rectangle;
  private dimmer!: Phaser.GameObjects.Rectangle;

  // HUD elements
  private hudRoot!: Phaser.GameObjects.Container;
  private mapTitleText!: Phaser.GameObjects.Text;
  private mapSubText!: Phaser.GameObjects.Text;
  private chestProgressText!: Phaser.GameObjects.Text;
  private kpValueText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private muteBtnText!: Phaser.GameObjects.Text;
  private hotbarButtons: {
    id: number;
    bg: Phaser.GameObjects.Graphics;
    label: Phaser.GameObjects.Text;
  }[] = [];

  private displayedKP = 0;

  // Toast banner
  private bannerContainer!: Phaser.GameObjects.Container;
  private bannerBg!: Phaser.GameObjects.Graphics;
  private bannerText!: Phaser.GameObjects.Text;
  private bannerTimer?: Phaser.Time.TimerEvent;

  // Modals & Cut-Ins
  private cutinContainer: Phaser.GameObjects.Container | null = null;
  private scrollModal: Phaser.GameObjects.Container | null = null;
  private hubModal: Phaser.GameObjects.Container | null = null;
  private victoryModal: Phaser.GameObjects.Container | null = null;

  // Active quiz state
  private activeQuestion: QuestionData | null = null;
  private attemptsOnCurrent = 0;
  private quizSolved = false;
  private countdownEvent?: Phaser.Time.TimerEvent;

  constructor() {
    super('UIScene');
  }

  public create(): void {
    const { width, height } = this.scale;
    this.displayedKP = gameState.totalKP;

    // 1. Background Dimmer (45% opacity during scroll quiz)
    this.dimmer = this.add
      .rectangle(width / 2, height / 2, width, height, 0x090610, 0)
      .setDepth(50);

    // 2. Cinematic Letterbox Bars (10% screen height = 72px top & bottom)
    const barH = Math.round(height * 0.1);
    this.topBar = this.add
      .rectangle(width / 2, -barH / 2, width, barH, 0x090610, 1)
      .setDepth(60);
    this.botBar = this.add
      .rectangle(width / 2, height + barH / 2, width, barH, 0x090610, 1)
      .setDepth(60);

    // 3. Persistent Classroom HUD
    this.buildHUD();
    this.buildToastBanner();

    // Sync initial map metadata immediately
    this.refreshMapHUD(getMapMeta(gameState.currentMapId));
    this.refreshKPHUD(false);

    // 4. Register Game Events
    this.game.events.on(GameEvents.MAP_LOADED, this.onMapLoaded, this);
    this.game.events.on(GameEvents.LETTERBOX_TOGGLE, this.onLetterboxToggle, this);
    this.game.events.on(GameEvents.DIM_TOGGLE, this.onDimToggle, this);
    this.game.events.on(GameEvents.OPEN_SCROLL_QUIZ, this.onOpenScrollQuiz, this);
    this.game.events.on(GameEvents.SHOW_BANNER, this.onShowBanner, this);
    this.game.events.on(GameEvents.SHOW_CUTIN, this.onShowCutin, this);
    this.game.events.on(GameEvents.HIDE_CUTIN, this.onHideCutin, this);
    this.game.events.on(GameEvents.TOGGLE_MAP_HUB, this.toggleMapHub, this);
    this.game.events.on(GameEvents.SHOW_VICTORY, this.showVictoryModal, this);

    // Keyboard support inside open scroll quiz
    this.input.keyboard?.on('keydown', this.handleQuizKeyboard, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(GameEvents.MAP_LOADED, this.onMapLoaded, this);
      this.game.events.off(GameEvents.LETTERBOX_TOGGLE, this.onLetterboxToggle, this);
      this.game.events.off(GameEvents.DIM_TOGGLE, this.onDimToggle, this);
      this.game.events.off(GameEvents.OPEN_SCROLL_QUIZ, this.onOpenScrollQuiz, this);
      this.game.events.off(GameEvents.SHOW_BANNER, this.onShowBanner, this);
      this.game.events.off(GameEvents.SHOW_CUTIN, this.onShowCutin, this);
      this.game.events.off(GameEvents.HIDE_CUTIN, this.onHideCutin, this);
      this.game.events.off(GameEvents.TOGGLE_MAP_HUB, this.toggleMapHub, this);
      this.game.events.off(GameEvents.SHOW_VICTORY, this.showVictoryModal, this);
      this.input.keyboard?.off('keydown', this.handleQuizKeyboard, this);
      this.stopCountdown();
    });
  }

  private buildHUD(): void {
    const { width, height } = this.scale;
    this.hudRoot = this.add.container(0, 0).setDepth(40);

    // --- TOP-LEFT MAP PANEL ---
    const leftPanel = this.add.nineslice(16, 14, 'hud_frame', 0, 420, 74, 14, 14, 14, 14).setOrigin(0, 0);
    this.mapTitleText = this.add.text(32, 22, 'EX. 1 — HALL OF LEGENDS', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '15px',
      color: '#ffd97d',
    });
    this.mapSubText = this.add.text(32, 43, 'Quảng Trường Danh Nhân', {
      fontFamily: '"Chakra Petch", "VT323", monospace',
      fontSize: '16px',
      color: '#e8d6b3',
    });
    this.chestProgressText = this.add
      .text(420, 46, '🗝 0 / 3', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#fff2a6',
      })
      .setOrigin(1, 0.5);

    this.hudRoot.add([leftPanel, this.mapTitleText, this.mapSubText, this.chestProgressText]);

    // --- TOP-RIGHT KNOWLEDGE POINTS & PRESENTER CONTROLS ---
    const rightPanel = this.add
      .nineslice(width - 16, 14, 'hud_frame', 0, 405, 74, 14, 14, 14, 14)
      .setOrigin(1, 0);

    const kpLabel = this.add.text(width - 404, 22, 'KNOWLEDGE POINTS', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '12px',
      color: '#c9b290',
    });
    this.kpValueText = this.add.text(width - 404, 41, '0 KP', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '23px',
      color: '#ffe169',
    });
    this.comboText = this.add
      .text(width - 216, 51, '', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ff9b54',
      })
      .setOrigin(0.5);

    this.hudRoot.add([rightPanel, kpLabel, this.kpValueText, this.comboText]);

    // Presenter action buttons (HUB, AUDIO, FULL)
    this.createSmallHudBtn(width - 152, 51, 56, 36, 'HUB', () => this.toggleMapHub());
    this.muteBtnText = this.createSmallHudBtn(width - 90, 51, 56, 36, 'SFX', () => {
      const muted = audioManager.toggleMute();
      this.muteBtnText.setText(muted ? 'MUTE' : 'SFX');
      this.muteBtnText.setColor(muted ? '#ff8b8b' : '#fff3c4');
    });
    this.createSmallHudBtn(width - 36, 51, 36, 36, '⛶', () => {
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
    });

    // --- BOTTOM QUICK-JUMP PRESENTER HOTBAR (1..6) ---
    const pillW = 114;
    const pillH = 30;
    const gap = 10;
    const totalW = MAPS_META.length * pillW + (MAPS_META.length - 1) * gap;
    const startX = (width - totalW) / 2;
    const y = height - 24;

    this.hotbarButtons = [];
    MAPS_META.forEach((meta, idx) => {
      const bx = startX + idx * (pillW + gap) + pillW / 2;
      const g = this.add.graphics();
      const label = this.add
        .text(bx, y, `[${meta.id}] Ex.${meta.id}`, {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#e8d6b3',
        })
        .setOrigin(0.5);

      const zone = this.add
        .zone(bx, y, pillW, pillH)
        .setInteractive({ useHandCursor: true });

      zone.on('pointerdown', () => {
        if (this.scrollModal || this.victoryModal) return;
        if (meta.id !== gameState.currentMapId) {
          this.game.events.emit(GameEvents.JUMP_TO_MAP, meta.id);
        }
      });

      this.hudRoot.add([g, label, zone]);
      this.hotbarButtons.push({ id: meta.id, bg: g, label });
    });

    this.refreshHotbar();
  }

  private createSmallHudBtn(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    onClick: () => void
  ): Phaser.GameObjects.Text {
    const g = this.add.graphics();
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
      .setOrigin(0.5);

    const hit = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', () => {
      audioManager.playSfx('sfx_interact_chime', 0.45);
      onClick();
    });

    this.hudRoot.add([g, txt, hit]);
    return txt;
  }

  private buildToastBanner(): void {
    const { width } = this.scale;
    this.bannerContainer = this.add.container(width / 2, 114).setDepth(75).setAlpha(0);
    this.bannerBg = this.add.graphics();
    this.bannerText = this.add
      .text(0, 0, '', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#fff3b0',
      })
      .setOrigin(0.5);
    this.bannerContainer.add([this.bannerBg, this.bannerText]);
  }

  private onShowBanner(message: string, accentHex = '#ffd97d'): void {
    this.bannerTimer?.remove(false);
    this.bannerText.setText(message).setColor(accentHex);

    const padX = 28;
    const bw = Math.max(360, this.bannerText.width + padX * 2);
    const bh = 44;
    const accent = Phaser.Display.Color.HexStringToColor(accentHex).color;

    this.bannerBg.clear();
    this.bannerBg.fillStyle(0x181122, 0.92);
    this.bannerBg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);
    this.bannerBg.lineStyle(2, accent, 0.95);
    this.bannerBg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);

    this.tweens.killTweensOf(this.bannerContainer);
    this.bannerContainer.setY(98).setAlpha(0);
    this.tweens.add({
      targets: this.bannerContainer,
      y: 114,
      alpha: 1,
      duration: 240,
      ease: 'Back.easeOut',
    });

    this.bannerTimer = this.time.delayedCall(2600, () => {
      this.tweens.add({
        targets: this.bannerContainer,
        alpha: 0,
        y: 102,
        duration: 300,
      });
    });
  }

  private onShowCutin(payload: {
    frame: number;
    caption: string;
    accent?: string;
    side?: 'left' | 'right';
  }): void {
    this.onHideCutin();
    const { width, height } = this.scale;
    const isLeft = payload.side !== 'right';
    const targetX = isLeft ? 236 : width - 236;
    const startX = isLeft ? -260 : width + 260;
    const y = height / 2 - 42;
    const accentHex = payload.accent ?? '#ffd97d';
    const accentNum = Phaser.Display.Color.HexStringToColor(accentHex).color;

    const c = this.add.container(startX, y).setDepth(85);
    this.cutinContainer = c;

    const frameW = 384;
    const frameH = 216;
    const bg = this.add.graphics();
    bg.fillStyle(0x100818, 0.96);
    bg.fillRoundedRect(-frameW / 2 - 6, -frameH / 2 - 6, frameW + 12, frameH + 44, 8);
    bg.lineStyle(4, accentNum, 1);
    bg.strokeRoundedRect(-frameW / 2 - 6, -frameH / 2 - 6, frameW + 12, frameH + 44, 8);

    const img = this.add
      .image(0, 0, 'cutin_frames', payload.frame)
      .setDisplaySize(frameW, frameH);

    const cap = this.add
      .text(0, frameH / 2 + 18, payload.caption, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '14px',
        color: accentHex,
      })
      .setOrigin(0.5);

    c.add([bg, img, cap]);
    c.setAngle(isLeft ? -2.2 : 2.2);

    this.tweens.add({
      targets: c,
      x: targetX,
      duration: 210,
      ease: 'Back.easeOut',
    });
  }

  private onHideCutin(): void {
    if (!this.cutinContainer) return;
    const old = this.cutinContainer;
    this.cutinContainer = null;
    this.tweens.add({
      targets: old,
      alpha: 0,
      scale: 0.9,
      duration: 150,
      onComplete: () => old.destroy(),
    });
  }

  private onMapLoaded(meta: MapMeta): void {
    this.closeHubModal();
    this.closeVictoryModal();
    this.refreshMapHUD(meta);
    this.refreshHotbar();
  }

  private refreshMapHUD(meta: MapMeta): void {
    const opened = gameState.getMapOpenedCount(meta.id);
    const total = meta.chestCount;
    this.mapTitleText.setText(`EX.${meta.id} — ${meta.titleEn.toUpperCase()}`);
    this.mapSubText.setText(meta.titleVi);
    this.chestProgressText.setText(
      opened >= total ? `✓ ${opened}/${total} DONE` : `🗝 ${opened}/${total}`
    );
    this.chestProgressText.setColor(opened >= total ? '#6ee895' : '#fff2a6');
    this.refreshHotbar();
  }

  private refreshHotbar(): void {
    const { width, height } = this.scale;
    const pillW = 114;
    const pillH = 30;
    const gap = 10;
    const totalW = MAPS_META.length * pillW + (MAPS_META.length - 1) * gap;
    const startX = (width - totalW) / 2;
    const y = height - 24;

    this.hotbarButtons.forEach((btn, idx) => {
      const bx = startX + idx * (pillW + gap) + pillW / 2;
      const isCurrent = btn.id === gameState.currentMapId;
      const done = gameState.isMapComplete(btn.id);

      btn.bg.clear();
      btn.bg.fillStyle(isCurrent ? 0x453118 : 0x1a1324, isCurrent ? 0.96 : 0.84);
      btn.bg.fillRoundedRect(bx - pillW / 2, y - pillH / 2, pillW, pillH, 6);
      btn.bg.lineStyle(2, isCurrent ? 0xf5c84c : done ? 0x52c779 : 0x524261, 1);
      btn.bg.strokeRoundedRect(bx - pillW / 2, y - pillH / 2, pillW, pillH, 6);

      const baseText = btn.id === 6 ? `[6] BOSS` : `[${btn.id}] Ex.${btn.id}`;
      btn.label.setText(done ? `${baseText} ✓` : baseText);
      btn.label.setColor(
        isCurrent ? '#ffe885' : done ? '#8af0aa' : btn.id === 6 ? '#ff9ca8' : '#c9bdd6'
      );
    });
  }

  private refreshKPHUD(animate: boolean): void {
    if (!animate) {
      this.displayedKP = gameState.totalKP;
      this.kpValueText.setText(`${this.displayedKP} KP`);
    } else {
      const counter = { val: this.displayedKP };
      this.tweens.add({
        targets: counter,
        val: gameState.totalKP,
        duration: 520,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          this.displayedKP = Math.round(counter.val);
          this.kpValueText.setText(`${this.displayedKP} KP`);
        },
      });
      this.tweens.add({
        targets: this.kpValueText,
        scale: 1.18,
        duration: 130,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    }

    if (gameState.combo >= 2) {
      this.comboText.setText(`⚡ x${gameState.combo} COMBO!`);
      this.tweens.add({
        targets: this.comboText,
        scale: { from: 1.3, to: 1.0 },
        duration: 240,
        ease: 'Back.easeOut',
      });
    } else {
      this.comboText.setText('');
    }
  }

  private onLetterboxToggle(show: boolean, duration = 350): void {
    const { height } = this.scale;
    const barH = Math.round(height * 0.1);
    this.tweens.add({
      targets: this.topBar,
      y: show ? barH / 2 : -barH / 2,
      duration,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: this.botBar,
      y: show ? height - barH / 2 : height + barH / 2,
      duration,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: this.hudRoot,
      alpha: show ? 0.15 : 1,
      duration: 260,
    });
  }

  private onDimToggle(show: boolean, duration = 320): void {
    this.tweens.add({
      targets: this.dimmer,
      fillAlpha: show ? 0.45 : 0,
      duration,
      ease: 'Quad.easeOut',
    });
  }

  // ===========================================================================
  // SEQUENCE B: UNFURLING SCROLL QUIZ MODAL
  // ===========================================================================
  private onOpenScrollQuiz(questionId: string): void {
    const q = gameState.getQuestionById(questionId);
    if (!q) return;

    this.closeScrollModal();
    this.activeQuestion = q;
    this.attemptsOnCurrent = 0;
    this.quizSolved = false;

    const { width, height } = this.scale;
    const panelW = 900;
    const panelH = 540;

    const modal = this.add.container(width / 2, height / 2).setDepth(100);
    this.scrollModal = modal;

    // Parchment 9-slice panel (starts folded horizontally and unfurls over 0.35s!)
    const parchment = this.add
      .nineslice(0, 0, 'scroll_panel', 0, panelW, panelH, 28, 28, 28, 28)
      .setOrigin(0.5);
    parchment.setScale(0.05, 1);

    // Two ornate wooden scroll end-rollers!
    const rollerScaleY = (panelH + 34) / 144;
    const leftRoller = this.add
      .image(-22, 0, 'scroll_roller')
      .setScale(1.15, rollerScaleY);
    const rightRoller = this.add
      .image(22, 0, 'scroll_roller')
      .setScale(1.15, rollerScaleY);

    // Inner content container (fades in as rollers unfurl)
    const content = this.add.container(0, 0).setAlpha(0);
    modal.add([parchment, content, leftRoller, rightRoller]);

    // Sequence B Unfurl Animation: easeOutCubic, 0.35s!
    this.tweens.add({
      targets: parchment,
      scaleX: 1,
      duration: 350,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: leftRoller,
      x: -panelW / 2 - 4,
      duration: 350,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: rightRoller,
      x: panelW / 2 + 4,
      duration: 350,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: content,
      alpha: 1,
      delay: 150,
      duration: 240,
    });

    // Header strip
    const headerBadge = this.add
      .text(0, -panelH / 2 + 34, q.exerciseLabel.toUpperCase(), {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '14px',
        color: '#8c3b2e',
      })
      .setOrigin(0.5);

    const titleText = this.add
      .text(0, -panelH / 2 + 60, q.scrollTitle, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#422416',
      })
      .setOrigin(0.5);

    const divider = this.add.graphics();
    divider.lineStyle(2, 0xc29e6d, 0.9);
    divider.lineBetween(-panelW / 2 + 64, -panelH / 2 + 82, panelW / 2 - 64, -panelH / 2 + 82);

    // Main question prompt (bold, huge, classroom projector legible!)
    const promptY = q.type === 'grand_quote' ? -142 : -146;
    const promptText = this.add
      .text(0, promptY, q.prompt, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: q.type === 'grand_quote' ? '32px' : '24px',
        fontStyle: 'bold',
        color: q.type === 'grand_quote' ? '#7a1f28' : '#24130b',
        align: 'center',
        wordWrap: { width: panelW - 120 },
      })
      .setOrigin(0.5);

    content.add([headerBadge, titleText, divider, promptText]);

    if (q.subPrompt) {
      const sub = this.add
        .text(0, q.type === 'grand_quote' ? -84 : -102, q.subPrompt, {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '18px',
          color: '#63432b',
          align: 'center',
          wordWrap: { width: panelW - 130 },
        })
        .setOrigin(0.5);
      content.add(sub);
    }

    // Wrong-answer red border flash overlay
    const errorFlash = this.add.graphics().setAlpha(0);
    errorFlash.lineStyle(6, 0xd63638, 1);
    errorFlash.strokeRoundedRect(-panelW / 2 + 4, -panelH / 2 + 4, panelW - 8, panelH - 8, 8);
    modal.add(errorFlash);

    // Cream-yellow Hint box (hidden until a wrong answer occurs!)
    const hintBox = this.add.container(0, 196).setAlpha(0);
    const hintBg = this.add.graphics();
    hintBg.fillStyle(0xfff5cc, 1);
    hintBg.fillRoundedRect(-panelW / 2 + 54, -30, panelW - 108, 60, 8);
    hintBg.lineStyle(2, 0xd4972a, 1);
    hintBg.strokeRoundedRect(-panelW / 2 + 54, -30, panelW - 108, 60, 8);
    const hintTxt = this.add
      .text(0, 0, q.hint, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#6e4510',
        align: 'center',
        wordWrap: { width: panelW - 140 },
      })
      .setOrigin(0.5);
    hintBox.add([hintBg, hintTxt]);
    content.add(hintBox);

    modal.setData('content', content);
    modal.setData('errorFlash', errorFlash);
    modal.setData('hintBox', hintBox);

    // Render interactive area by QuestionType
    if (q.type === 'mcq' && q.options) {
      this.renderMcqOptions(content, q, panelW, errorFlash, hintBox);
    } else if (q.type === 'tf') {
      this.renderTrueFalseOptions(content, q, errorFlash, hintBox);
    } else if (q.type === 'speaking') {
      this.renderSpeakingBonus(content, q, panelW);
    } else if (q.type === 'grand_quote') {
      this.renderGrandQuote(content, q, panelW);
    }
  }

  private renderMcqOptions(
    content: Phaser.GameObjects.Container,
    q: QuestionData,
    panelW: number,
    errorFlash: Phaser.GameObjects.Graphics,
    hintBox: Phaser.GameObjects.Container
  ): void {
    const opts = q.options ?? [];
    const btnW = panelW - 140;
    const btnH = opts.length <= 3 ? 52 : 44;
    const gap = opts.length <= 3 ? 14 : 10;
    const startY = opts.length <= 3 ? -48 : q.subPrompt ? -56 : -68;

    opts.forEach((optText, idx) => {
      const y = startY + idx * (btnH + gap);
      const btn = this.createParchmentButton(0, y, btnW, btnH, optText, () => {
        if (this.quizSolved) return;
        this.evaluateChoice(idx, q, content, errorFlash, hintBox);
      });
      btn.setData('optionIndex', idx);
      content.add(btn);
    });
  }

  private renderTrueFalseOptions(
    content: Phaser.GameObjects.Container,
    q: QuestionData,
    errorFlash: Phaser.GameObjects.Graphics,
    hintBox: Phaser.GameObjects.Container
  ): void {
    const btnW = 290;
    const btnH = 82;
    const y = 34;

    const trueBtn = this.createStyledChoiceButton(
      -175,
      y,
      btnW,
      btnH,
      '✓  TRUE (ĐÚNG)',
      0x2c6e49,
      0x3d8c5f,
      '#fffdf0',
      () => {
        if (!this.quizSolved) this.evaluateChoice(0, q, content, errorFlash, hintBox);
      }
    );
    const falseBtn = this.createStyledChoiceButton(
      175,
      y,
      btnW,
      btnH,
      '✕  FALSE (SAI)',
      0x9e2a35,
      0xc23845,
      '#fffdf0',
      () => {
        if (!this.quizSolved) this.evaluateChoice(1, q, content, errorFlash, hintBox);
      }
    );
    content.add([trueBtn, falseBtn]);
  }

  private renderSpeakingBonus(
    content: Phaser.GameObjects.Container,
    q: QuestionData,
    panelW: number
  ): void {
    const keywords = q.keywords ?? [];
    const selected = new Set<string>();

    const countText = this.add
      .text(0, -56, 'Keywords spoken: 0 / 3 (click chips as the student speaks!)', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#7a4b1f',
      })
      .setOrigin(0.5);
    content.add(countText);

    // 7 Keyword Chips arranged in 2 tidy rows
    const row1 = keywords.slice(0, 4);
    const row2 = keywords.slice(4);
    const chipW = 166;
    const chipH = 40;
    const gapX = 14;

    const placeRow = (items: string[], y: number) => {
      const totalW = items.length * chipW + (items.length - 1) * gapX;
      const sx = -totalW / 2 + chipW / 2;
      items.forEach((kw, i) => {
        const cx = sx + i * (chipW + gapX);
        const chip = this.add.container(cx, y);
        const bg = this.add.graphics();
        const txt = this.add
          .text(0, 0, kw, {
            fontFamily: '"Chakra Petch", "VT323", monospace',
            fontSize: '19px',
            fontStyle: 'bold',
            color: '#422416',
          })
          .setOrigin(0.5);

        const draw = (active: boolean) => {
          bg.clear();
          bg.fillStyle(active ? 0xd99b26 : 0xe8d3ad, 1);
          bg.fillRoundedRect(-chipW / 2, -chipH / 2, chipW, chipH, 8);
          bg.lineStyle(2, active ? 0x6b3e0a : 0x9c7b52, 1);
          bg.strokeRoundedRect(-chipW / 2, -chipH / 2, chipW, chipH, 8);
          txt.setText(active ? `✓ ${kw}` : kw);
          txt.setColor(active ? '#1d100a' : '#422416');
        };
        draw(false);

        const hit = this.add
          .zone(0, 0, chipW, chipH)
          .setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => {
          if (this.quizSolved) return;
          if (selected.has(kw)) selected.delete(kw);
          else selected.add(kw);
          audioManager.playSfx('sfx_interact_chime', 0.45, selected.has(kw) ? 1.15 : 0.9);
          draw(selected.has(kw));
          const ok = selected.size >= 3;
          countText.setText(
            ok
              ? `★ Great! ${selected.size} / 7 keywords used — Ready to claim KP!`
              : `Keywords spoken: ${selected.size} / 3 (click chips as the student speaks!)`
          );
          countText.setColor(ok ? '#226b3a' : '#7a4b1f');
        });

        chip.add([bg, txt, hit]);
        content.add(chip);
      });
    };

    placeRow(row1, -12);
    placeRow(row2, 36);

    // Model answer reveal panel
    const modelBox = this.add
      .text(0, 92, '', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#204e38',
        align: 'center',
        backgroundColor: '#e2f5e6',
        padding: { x: 14, y: 8 },
        wordWrap: { width: panelW - 140 },
      })
      .setOrigin(0.5)
      .setVisible(false);
    content.add(modelBox);

    const revealBtn = this.createStyledChoiceButton(
      -175,
      146,
      300,
      46,
      '👁  REVEAL MODEL ANSWER',
      0x4e3b2b,
      0x6b513c,
      '#fff2cc',
      () => {
        audioManager.playSfx('sfx_paper_unfurl', 0.55);
        modelBox.setText(q.modelAnswer ?? '').setVisible(true);
      }
    );

    const claimBtn = this.createStyledChoiceButton(
      175,
      146,
      300,
      46,
      '★  VERIFY & CLAIM +100 KP',
      0x2c6e49,
      0x3a8f5f,
      '#fffdf0',
      () => {
        if (this.quizSolved) return;
        revealBtn.setVisible(false);
        claimBtn.setVisible(false);
        this.triggerQuizSuccess(q, q.kpFirstTry, true, content);
      }
    );

    content.add([revealBtn, claimBtn]);
  }

  private renderGrandQuote(
    content: Phaser.GameObjects.Container,
    q: QuestionData,
    panelW: number
  ): void {
    let timeLeft = 30;
    let running = false;

    const timerLabel = this.add
      .text(0, -10, '⏱  30s', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '36px',
        color: '#8c2b2b',
      })
      .setOrigin(0.5);

    const barW = panelW - 220;
    const barBg = this.add.graphics();
    barBg.fillStyle(0xd6be94, 1);
    barBg.fillRoundedRect(-barW / 2, 22, barW, 18, 6);
    barBg.lineStyle(2, 0x7c5730, 1);
    barBg.strokeRoundedRect(-barW / 2, 22, barW, 18, 6);

    const barFill = this.add.graphics();
    const redrawBar = () => {
      barFill.clear();
      const ratio = Math.max(0, timeLeft / 30);
      barFill.fillStyle(timeLeft <= 5 ? 0xc93636 : 0xd99b26, 1);
      if (ratio > 0) {
        barFill.fillRoundedRect(-barW / 2 + 2, 24, Math.max(6, (barW - 4) * ratio), 14, 4);
      }
      timerLabel.setText(timeLeft > 0 ? `⏱  ${timeLeft}s` : '⏱  TIME UP!');
      timerLabel.setColor(timeLeft <= 5 ? '#b82424' : '#7a3b14');
    };
    redrawBar();

    content.add([timerLabel, barBg, barFill]);

    const startPauseBtn = this.createStyledChoiceButton(
      -210,
      86,
      200,
      48,
      '▶  START 30s',
      0x4e3b2b,
      0x6e533e,
      '#fff4cc',
      () => {
        if (this.quizSolved) return;
        running = !running;
        const btnTxt = startPauseBtn.getAt(1) as Phaser.GameObjects.Text;
        btnTxt.setText(running ? '⏸  PAUSE' : '▶  RESUME');
        if (running && !this.countdownEvent) {
          this.countdownEvent = this.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => {
              if (!running || this.quizSolved) return;
              if (timeLeft > 0) {
                timeLeft -= 1;
                redrawBar();
                if (timeLeft <= 5 && timeLeft > 0) {
                  audioManager.playSfx('sfx_interact_chime', 0.35, 1.3);
                } else if (timeLeft === 0) {
                  audioManager.playSfx('sfx_portal_open', 0.55);
                  running = false;
                }
              }
            },
          });
        }
      }
    );

    const resetBtn = this.createStyledChoiceButton(
      -28,
      86,
      130,
      48,
      '↻ RESET',
      0x6b5643,
      0x856c55,
      '#fff4cc',
      () => {
        if (this.quizSolved) return;
        running = false;
        timeLeft = 30;
        redrawBar();
        const btnTxt = startPauseBtn.getAt(1) as Phaser.GameObjects.Text;
        btnTxt.setText('▶  START 30s');
      }
    );

    const awardBtn = this.createStyledChoiceButton(
      200,
      86,
      290,
      54,
      '★  +300 BONUS KP & FINISH',
      0xb82c38,
      0xd93d4a,
      '#fff4c2',
      () => {
        if (this.quizSolved) return;
        this.stopCountdown();
        this.triggerQuizSuccess(q, q.kpFirstTry, true, content);
      }
    );

    const tip = this.add
      .text(0, 148, q.hint, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '17px',
        color: '#63432b',
        align: 'center',
        wordWrap: { width: panelW - 140 },
      })
      .setOrigin(0.5);

    content.add([startPauseBtn, resetBtn, awardBtn, tip]);
  }

  private evaluateChoice(
    choiceIndex: number,
    q: QuestionData,
    content: Phaser.GameObjects.Container,
    errorFlash: Phaser.GameObjects.Graphics,
    hintBox: Phaser.GameObjects.Container
  ): void {
    if (choiceIndex === q.answerIndex) {
      const firstTry = this.attemptsOnCurrent === 0;
      const kp = firstTry ? q.kpFirstTry : q.kpRetry;
      this.triggerQuizSuccess(q, kp, firstTry, content);
    } else {
      // Wrong Answer Feedback: horizontal shake 6px (0.25s), subtle red border flash, reveal Hint!
      this.attemptsOnCurrent += 1;
      gameState.resetComboOnWrong();
      this.refreshKPHUD(false);
      audioManager.playSfx('sfx_wrong_buzz', 0.6);

      if (this.scrollModal) {
        const baseX = this.scale.width / 2;
        this.tweens.killTweensOf(this.scrollModal);
        this.scrollModal.setX(baseX);
        this.tweens.chain({
          targets: this.scrollModal,
          tweens: [
            { x: baseX - 6, duration: 50 },
            { x: baseX + 6, duration: 60 },
            { x: baseX - 5, duration: 55 },
            { x: baseX + 4, duration: 45 },
            { x: baseX, duration: 40 },
          ],
        });
      }

      errorFlash.setAlpha(0.9);
      this.tweens.add({
        targets: errorFlash,
        alpha: 0,
        duration: 360,
        ease: 'Quad.easeOut',
      });

      this.tweens.add({
        targets: hintBox,
        alpha: 1,
        duration: 240,
        ease: 'Cubic.easeOut',
      });
    }
  }

  private triggerQuizSuccess(
    q: QuestionData,
    kpAwarded: number,
    firstTry: boolean,
    content: Phaser.GameObjects.Container
  ): void {
    this.quizSolved = true;
    this.stopCountdown();
    gameState.markChestOpened(q.id, kpAwarded, firstTry);
    audioManager.playSfx('sfx_correct_kp', 0.78);

    // Update HUD rolling KP counter & map progress immediately
    this.refreshKPHUD(true);
    this.refreshMapHUD(getMapMeta(q.mapId));

    // 1. Stamp Embossed Crimson/Gold Verified Wax Seal onto the scroll!
    const seal = this.add
      .image(330, -148, 'seal')
      .setScale(2.8)
      .setAlpha(0)
      .setAngle(-18);
    content.add(seal);

    this.tweens.add({
      targets: seal,
      scale: 1.55,
      alpha: 1,
      angle: -8,
      duration: 240,
      ease: 'Back.easeOut',
    });

    // 2. Floating +KP Reward text + pixel lightning & star burst!
    const { width, height } = this.scale;
    const floatText = this.add
      .text(width / 2, height / 2 - 40, `+${kpAwarded} KP!`, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '42px',
        color: '#ffe169',
        stroke: '#2b151c',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(140);

    this.tweens.add({
      targets: floatText,
      y: height / 2 - 140,
      alpha: 0,
      scale: 1.25,
      duration: 1100,
      ease: 'Cubic.easeOut',
      onComplete: () => floatText.destroy(),
    });

    const kpBurst = this.add.particles(width / 2, height / 2 - 20, 'vfx', {
      frame: [1, 2, 11],
      speed: { min: 90, max: 260 },
      angle: { min: 0, max: 360 },
      gravityY: 160,
      lifespan: { min: 550, max: 950 },
      scale: { start: 2.2, end: 0.3 },
      alpha: { start: 1, end: 0 },
      emitting: false,
    });
    kpBurst.setDepth(135);
    kpBurst.explode(26);
    this.time.delayedCall(1000, () => kpBurst.destroy());

    // 3. Verified Answer Explanation Banner + Continue button
    const footer = this.add.container(0, 198).setAlpha(0);
    const fbg = this.add.graphics();
    fbg.fillStyle(0x1f4f36, 0.96);
    fbg.fillRoundedRect(-394, -40, 788, 80, 8);
    fbg.lineStyle(2, 0x8ef0b0, 1);
    fbg.strokeRoundedRect(-394, -40, 788, 80, 8);

    const expTxt = this.add
      .text(-364, 0, q.explanation || 'Verified! Well done!', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f0fff4',
        wordWrap: { width: 525 },
      })
      .setOrigin(0, 0.5);

    const nextBtn = this.createStyledChoiceButton(
      275,
      0,
      190,
      50,
      q.type === 'grand_quote' ? '★ VICTORY' : '▶ CONTINUE',
      0xd99b26,
      0xf5bd45,
      '#1c1108',
      () => this.finishAndCloseScroll(q, kpAwarded, firstTry)
    );

    footer.add([fbg, expTxt, nextBtn]);
    content.add(footer);

    this.tweens.add({
      targets: footer,
      alpha: 1,
      duration: 240,
      ease: 'Cubic.easeOut',
    });

    // Store resolver for Space/Enter quick continue!
    this.scrollModal?.setData('onContinue', () =>
      this.finishAndCloseScroll(q, kpAwarded, firstTry)
    );
  }

  private finishAndCloseScroll(
    q: QuestionData,
    kpAwarded: number,
    firstTry: boolean
  ): void {
    if (!this.scrollModal) return;
    const modal = this.scrollModal;
    this.scrollModal = null;
    this.activeQuestion = null;

    audioManager.playSfx('sfx_paper_unfurl', 0.5, 1.15);
    this.tweens.add({
      targets: modal,
      scaleX: 0.08,
      alpha: 0,
      duration: 220,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        modal.destroy();
        this.game.events.emit(GameEvents.QUIZ_RESOLVED, {
          questionId: q.id,
          kpAwarded,
          firstTry,
          isGrandQuote: q.type === 'grand_quote',
        });
      },
    });
  }

  private handleQuizKeyboard(ev: KeyboardEvent): void {
    if (!this.scrollModal || !this.activeQuestion) return;

    // Press Space or Enter after solving to continue immediately
    if (this.quizSolved) {
      if (ev.key === ' ' || ev.key === 'Enter') {
        const cb = this.scrollModal.getData('onContinue') as (() => void) | undefined;
        if (cb) {
          this.scrollModal.setData('onContinue', undefined);
          cb();
        }
      }
      return;
    }

    // Keyboard answer shortcuts for MCQ (A/B/C/D or 1/2/3/4) & True/False (T/F or 1/2)
    const key = ev.key.toLowerCase();
    const q = this.activeQuestion;
    let choiceIdx = -1;

    if (q.type === 'mcq' && q.options) {
      if (key === 'a' || key === '1') choiceIdx = 0;
      else if (key === 'b' || key === '2') choiceIdx = 1;
      else if (key === 'c' || key === '3') choiceIdx = 2;
      else if (key === 'd' || key === '4') choiceIdx = 3;
      if (choiceIdx >= q.options.length) choiceIdx = -1;
    } else if (q.type === 'tf') {
      if (key === 't' || key === '1') choiceIdx = 0;
      else if (key === 'f' || key === '2') choiceIdx = 1;
    }

    if (choiceIdx >= 0) {
      const content = this.scrollModal.getData('content') as Phaser.GameObjects.Container | undefined;
      const errorFlash = this.scrollModal.getData('errorFlash') as Phaser.GameObjects.Graphics | undefined;
      const hintBox = this.scrollModal.getData('hintBox') as Phaser.GameObjects.Container | undefined;
      if (content && errorFlash && hintBox) {
        this.evaluateChoice(choiceIdx, q, content, errorFlash, hintBox);
      }
    }
  }

  // ===========================================================================
  // PRESENTER MAP HUB OVERLAY (M / HUB BUTTON)
  // ===========================================================================
  private toggleMapHub(): void {
    if (this.scrollModal || this.victoryModal) return;
    if (this.hubModal) {
      this.closeHubModal();
      return;
    }

    const { width, height } = this.scale;
    const modal = this.add.container(width / 2, height / 2).setDepth(120);
    this.hubModal = modal;

    const shade = this.add
      .rectangle(0, 0, width, height, 0x090610, 0.72)
      .setInteractive();
    shade.on('pointerdown', () => this.closeHubModal());

    const panelW = 940;
    const panelH = 490;
    const panel = this.add
      .nineslice(0, 0, 'hud_frame', 0, panelW, panelH, 16, 16, 16, 16)
      .setOrigin(0.5)
      .setInteractive();

    const title = this.add
      .text(0, -panelH / 2 + 38, 'PRESENTER MAP HUB — UNIT 5I (EXERCISE 1 → 6)', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '20px',
        color: '#ffd97d',
      })
      .setOrigin(0.5);

    const closeBtn = this.createStyledChoiceButton(
      panelW / 2 - 66,
      -panelH / 2 + 38,
      92,
      36,
      '✕ CLOSE',
      0x5e2832,
      0x823645,
      '#fff5e6',
      () => this.closeHubModal()
    );

    modal.add([shade, panel, title, closeBtn]);

    const cardW = 282;
    const cardH = 156;
    const gapX = 20;
    const gapY = 20;

    MAPS_META.forEach((meta, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cx = (col - 1) * (cardW + gapX);
      const cy = -74 + row * (cardH + gapY) + 56;

      const opened = gameState.getMapOpenedCount(meta.id);
      const done = opened >= meta.chestCount;
      const isCurrent = meta.id === gameState.currentMapId;

      const card = this.add.container(cx, cy);
      const bg = this.add.graphics();
      const accent = Phaser.Display.Color.HexStringToColor(meta.accentColor).color;

      const draw = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x352645 : isCurrent ? 0x2c2138 : 0x1e1629, 1);
        bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 8);
        bg.lineStyle(hover || isCurrent ? 3 : 2, isCurrent ? 0xf5c84c : hover ? accent : done ? 0x52c779 : 0x5e4a69, 1);
        bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 8);
      };
      draw(false);

      const exLbl = this.add.text(-cardW / 2 + 16, -cardH / 2 + 12, `[${meta.id}] ${meta.exercise.toUpperCase()}`, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '13px',
        color: meta.accentColor,
      });
      const stat = this.add
        .text(cardW / 2 - 14, -cardH / 2 + 12, done ? `✓ ${opened}/${meta.chestCount}` : `${opened}/${meta.chestCount}`, {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '16px',
          fontStyle: 'bold',
          color: done ? '#74f09d' : '#ffd97d',
        })
        .setOrigin(1, 0);
      const nameEn = this.add.text(-cardW / 2 + 16, -cardH / 2 + 38, meta.titleEn, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fff6e5',
      });
      const nameVi = this.add.text(-cardW / 2 + 16, -cardH / 2 + 65, meta.titleVi, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '15px',
        color: '#d9c4a3',
      });
      const desc = this.add.text(-cardW / 2 + 16, -cardH / 2 + 92, meta.shortDesc, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '14px',
        color: '#a99db8',
        wordWrap: { width: cardW - 30 },
      });

      const hit = this.add
        .zone(0, 0, cardW, cardH)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => draw(true));
      hit.on('pointerout', () => draw(false));
      hit.on('pointerdown', () => {
        this.closeHubModal();
        if (meta.id !== gameState.currentMapId) {
          this.game.events.emit(GameEvents.JUMP_TO_MAP, meta.id);
        }
      });

      card.add([bg, exLbl, stat, nameEn, nameVi, desc, hit]);
      modal.add(card);
    });
  }

  private closeHubModal(): void {
    this.hubModal?.destroy();
    this.hubModal = null;
  }

  // ===========================================================================
  // VICTORY SUMMARY SCREEN (AFTER MAP 6 GRAND SCROLL)
  // ===========================================================================
  private showVictoryModal(): void {
    this.closeHubModal();
    this.closeVictoryModal();

    const { width, height } = this.scale;
    const modal = this.add.container(width / 2, height / 2).setDepth(130);
    this.victoryModal = modal;

    const shade = this.add.rectangle(0, 0, width, height, 0x090610, 0.78).setInteractive();
    const panelW = 860;
    const panelH = 540;
    const parchment = this.add
      .nineslice(0, 0, 'scroll_panel', 0, panelW, panelH, 28, 28, 28, 28)
      .setOrigin(0.5);

    const sealL = this.add.image(-335, -195, 'seal').setScale(1.15);
    const sealR = this.add.image(335, -195, 'seal').setScale(1.15);

    const heading = this.add
      .text(0, -208, 'QUEST COMPLETE!', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '36px',
        color: '#8f242e',
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(0, -162, 'Unit 5I: Benjamin Franklin — Certificate of Knowledge', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#4a2a18',
      })
      .setOrigin(0.5);

    const quote = this.add
      .text(0, -112, '“Hard work is the mother of good luck.” — Benjamin Franklin', {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '22px',
        fontStyle: 'italic',
        color: '#6e4514',
      })
      .setOrigin(0.5);

    // Stats Box
    const statsBg = this.add.graphics();
    statsBg.fillStyle(0xe8d3aa, 1);
    statsBg.fillRoundedRect(-360, -74, 720, 152, 10);
    statsBg.lineStyle(2, 0xb88b52, 1);
    statsBg.strokeRoundedRect(-360, -74, 720, 152, 10);

    const totalSolved = gameState.getTotalOpenedChests();
    const totalChests = gameState.getTotalChests();
    const stats = [
      { label: 'TOTAL KNOWLEDGE POINTS', value: `${gameState.totalKP} KP`, x: -240 },
      { label: 'SCROLLS DECODED', value: `${totalSolved} / ${totalChests}`, x: 0 },
      { label: 'MAX COMBO STREAK', value: `⚡ x${gameState.maxCombo}`, x: 240 },
    ];

    modal.add([shade, parchment, sealL, sealR, heading, sub, quote, statsBg]);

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
            fontSize: '28px',
            color: '#8c2828',
          })
          .setOrigin(0.5)
      );
    }

    // 6 Exercise Badges Row
    MAPS_META.forEach((meta, idx) => {
      const bx = -300 + idx * 120;
      const by = 118;
      const done = gameState.isMapComplete(meta.id);
      const pill = this.add.graphics();
      pill.fillStyle(done ? 0x2c6e49 : 0x736252, 1);
      pill.fillRoundedRect(bx - 52, by - 22, 104, 44, 8);
      pill.lineStyle(2, done ? 0xf5c84c : 0x4a3b2c, 1);
      pill.strokeRoundedRect(bx - 52, by - 22, 104, 44, 8);
      const lbl = this.add
        .text(bx, by, done ? `✓ Ex.${meta.id}` : `Ex.${meta.id}`, {
          fontFamily: '"Chakra Petch", "VT323", monospace',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#fff8e3',
        })
        .setOrigin(0.5);
      modal.add([pill, lbl]);
    });

    // Action buttons
    const hubBtn = this.createStyledChoiceButton(
      -155,
      202,
      270,
      54,
      '🗺  OPEN MAP HUB',
      0x4e3b2b,
      0x6b523d,
      '#fff4cc',
      () => {
        this.closeVictoryModal();
        this.toggleMapHub();
      }
    );

    const replayBtn = this.createStyledChoiceButton(
      155,
      202,
      270,
      54,
      '↻  REPLAY QUEST',
      0x2c6e49,
      0x3a8f5f,
      '#fffdf0',
      () => {
        this.closeVictoryModal();
        this.game.events.emit(GameEvents.RESTART_QUEST);
      }
    );

    modal.add([hubBtn, replayBtn]);

    // Celebratory golden confetti burst!
    const confetti = this.add.particles(width / 2, height / 2 - 120, 'vfx', {
      frame: [1, 2, 3, 6, 11],
      speed: { min: 100, max: 320 },
      angle: { min: 0, max: 360 },
      gravityY: 180,
      lifespan: 1400,
      scale: { start: 2.2, end: 0.4 },
      emitting: false,
    });
    confetti.setDepth(140);
    confetti.explode(45);
    this.time.delayedCall(1500, () => confetti.destroy());

    modal.setScale(0.85).setAlpha(0);
    this.tweens.add({
      targets: modal,
      scale: 1,
      alpha: 1,
      duration: 340,
      ease: 'Back.easeOut',
    });
  }

  private closeVictoryModal(): void {
    this.victoryModal?.destroy();
    this.victoryModal = null;
  }

  private closeScrollModal(): void {
    this.stopCountdown();
    this.scrollModal?.destroy();
    this.scrollModal = null;
  }

  private stopCountdown(): void {
    this.countdownEvent?.remove(false);
    this.countdownEvent = undefined;
  }

  // ===========================================================================
  // REUSABLE PIXEL PARCHMENT BUTTON HELPERS
  // ===========================================================================
  private createParchmentButton(
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    onClick: () => void
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(hover ? 0xf7df9c : 0xe9d4ac, 1);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
      bg.lineStyle(hover ? 3 : 2, hover ? 0xb56d14 : 0x997449, 1);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
    };
    draw(false);

    const lbl = this.add
      .text(-w / 2 + 22, 0, text, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#29160d',
        wordWrap: { width: w - 40 },
      })
      .setOrigin(0, 0.5);

    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', onClick);

    c.add([bg, lbl, hit]);
    return c;
  }

  private createStyledChoiceButton(
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    baseColor: number,
    hoverColor: number,
    textColor: string,
    onClick: () => void
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(hover ? hoverColor : baseColor, 1);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
      bg.lineStyle(2, hover ? 0xfff3b0 : 0xd4972a, 1);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
    };
    draw(false);

    const lbl = this.add
      .text(0, 0, text, {
        fontFamily: '"Chakra Petch", "VT323", monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: textColor,
      })
      .setOrigin(0.5);

    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', onClick);

    c.add([bg, lbl, hit]);
    return c;
  }
}
