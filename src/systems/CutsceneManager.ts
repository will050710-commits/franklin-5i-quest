import Phaser from 'phaser';
import { GameEvents, type ChestEntity } from '../types';
import { audioManager } from './AudioManager';
import type { CameraRig } from './CameraRig';

export class CutsceneManager {
  private scene: Phaser.Scene;
  private cameraRig: CameraRig;
  private activeScroll: Phaser.GameObjects.Sprite | null = null;
  private activeAura: Phaser.GameObjects.Image | null = null;
  private activeExclamation: Phaser.GameObjects.Image | null = null;

  constructor(scene: Phaser.Scene, cameraRig: CameraRig) {
    this.scene = scene;
    this.cameraRig = cameraRig;
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.scene.time.delayedCall(ms, () => resolve());
    });
  }

  /**
   * Sequence A: Open Chest & Reveal Ancient Scroll (~2.40s)
   * 0.00s - 0.40s: Lock & Frame (zoom 1.0x -> 1.85x, chest lower 1/3, letterbox in, '!' popup)
   * 0.40s - 0.70s: Anticipation (building shake 0.5px -> 1.5px, squash & stretch, light leak)
   * 0.70s - 1.05s: Chest Burst (40ms hitstop, 4px shake 0.25s, 1-frame white flash, 28 gold particles)
   * 1.05s - 1.85s: Scroll Reveal & Camera Pan (pan up chest.y - 24px, zoom 1.85x -> 2.15x, easeOutBack scroll + rings)
   * 1.85s - 2.40s: Pickup Transition (45% dim, wanderer_pickup, scroll zooms -> OPEN_SCROLL_QUIZ)
   */
  public async playChestCutscene(
    player: Phaser.GameObjects.Sprite,
    chest: ChestEntity
  ): Promise<void> {
    audioManager.duckBgm(true);

    // =========================================================================
    // PHASE 1: 0.00s - 0.40s — Lock & Frame
    // =========================================================================
    this.facePlayerToward(player, chest.x, chest.y);
    audioManager.playSfx('sfx_interact_chime', 0.65);

    // Slide letterbox bars in (10% height top & bottom)
    this.scene.game.events.emit(GameEvents.LETTERBOX_TOGGLE, true, 360);

    // Exclamation mark '!' pops over Wanderer's head
    this.activeExclamation = this.scene.add
      .image(player.x, player.y - 20, 'vfx', 7)
      .setDepth(9000)
      .setScale(0.2);
    this.scene.tweens.add({
      targets: this.activeExclamation,
      y: player.y - 26,
      scale: 1.0,
      duration: 200,
      ease: 'Back.easeOut',
    });

    // Camera lerp smoothly to chest, placed slightly in lower 1/3 (targetY = chest.y - 10px)
    await this.cameraRig.panAndZoomTo(chest.x, chest.y - 10, 1.85, 400, 'Cubic.easeOut');

    // =========================================================================
    // PHASE 2: 0.40s - 0.70s — Anticipation (300ms)
    // =========================================================================
    if (this.activeExclamation) {
      this.scene.tweens.add({
        targets: this.activeExclamation,
        alpha: 0,
        duration: 150,
        onComplete: () => {
          this.activeExclamation?.destroy();
          this.activeExclamation = null;
        },
      });
    }

    audioManager.playSfx('sfx_chest_creak_charge', 0.7);
    chest.sprite.play(chest.isGrand ? 'grand_chest_shake' : 'chest_shake');

    // Squash & stretch anticipation on the chest
    const squashTween = this.scene.tweens.add({
      targets: chest.sprite,
      scaleX: 1.12,
      scaleY: 0.88,
      duration: 75,
      yoyo: true,
      repeat: 1,
      ease: 'Sine.easeInOut',
    });

    // Escalating subtle shake (0.5px -> 1.5px)
    this.cameraRig.shakePixels(0.7, 150);
    await this.wait(150);
    this.cameraRig.shakePixels(1.6, 150);
    await this.wait(150);
    squashTween.stop();
    chest.sprite.setScale(1, 1);

    // =========================================================================
    // PHASE 3: 0.70s - 1.05s — Chest Burst (350ms)
    // =========================================================================
    // 40ms Hitstop for punchy impact!
    await this.cameraRig.hitstop(40);

    audioManager.playSfx('sfx_chest_burst', 0.8);
    chest.sprite.play(chest.isGrand ? 'grand_chest_burst' : 'chest_burst');

    // 1-frame bright white flash + crisp 4px decaying shake (0.25s)
    this.cameraRig.flashWhite(65, 0.65);
    this.cameraRig.shakePixels(4.2, 250);

    // Pop bounce on chest lid burst
    this.scene.tweens.add({
      targets: chest.sprite,
      scaleX: 1.18,
      scaleY: 1.18,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });

    // Explode 28 golden dust & spark pixel particles in an upward arc!
    const dustEmitter = this.scene.add.particles(chest.x, chest.y - 4, 'vfx', {
      frame: [1, 2],
      speed: { min: 35, max: 95 },
      angle: { min: 205, max: 335 },
      gravityY: 135,
      lifespan: { min: 450, max: 780 },
      scale: { start: 1.1, end: 0.2 },
      alpha: { start: 1, end: 0 },
      quantity: 28,
      emitting: false,
    });
    dustEmitter.setDepth(8500);
    dustEmitter.explode(28);
    this.scene.time.delayedCall(900, () => dustEmitter.destroy());

    await this.wait(310);

    // =========================================================================
    // PHASE 4: 1.05s - 1.85s — Scroll Reveal & Camera Pan (800ms)
    // =========================================================================
    audioManager.playSfx('sfx_scroll_magic_rise', 0.72);

    // Radiant aura behind rising scroll
    this.activeAura = this.scene.add
      .image(chest.x, chest.y - 2, 'vfx', 0)
      .setDepth(8600)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(chest.isGrand ? 0xffd24c : 0xffe891)
      .setScale(0.4)
      .setAlpha(0);

    // Ancient scroll emerges from inside chest!
    this.activeScroll = this.scene.add
      .sprite(chest.x, chest.y - 2, 'scroll', chest.isGrand ? 4 : 0)
      .setDepth(8700)
      .setScale(0.35);
    this.activeScroll.play(chest.isGrand ? 'grand_scroll_float' : 'scroll_float');

    // Rising curve easeOutBack + gentle magic hover tilt
    this.scene.tweens.add({
      targets: [this.activeScroll, this.activeAura],
      y: chest.y - 24,
      duration: 620,
      ease: 'Back.easeOut',
    });
    this.scene.tweens.add({
      targets: this.activeScroll,
      scale: chest.isGrand ? 1.3 : 1.12,
      angle: { from: -10, to: 4 },
      duration: 680,
      ease: 'Cubic.easeOut',
    });
    this.scene.tweens.add({
      targets: this.activeAura,
      scale: chest.isGrand ? 3.2 : 2.5,
      alpha: 0.85,
      duration: 500,
      ease: 'Quad.easeOut',
    });

    // Spawn 3 expanding magic light rings around the rising scroll!
    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(120 + i * 190, () => {
        const ring = this.scene.add
          .image(chest.x, chest.y - 22, 'vfx', 8)
          .setDepth(8650)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(chest.isGrand ? 0xffe066 : 0xfff3b0)
          .setScale(0.4)
          .setAlpha(0.95);
        this.scene.tweens.add({
          targets: ring,
          scale: 2.8,
          alpha: 0,
          duration: 520,
          ease: 'Cubic.easeOut',
          onComplete: () => ring.destroy(),
        });
      });
    }

    // Camera pans smoothly up to chest.y - 24px while zooming closer (1.85x -> 2.15x)
    await this.cameraRig.panAndZoomTo(chest.x, chest.y - 24, 2.15, 760, 'Cubic.easeInOut');

    // =========================================================================
    // PHASE 5: 1.85s - 2.40s — Pickup Transition (550ms)
    // =========================================================================
    // Background dim 45%
    this.scene.game.events.emit(GameEvents.DIM_TOGGLE, true, 350);

    // Wanderer raises arms in joyful pickup pose!
    player.play('wanderer_pickup');
    audioManager.playSfx('sfx_paper_unfurl', 0.72);

    if (this.activeScroll) {
      this.scene.tweens.add({
        targets: this.activeScroll,
        y: chest.y - 30,
        scale: 1.7,
        alpha: 0,
        duration: 460,
        ease: 'Back.easeIn',
      });
    }
    if (this.activeAura) {
      this.scene.tweens.add({
        targets: this.activeAura,
        scale: 3.6,
        alpha: 0,
        duration: 420,
        ease: 'Quad.easeOut',
      });
    }

    await this.wait(480);
    this.cleanupScrollProps();

    // Open Scroll Quiz UI!
    this.scene.game.events.emit(GameEvents.OPEN_SCROLL_QUIZ, chest.questionId);
  }

  /**
   * Called after the Scroll Quiz UI finishes its Wax Seal & KP reward sequence:
   * Retracts background dim & letterbox, smoothly zooms camera back 2.15x -> 1.0x.
   */
  public async exitChestCutscene(player: Phaser.GameObjects.Sprite): Promise<void> {
    this.cleanupScrollProps();
    player.play('wanderer_idle_down');
    this.scene.game.events.emit(GameEvents.DIM_TOGGLE, false, 300);
    this.scene.game.events.emit(GameEvents.LETTERBOX_TOGGLE, false, 360);
    await this.cameraRig.restoreToPlayer(player, 480);
    audioManager.duckBgm(false);
  }

  /**
   * Sequence C: Map Complete & Portal Ignition (~1.80s)
   * 0.00s - 0.60s: Pan camera swiftly to Portal
   * 0.60s - 1.20s: Ignite Portal in luminous cyan/gold + particles + SFX
   * 1.20s - 1.80s: Return camera smoothly to Wanderer
   */
  public async playPortalUnlockCutscene(
    player: Phaser.GameObjects.Sprite,
    portal: Phaser.GameObjects.Sprite,
    portalGlow: Phaser.GameObjects.Image
  ): Promise<void> {
    this.scene.game.events.emit(GameEvents.LETTERBOX_TOGGLE, true, 260);
    await this.cameraRig.panAndZoomTo(portal.x, portal.y, 1.45, 580, 'Cubic.easeInOut');

    // Portal Burst Ignition (0.60s)
    audioManager.playSfx('sfx_portal_open', 0.8);
    portal.play('portal_ignited');
    this.cameraRig.flashWhite(90, 0.45);
    this.cameraRig.shakePixels(2.8, 220);

    this.scene.tweens.add({
      targets: portalGlow,
      alpha: 0.9,
      scale: 3.4,
      duration: 450,
      ease: 'Back.easeOut',
    });

    const portalParticles = this.scene.add.particles(portal.x, portal.y, 'vfx', {
      frame: [1, 2, 9],
      speed: { min: 25, max: 85 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 450, max: 800 },
      scale: { start: 1.2, end: 0.1 },
      alpha: { start: 1, end: 0 },
      tint: [0x5ee6ff, 0xffd97d, 0xffffff],
      emitting: false,
    });
    portalParticles.setDepth(8600);
    portalParticles.explode(32);
    this.scene.time.delayedCall(900, () => portalParticles.destroy());

    this.scene.game.events.emit(
      GameEvents.SHOW_BANNER,
      'PORTAL UNLOCKED! — CỔNG DỊCH CHUYỂN ĐÃ MỞ!',
      '#5ee6ff'
    );

    await this.wait(640);

    // Return camera to Wanderer (0.60s)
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
