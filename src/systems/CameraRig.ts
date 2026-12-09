import Phaser from 'phaser';

export class CameraRig {
  private scene: Phaser.Scene;
  private cam: Phaser.Cameras.Scene2D.Camera;
  private baseZoom = 3.25;
  private mapPixelW = 384;
  private mapPixelH = 256;

  private focusPointObj = { x: 0, y: 0 };
  private isFollowingFocus = false;

  constructor(scene: Phaser.Scene, mapPixelW: number, mapPixelH: number) {
    this.scene = scene;
    this.cam = scene.cameras.main;
    this.mapPixelW = mapPixelW;
    this.mapPixelH = mapPixelH;

    // Choose base zoom so 16x16 tiles scale crisp ~3.2x-3.6x on 1280x720 projector canvas
    this.baseZoom = mapPixelW <= 340 ? 3.5 : 3.2;
    this.cam.setRoundPixels(true);
    this.cam.setZoom(this.baseZoom);
    this.applyWorldBounds(true);
  }

  public getBaseZoom(): number {
    return this.baseZoom;
  }

  private applyWorldBounds(constrained: boolean): void {
    if (constrained) {
      this.cam.setBounds(0, 0, this.mapPixelW, this.mapPixelH);
    } else {
      // Slightly expanded bounds during deep cinematic zoom so chests near edges can still be centered cleanly
      this.cam.setBounds(-120, -120, this.mapPixelW + 240, this.mapPixelH + 240);
    }
  }

  public followPlayer(target: Phaser.GameObjects.GameObject, snap = false): void {
    this.isFollowingFocus = false;
    this.applyWorldBounds(true);
    this.cam.startFollow(target, true, 0.14, 0.14);
    if (snap && 'x' in target && 'y' in target) {
      const t = target as unknown as { x: number; y: number };
      this.cam.centerOn(t.x, t.y);
    }
  }

  public panAndZoomTo(
    worldX: number,
    worldY: number,
    zoomMultiplier: number,
    durationMs: number,
    ease = 'Cubic.easeInOut',
    rotationRad?: number
  ): Promise<void> {
    return new Promise((resolve) => {
      this.applyWorldBounds(false);
      if (!this.isFollowingFocus) {
        this.focusPointObj.x = this.cam.midPoint.x;
        this.focusPointObj.y = this.cam.midPoint.y;
        this.cam.stopFollow();
        this.isFollowingFocus = true;
      }

      const targetZoom = this.baseZoom * zoomMultiplier;

      this.scene.tweens.add({
        targets: this.focusPointObj,
        x: worldX,
        y: worldY,
        duration: durationMs,
        ease,
        onUpdate: () => {
          this.cam.centerOn(this.focusPointObj.x, this.focusPointObj.y);
        },
      });

      const camProps: Record<string, number> = { zoom: targetZoom };
      if (rotationRad !== undefined) {
        camProps.rotation = rotationRad;
      }

      this.scene.tweens.add({
        targets: this.cam,
        ...camProps,
        duration: durationMs,
        ease,
        onComplete: () => resolve(),
      });
    });
  }

  public restoreToPlayer(
    player: Phaser.GameObjects.Sprite,
    durationMs = 450
  ): Promise<void> {
    return new Promise((resolve) => {
      this.focusPointObj.x = this.cam.midPoint.x;
      this.focusPointObj.y = this.cam.midPoint.y;

      // Clamp target center to normal map bounds so handoff to followPlayer is 100% seamless
      const halfW = this.cam.width / (2 * this.baseZoom);
      const halfH = this.cam.height / (2 * this.baseZoom);
      const clampedX =
        this.mapPixelW <= halfW * 2
          ? this.mapPixelW / 2
          : Phaser.Math.Clamp(player.x, halfW, this.mapPixelW - halfW);
      const clampedY =
        this.mapPixelH <= halfH * 2
          ? this.mapPixelH / 2
          : Phaser.Math.Clamp(player.y, halfH, this.mapPixelH - halfH);

      this.scene.tweens.add({
        targets: this.focusPointObj,
        x: clampedX,
        y: clampedY,
        duration: durationMs,
        ease: 'Cubic.easeInOut',
        onUpdate: () => {
          this.cam.centerOn(this.focusPointObj.x, this.focusPointObj.y);
        },
      });

      this.scene.tweens.add({
        targets: this.cam,
        zoom: this.baseZoom,
        rotation: 0,
        duration: durationMs,
        ease: 'Cubic.easeInOut',
        onComplete: () => {
          this.cam.setRotation(0);
          this.followPlayer(player, false);
          resolve();
        },
      });
    });
  }

  public shakePixels(pixels: number, durationMs: number): void {
    // Convert desired screen pixel shake into Phaser's normalized camera intensity
    const intensity = Math.max(0.0005, pixels / Math.max(this.cam.width, 640));
    this.cam.shake(durationMs, intensity, true);
  }

  public flashWhite(durationMs = 80, alpha = 0.72): void {
    this.cam.flash(durationMs, 255, 252, 232, true, undefined, alpha);
  }

  public setRotationInstant(rad: number): void {
    this.cam.setRotation(rad);
  }

  public hitstop(durationMs = 40): Promise<void> {
    return new Promise((resolve) => {
      this.scene.time.delayedCall(durationMs, () => resolve());
    });
  }
}
