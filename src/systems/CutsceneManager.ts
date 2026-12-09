import Phaser from 'phaser';
import { GameEvents, type ChestEntity } from '../types';
import { audioManager } from './AudioManager';
import type { CameraRig } from './CameraRig';
import { PixelFX } from './PixelFX';

export class CutsceneManager {
  private scene: Phaser.Scene;
  private cameraRig: CameraRig;
  private pixelFX: PixelFX;
  private activeScroll: Phaser.GameObjects.Sprite | null = null;
  private activeAura: Phaser.GameObjects.Image | null = null;
  private activeExclamation: Phaser.GameObjects.Image | null = null;

  constructor(scene: Phaser.Scene, cameraRig: CameraRig) {
    this.scene = scene;
    this.cameraRig = cameraRig;
    this.pixelFX = new PixelFX(scene, 9500);
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.scene.time.delayedCall(ms, () => resolve());
    });
  }

  /**
   * Upgraded Multi-Angle Sequence A: Open Chest & Reveal Ancient Scroll (~2.75s)
   * Angle 1 (0.00-0.42s): Establishing Dutch Push (zoom 1.0x -> 1.75x, tilt -1.8deg, letterbox in, '!')
   * Angle 2 (0.42-0.95s): Close-Up Side-Angle Cut-In (Wanderer's hand reaching for vibrating glowing lock!)
   * Angle 3 (0.95-1.35s): Anime Impact Frame (pixelfx 2 white + 2 inverted!) + 45ms Hitstop + Chest Burst
   * Angle 4 (1.35-2.15s): Low-Angle Scroll Tracking Crane Shot (pan chest.y-25, zoom 2.30x, +1.2deg tilt, rings)
   * Angle 5 (2.15-2.75s): Hero Eyes Reaction Cut-In ("ANCIENT SCROLL FOUND!") -> Dim -> Unfurl Quiz!
   */
  public async playChestCutscene(
    player: Phaser.GameObjects.Sprite,
    chest: ChestEntity
  ): Promise<void> {
    audioManager.duckBgm(true);
    const screenCX = this.scene.scale.width / 2;
    const screenCY = this.scene.scale.height / 2;

    // =========================================================================
    // ANGLE 1: 0.00s - 0.42s — Establishing Dutch Push & Lock
    // =========================================================================
    this.facePlayerToward(player, chest.x, chest.y);
    audioManager.playSfx('sfx_interact_chime', 0.65);

    this.scene.game.events.emit(GameEvents.LETTERBOX_TOGGLE, true, 320);

    this.activeExclamation = this.scene.add
      .image(player.x, player.y - 20, 'vfx', 7)
      .setDepth(9000)
      .setScale(0.2);
    this.scene.tweens.add({
      targets: this.activeExclamation,
      y: player.y - 26,
      scale: 1.05,
      duration: 190,
      ease: 'Back.easeOut',
    });

    await this.cameraRig.panAndZoomTo(
      chest.x,
      chest.y - 10,
      1.78,
      400,
      'Cubic.easeOut',
      -0.032 // Subtle cinematic Dutch angle!
    );

    // =========================================================================
    // ANGLE 2: 0.42s - 0.95s — Dramatic Side-Angle Close-Up Cut-In (Hand on Latch)
    // =========================================================================
    if (this.activeExclamation) {
      this.scene.tweens.add({
        targets: this.activeExclamation,
        alpha: 0,
        duration: 120,
        onComplete: () => {
          this.activeExclamation?.destroy();
          this.activeExclamation = null;
        },
      });
    }

    audioManager.playSfx('sfx_chest_creak_charge', 0.72);
    chest.sprite.play(chest.isGrand ? 'grand_chest_shake' : 'chest_shake');

    // Slide in dramatic close-up pixel Cut-In Panel (Angle 2: Side-angle lock!)
    this.scene.game.events.emit(GameEvents.SHOW_CUTIN, {
      frame: 0,
      caption: 'UNLOCKING ANCIENT SEAL...',
      accent: '#ffd97d',
      side: 'left',
    });

    // Converging golden energy motes into chest lock
    this.pixelFX.playRuneConverge(screenCX, screenCY + 24, '#ffd97d', 0.46);

    const squashTween = this.scene.tweens.add({
      targets: chest.sprite,
      scaleX: 1.14,
      scaleY: 0.86,
      duration: 75,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
    });

    this.cameraRig.shakePixels(1.0, 220);
    await this.wait(260);
    this.cameraRig.shakePixels(2.2, 220);
    await this.wait(240);
    squashTween.stop();
    chest.sprite.setScale(1, 1);
    this.scene.game.events.emit(GameEvents.HIDE_CUTIN);

    // =========================================================================
    // ANGLE 3: 0.95s - 1.35s — Anime Impact Frame (pixelfx) + Overhead Burst
    // =========================================================================
    await this.cameraRig.hitstop(45);

    audioManager.playSfx('sfx_chest_burst', 0.82);
    chest.sprite.play(chest.isGrand ? 'grand_chest_burst' : 'chest_burst');

    // Snap camera level (0 rad) + Punch Zoom + pixelfx Anime Impact Frame!
    this.cameraRig.setRotationInstant(0);
    this.pixelFX.playImpactFrame(screenCX, screenCY + 20, '#140c1e', '#fffbe6');
    this.cameraRig.shakePixels(5.2, 260);
    this.cameraRig.panAndZoomTo(chest.x, chest.y - 12, 2.05, 160, 'Back.easeOut', 0);

    this.scene.tweens.add({
      targets: chest.sprite,
      scaleX: 1.22,
      scaleY: 1.22,
      duration: 95,
      yoyo: true,
      ease: 'Quad.easeOut',
    });

    // Burst 36 golden pixel sparks & diamonds in an arc
    const dustEmitter = this.scene.add.particles(chest.x, chest.y - 4, 'vfx', {
      frame: [1, 2, 11],
      speed: { min: 40, max: 110 },
      angle: { min: 195, max: 345 },
      gravityY: 145,
      lifespan: { min: 480, max: 820 },
      scale: { start: 1.15, end: 0.15 },
      alpha: { start: 1, end: 0 },
      emitting: false,
    });
    dustEmitter.setDepth(8500);
    dustEmitter.explode(36);
    this.scene.time.delayedCall(920, () => dustEmitter.destroy());

    await this.wait(340);

    // =========================================================================
    // ANGLE 4: 1.35s - 2.15s — Low-Angle Rising Scroll Tracking Shot
    // =========================================================================
    audioManager.playSfx('sfx_scroll_magic_rise', 0.75);

    this.activeAura = this.scene.add
      .image(chest.x, chest.y - 2, 'vfx', 0)
      .setDepth(8600)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(chest.isGrand ? 0xffd24c : 0xffe891)
      .setScale(0.4)
      .setAlpha(0);

    this.activeScroll = this.scene.add
      .sprite(chest.x, chest.y - 2, 'scroll', chest.isGrand ? 4 : 0)
      .setDepth(8700)
      .setScale(0.35);
    this.activeScroll.play(chest.isGrand ? 'grand_scroll_float' : 'scroll_float');

    this.scene.tweens.add({
      targets: [this.activeScroll, this.activeAura],
      y: chest.y - 25,
      duration: 620,
      ease: 'Back.easeOut',
    });
    this.scene.tweens.add({
      targets: this.activeScroll,
      scale: chest.isGrand ? 1.35 : 1.18,
      angle: { from: -12, to: 5 },
      duration: 680,
      ease: 'Cubic.easeOut',
    });
    this.scene.tweens.add({
      targets: this.activeAura,
      scale: chest.isGrand ? 3.4 : 2.7,
      alpha: 0.88,
      duration: 500,
      ease: 'Quad.easeOut',
    });

    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(110 + i * 180, () => {
        const ring = this.scene.add
          .image(chest.x, chest.y - 23, 'vfx', 8)
          .setDepth(8650)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(chest.isGrand ? 0xffe066 : 0xfff3b0)
          .setScale(0.4)
          .setAlpha(0.95);
        this.scene.tweens.add({
          targets: ring,
          scale: 3.1,
          alpha: 0,
          duration: 520,
          ease: 'Cubic.easeOut',
          onComplete: () => ring.destroy(),
        });
      });
    }

    await this.cameraRig.panAndZoomTo(
      chest.x,
      chest.y - 25,
      2.3,
      740,
      'Cubic.easeInOut',
      0.022 // Heroic upward tilt tracking the levitating scroll!
    );

    // =========================================================================
    // ANGLE 5: 2.15s - 2.75s — Hero Eyes Reaction Cut-In -> Pickup -> Unfurl
    // =========================================================================
    this.scene.game.events.emit(GameEvents.SHOW_CUTIN, {
      frame: 1,
      caption: 'ANCIENT SCROLL ACQUIRED!',
      accent: '#5ee6ff',
      side: 'right',
    });
    this.scene.game.events.emit(GameEvents.DIM_TOGGLE, true, 360);

    player.play('wanderer_pickup');
    audioManager.playSfx('sfx_paper_unfurl', 0.72);

    if (this.activeScroll) {
      this.scene.tweens.add({
        targets: this.activeScroll,
        y: chest.y - 32,
        scale: 1.75,
        alpha: 0,
        duration: 460,
        ease: 'Back.easeIn',
      });
    }
    if (this.activeAura) {
      this.scene.tweens.add({
        targets: this.activeAura,
        scale: 3.8,
        alpha: 0,
        duration: 420,
        ease: 'Quad.easeOut',
      });
    }

    await this.wait(520);
    this.scene.game.events.emit(GameEvents.HIDE_CUTIN);
    this.cleanupScrollProps();

    this.scene.game.events.emit(GameEvents.OPEN_SCROLL_QUIZ, chest.questionId);
  }

  public async exitChestCutscene(player: Phaser.GameObjects.Sprite): Promise<void> {
    this.cleanupScrollProps();
    player.play('wanderer_idle_down');
    this.scene.game.events.emit(GameEvents.HIDE_CUTIN);
    this.scene.game.events.emit(GameEvents.DIM_TOGGLE, false, 300);
    this.scene.game.events.emit(GameEvents.LETTERBOX_TOGGLE, false, 360);
    await this.cameraRig.restoreToPlayer(player, 480);
    audioManager.duckBgm(false);
  }

  /**
   * Upgraded Sequence C: Dramatic Portal Awakening (~2.1s)
   * Sweeping angled dolly -> Converging PixelFX rune circle -> Skyward Cyan/Gold Beam -> Crane back!
   */
  public async playPortalUnlockCutscene(
    player: Phaser.GameObjects.Sprite,
    portal: Phaser.GameObjects.Sprite,
    portalGlow: Phaser.GameObjects.Image
  ): Promise<void> {
    const screenCX = this.scene.scale.width / 2;
    const screenCY = this.scene.scale.height / 2;

    this.scene.game.events.emit(GameEvents.LETTERBOX_TOGGLE, true, 260);
    await this.cameraRig.panAndZoomTo(portal.x, portal.y, 1.65, 580, 'Cubic.easeInOut', 0.025);

    // Converging rune circle before ignition!
    audioManager.playSfx('sfx_staff_charge', 0.55);
    await this.pixelFX.playRuneConverge(screenCX, screenCY, '#5ee6ff', 0.36);

    // Portal Burst Ignition + Vertical Skyward Energy Pillar!
    audioManager.playSfx('sfx_portal_open', 0.85);
    portal.play('portal_ignited');
    this.cameraRig.setRotationInstant(0);
    this.pixelFX.playImpactFrame(screenCX, screenCY, '#0b1829', '#d8f9ff');
    this.cameraRig.shakePixels(3.8, 250);

    const skyPillar = this.scene.add
      .rectangle(portal.x, portal.y - 80, 18, 180, 0x7df3ff, 0.85)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(8550);
    this.scene.tweens.add({
      targets: skyPillar,
      scaleX: 2.2,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: () => skyPillar.destroy(),
    });

    this.scene.tweens.add({
      targets: portalGlow,
      alpha: 0.92,
      scale: 3.5,
      duration: 450,
      ease: 'Back.easeOut',
    });

    const portalParticles = this.scene.add.particles(portal.x, portal.y, 'vfx', {
      frame: [1, 2, 9],
      speed: { min: 30, max: 95 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 450, max: 850 },
      scale: { start: 1.25, end: 0.1 },
      alpha: { start: 1, end: 0 },
      tint: [0x5ee6ff, 0xffd97d, 0xffffff],
      emitting: false,
    });
    portalParticles.setDepth(8600);
    portalParticles.explode(36);
    this.scene.time.delayedCall(920, () => portalParticles.destroy());

    this.scene.game.events.emit(
      GameEvents.SHOW_BANNER,
      'PORTAL UNLOCKED! — CỔNG DỊCH CHUYỂN ĐÃ MỞ!',
      '#5ee6ff'
    );

    await this.wait(680);

    this.scene.game.events.emit(GameEvents.LETTERBOX_TOGGLE, false, 300);
    await this.cameraRig.restoreToPlayer(player, 580);
  }

  private facePlayerToward(
    player: Phaser.GameObjects.Sprite,
    tx: number,
    ty: number
  ): void {
    const dx = tx - player.x;
    const dy = ty - player.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      player.play(dx < 0 ? 'wanderer_idle_left' : 'wanderer_idle_right');
    } else {
      player.play(dy < 0 ? 'wanderer_idle_up' : 'wanderer_idle_down');
    }
  }

  private cleanupScrollProps(): void {
    this.activeScroll?.destroy();
    this.activeScroll = null;
    this.activeAura?.destroy();
    this.activeAura = null;
    this.activeExclamation?.destroy();
    this.activeExclamation = null;
  }
}
