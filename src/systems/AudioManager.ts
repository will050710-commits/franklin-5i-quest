import Phaser from 'phaser';
import { gameState } from './GameState';

class AudioManagerService {
  private soundManager: Phaser.Sound.BaseSoundManager | null = null;
  private currentBgm: Phaser.Sound.BaseSound | null = null;
  private currentBgmKey: string | null = null;
  private baseBgmVolume = 0.24;

  public bind(scene: Phaser.Scene): void {
    this.soundManager = scene.sound;
    this.soundManager.mute = gameState.isMuted;
  }

  public playBgm(key: 'bgm_adventure' | 'bgm_lab' | 'bgm_boss'): void {
    if (!this.soundManager) return;
    if (this.currentBgmKey === key && this.currentBgm && this.currentBgm.isPlaying) {
      return;
    }

    if (this.currentBgm) {
      this.currentBgm.stop();
      this.currentBgm.destroy();
      this.currentBgm = null;
    }

    if (!this.soundManager.game.cache.audio.exists(key)) return;

    this.currentBgmKey = key;
    this.currentBgm = this.soundManager.add(key, {
      loop: true,
      volume: this.baseBgmVolume,
    });
    this.currentBgm.play();
  }

  public stopBgm(): void {
    if (this.currentBgm) {
      this.currentBgm.stop();
      this.currentBgm.destroy();
      this.currentBgm = null;
    }
    this.currentBgmKey = null;
  }

  public duckBgm(ducked: boolean): void {
    if (!this.currentBgm) return;
    if ('setVolume' in this.currentBgm && typeof this.currentBgm.setVolume === 'function') {
      this.currentBgm.setVolume(ducked ? 0.09 : this.baseBgmVolume);
    }
  }

  public playSfx(key: string, volume = 0.65, rate = 1.0): void {
    if (!this.soundManager || gameState.isMuted) return;
    if (!this.soundManager.game.cache.audio.exists(key)) return;
    this.soundManager.play(key, { volume, rate });
  }

  public toggleMute(): boolean {
    gameState.isMuted = !gameState.isMuted;
    if (this.soundManager) {
      this.soundManager.mute = gameState.isMuted;
    }
    return gameState.isMuted;
  }
}

export const audioManager = new AudioManagerService();
