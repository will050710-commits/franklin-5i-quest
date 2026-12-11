import Phaser from 'phaser';
import { getMapMeta } from '../data/mapsMeta';
import { AmbientVFX } from '../systems/AmbientVFX';
import { audioManager } from '../systems/AudioManager';
import { CameraRig } from '../systems/CameraRig';
import { CutsceneManager } from '../systems/CutsceneManager';
import { gameState } from '../systems/GameState';
import {
  GameEvents,
  type ChestEntity,
  type GameStateMode,
  type MapMeta,
  type QuizResolvedPayload,
} from '../types';

interface TiledObjProp {
  name: string;
  value: string | number | boolean;
}

function getTiledProp<T>(
  obj: Phaser.Types.Tilemaps.TiledObject,
  key: string,
  fallback: T
): T {
  const props = obj.properties as TiledObjProp[] | undefined;
  if (!props) return fallback;
  const found = props.find((p) => p.name === key);
  return found ? (found.value as T) : fallback;
}

export class WorldScene extends Phaser.Scene {
  private mapId = 1;
  private meta!: MapMeta;
  private stateMode: GameStateMode = 'EXPLORE';

  private player!: Phaser.Physics.Arcade.Sprite;
  private facing: 'down' | 'up' | 'left' | 'right' = 'down';
  private stepTimer = 0;

  private chests: ChestEntity[] = [];
  private activeChest: ChestEntity | null = null;
  private portal!: Phaser.GameObjects.Sprite;
  private portalGlow!: Phaser.GameObjects.Image;
  private portalTargetMap = 0;
  private portalActive = false;

  private promptBadge!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;
  private guideArrow!: Phaser.GameObjects.Triangle;

  private cameraRig!: CameraRig;
  private cutsceneManager!: CutsceneManager;
  private ambientVFX: AmbientVFX | null = null;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private keyE!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;

  private boundOnQuizResolved!: (payload: QuizResolvedPayload) => void;
  private boundOnJumpToMap!: (targetMapId: number) => void;
  private boundOnRestartQuest!: () => void;

  constructor() {
    super('WorldScene');
  }

  public init(data?: { mapId?: number }): void {
    this.mapId = data?.mapId ?? gameState.currentMapId ?? 1;
    gameState.currentMapId = this.mapId;
    this.meta = getMapMeta(this.mapId);
    this.stateMode = 'EXPLORE';
    this.chests = [];
    this.activeChest = null;
    this.portalActive = false;
  }

  public create(): void {
    audioManager.bind(this);
    audioManager.playBgm(this.meta.bgmKey);
    this.cameras.main.setBackgroundColor(this.meta.bgColor);

    // 1. Load Tiled Map with all 7 layers
    const map = this.make.tilemap({ key: this.meta.mapKey });
    const tileset = map.addTilesetImage('world_tileset', 'world_tileset', 16, 16, 0, 0);
    if (!tileset) {
      throw new Error(`Failed to attach world_tileset to ${this.meta.mapKey}`);
    }

    const groundLayer = map.createLayer('01_Ground', tileset, 0, 0)!;
    groundLayer.setDepth(0);

    const decorBelow = map.createLayer('02_Decor_Below', tileset, 0, 0);
    decorBelow?.setDepth(10);

    const collisionLayer = map.createLayer('03_Collision', tileset, 0, 0)!;
    collisionLayer.setVisible(false);
    collisionLayer.setCollisionByExclusion([-1, 0]);

    const propsLayer = map.createLayer('04_Y_Sort_Props', tileset, 0, 0);
    propsLayer?.setDepth(20);

    const decorAbove = map.createLayer('06_Decor_Above', tileset, 0, 0);
    decorAbove?.setDepth(5000);

    // World physics bounds
    const mapW = map.widthInPixels;
    const mapH = map.heightInPixels;
    this.physics.world.setBounds(0, 0, mapW, mapH);

    // 2. Parse 05_Objects: PlayerSpawn, Chests, Portal
    const objLayer = map.getObjectLayer('05_Objects');
    let spawnX = mapW / 2;
    let spawnY = mapH - 48;

    if (objLayer) {
      for (const obj of objLayer.objects) {
        const ox = obj.x ?? 0;
        const oy = obj.y ?? 0;

        if (obj.type === 'PlayerSpawn') {
          spawnX = ox;
          spawnY = oy;
        } else if (obj.type === 'Chest') {
          const questionId = getTiledProp<string>(obj, 'questionId', '');
          const isGrand = getTiledProp<boolean>(obj, 'isGrand', false);
          this.spawnChest(obj.name || questionId, questionId, isGrand, ox, oy);
        } else if (obj.type === 'Portal') {
          this.portalTargetMap = getTiledProp<number>(obj, 'targetMap', 0);
          this.spawnPortal(ox, oy);
        }
      }
    }

    // 3. Spawn The Wanderer
    this.player = this.physics.add
      .sprite(spawnX, spawnY, 'wanderer', 0)
      .setDepth(spawnY);
    this.player.play('wanderer_idle_down');
    this.player.setCollideWorldBounds(true);

    // Forgiving foot hitbox so navigating colonial streets, trees, & lab consoles feels effortless
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(10, 8);
    body.setOffset(11, 20);

    this.physics.add.collider(this.player, collisionLayer);

    // 4. Interaction Prompt & Soft Golden Guide Compass
    this.createWorldPrompts();

    // 5. CameraRig & CutsceneManager
    this.cameraRig = new CameraRig(this, mapW, mapH);
    this.cameraRig.followPlayer(this.player, true);
    this.cutsceneManager = new CutsceneManager(this, this.cameraRig);

    // 6. Map-Specific Ambient Lighting & VFX (Layer 07 + Weather/Particles)
    this.ambientVFX = new AmbientVFX(this, this.meta, map, groundLayer);

    // If map was already completed earlier in this session, keep portal active
    if (gameState.isMapComplete(this.mapId)) {
      this.activatePortalInstant();
    }

    // 7. Setup Inputs
    this.setupInputs();

    // 8. Wire Cross-Scene Events (UIScene <-> WorldScene)
    this.boundOnQuizResolved = (payload) => this.handleQuizResolved(payload);
    this.boundOnJumpToMap = (targetMapId) => this.transitionToMap(targetMapId);
    this.boundOnRestartQuest = () => {
      gameState.reset();
      this.transitionToMap(1);
    };

    this.game.events.on(GameEvents.QUIZ_RESOLVED, this.boundOnQuizResolved);
    this.game.events.on(GameEvents.JUMP_TO_MAP, this.boundOnJumpToMap);
    this.game.events.on(GameEvents.RESTART_QUEST, this.boundOnRestartQuest);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(GameEvents.QUIZ_RESOLVED, this.boundOnQuizResolved);
      this.game.events.off(GameEvents.JUMP_TO_MAP, this.boundOnJumpToMap);
      this.game.events.off(GameEvents.RESTART_QUEST, this.boundOnRestartQuest);
      this.ambientVFX?.destroy();
    });

    // Notify UIScene of current map & fade in smoothly
    this.game.events.emit(GameEvents.MAP_LOADED, this.meta);
    this.cameras.main.fadeIn(320, 12, 8, 18);

    // Brief map entrance toast banner
    this.time.delayedCall(220, () => {
      this.game.events.emit(
        GameEvents.SHOW_BANNER,
        `${this.meta.exercise.toUpperCase()}: ${this.meta.titleEn} (${this.meta.titleVi})`,
        this.meta.accentColor
      );
    });
  }

  private spawnChest(
    id: string,
    questionId: string,
    isGrand: boolean,
    x: number,
    y: number
  ): void {
    const alreadyOpened = gameState.isChestOpened(questionId);
    const glow = this.add
      .image(x, y, 'vfx', 0)
      .setDepth(y - 2)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(isGrand ? 0xffd24c : 0xffe48a)
      .setScale(isGrand ? 3.2 : 2.1)
      .setAlpha(alreadyOpened ? 0.12 : 0.52);

    const sprite = this.add
      .sprite(x, y, 'chest', isGrand ? (alreadyOpened ? 19 : 10) : alreadyOpened ? 9 : 0)
      .setDepth(y);
    if (isGrand) {
      sprite.setScale(1.18);
    }

    if (!alreadyOpened) {
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.34, to: 0.7 },
        scale: { from: isGrand ? 2.8 : 1.85, to: isGrand ? 3.6 : 2.35 },
        duration: 1150,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    this.chests.push({
      id,
      questionId,
      isGrand,
      opened: alreadyOpened,
      x,
      y,
      sprite,
      glow,
    });
  }

  private spawnPortal(x: number, y: number): void {
    this.portalGlow = this.add
      .image(x, y, 'vfx', 0)
      .setDepth(15)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0x5ee6ff)
      .setScale(1.6)
      .setAlpha(0.1);

    this.portal = this.add.sprite(x, y, 'portal', 0).setDepth(18);
    this.portal.play('portal_dormant');
  }

  private activatePortalInstant(): void {
    this.portalActive = true;
    this.portal.play('portal_ignited');
    this.portalGlow.setAlpha(0.85).setScale(3.2);
    this.tweens.add({
      targets: this.portalGlow,
      alpha: { from: 0.65, to: 0.95 },
      duration: 900,
      yoyo: true,
      repeat: -1,
    });
  }

  private createWorldPrompts(): void {
    this.promptBadge = this.add.container(0, 0).setDepth(8200).setVisible(false);

    const pill = this.add.graphics();
    pill.fillStyle(0x1a1120, 0.92);
    pill.fillRoundedRect(-24, -10, 48, 16, 4);
    pill.lineStyle(1.2, 0xf5c84c, 1);
    pill.strokeRoundedRect(-24, -10, 48, 16, 4);

    this.promptText = this.add
      .text(0, -2, '[E] OPEN', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '7px',
        color: '#fff3b0',
        resolution: 4,
      })
      .setOrigin(0.5);

    this.promptBadge.add([pill, this.promptText]);

    this.tweens.add({
      targets: this.promptText,
      y: -3.5,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Subtle golden compass indicator around player pointing to next unopened chest / portal
    this.guideArrow = this.add
      .triangle(0, 0, 0, -4, 4, 4, -4, 4, 0xffd97d, 0.72)
      .setStrokeStyle(1, 0x24171d, 0.9)
      .setDepth(6800)
      .setVisible(false);
  }

  private setupInputs(): void {
    if (!this.input.keyboard) return;
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D') as WorldScene['wasd'];
    this.keyE = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.input.keyboard.on('keydown', (ev: KeyboardEvent) => {
      if (ev.key.toLowerCase() === 'f') {
        if (this.scale.isFullscreen) this.scale.stopFullscreen();
        else this.scale.startFullscreen();
        return;
      }

      if (this.stateMode !== 'EXPLORE') return;

      if (ev.key >= '1' && ev.key <= '6') {
        const target = Number(ev.key);
        if (target !== this.mapId) {
          this.transitionToMap(target);
        }
      } else if (ev.key.toLowerCase() === 'm' || ev.key === 'Escape') {
        this.game.events.emit(GameEvents.TOGGLE_MAP_HUB);
      }
    });
  }

  public update(_time: number, delta: number): void {
    if (this.stateMode !== 'EXPLORE') {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(0, 0);
      this.promptBadge.setVisible(false);
      this.guideArrow.setVisible(false);
      return;
    }

    this.handleMovement(delta);
    this.updateInteractionsAndGuide();
  }

  private handleMovement(delta: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    let vx = 0;
    let vy = 0;

    if (this.cursors.left.isDown || this.wasd.A.isDown) vx -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) vx += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) vy -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) vy += 1;

    const speed = 96;
    if (vx !== 0 || vy !== 0) {
      const vec = new Phaser.Math.Vector2(vx, vy).normalize().scale(speed);
      body.setVelocity(vec.x, vec.y);

      if (Math.abs(vx) > Math.abs(vy)) {
        this.facing = vx < 0 ? 'left' : 'right';
      } else {
        this.facing = vy < 0 ? 'up' : 'down';
      }

      const animKey = `wanderer_walk_${this.facing}`;
      if (this.player.anims.currentAnim?.key !== animKey) {
        this.player.play(animKey);
      }

      // Soft footstep cadence
      this.stepTimer += delta;
      if (this.stepTimer >= 290) {
        this.stepTimer = 0;
        audioManager.playSfx('sfx_step', {
          volume: 0.22,
          rate: Phaser.Math.FloatBetween(0.92, 1.1),
          bus: 'sfx',
          maxVoices: 2,
          cooldownMs: 90,
          variation: true,
        });
      }
    } else {
      body.setVelocity(0, 0);
      this.stepTimer = 220;
      const idleKey = `wanderer_idle_${this.facing}`;
      if (this.player.anims.currentAnim?.key !== idleKey) {
        this.player.play(idleKey);
      }
    }

    // Dynamic Y-sort depth
    this.player.setDepth(this.player.y + 4);
  }

  private updateInteractionsAndGuide(): void {
    // Find nearest unopened chest within 28px
    let nearestClosed: ChestEntity | null = null;
    let minClosedDist = Number.POSITIVE_INFINITY;
    let interactChest: ChestEntity | null = null;

    for (const c of this.chests) {
      if (c.opened) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, c.x, c.y);
      if (d < minClosedDist) {
        minClosedDist = d;
        nearestClosed = c;
      }
      if (d <= 28) {
        interactChest = c;
      }
    }

    const portalDist = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      this.portal.x,
      this.portal.y
    );

    // Update interactive floating prompt badge
    if (interactChest) {
      this.promptBadge.setPosition(interactChest.x, interactChest.y - 22).setVisible(true);
      this.promptText.setText(interactChest.isGrand ? '[E] GRAND' : '[E] OPEN');

      if (
        Phaser.Input.Keyboard.JustDown(this.keyE) ||
        Phaser.Input.Keyboard.JustDown(this.keySpace)
      ) {
        this.beginChestSequence(interactChest);
        return;
      }
    } else if (this.portalActive && portalDist <= 28) {
      this.promptBadge.setPosition(this.portal.x, this.portal.y - 22).setVisible(true);
      this.promptText.setText(this.portalTargetMap > 0 ? '[E] NEXT' : '[E] FINISH');

      // Touching center of ignited portal OR pressing E triggers map transition
      if (
        portalDist <= 14 ||
        Phaser.Input.Keyboard.JustDown(this.keyE) ||
        Phaser.Input.Keyboard.JustDown(this.keySpace)
      ) {
        if (this.portalTargetMap > 0) {
          this.transitionToMap(this.portalTargetMap);
        } else {
          this.openVictoryScreen();
        }
        return;
      }
    } else {
      this.promptBadge.setVisible(false);
    }

    // Subtle compass arrow guiding toward next unopened chest or ignited portal
    const target = nearestClosed
      ? { x: nearestClosed.x, y: nearestClosed.y, color: 0xffd97d }
      : this.portalActive
        ? { x: this.portal.x, y: this.portal.y, color: 0x5ee6ff }
        : null;

    if (target) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, target.x, target.y);
      if (dist > 34) {
        const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
        this.guideArrow
          .setPosition(
            this.player.x + Math.cos(angle) * 20,
            this.player.y + Math.sin(angle) * 20
          )
          .setRotation(angle + Math.PI / 2)
          .setFillStyle(target.color, 0.85)
          .setVisible(true);
      } else {
        this.guideArrow.setVisible(false);
      }
    } else {
      this.guideArrow.setVisible(false);
    }
  }

  private async beginChestSequence(chest: ChestEntity): Promise<void> {
    this.stateMode = 'CUTSCENE_CHEST';
    this.activeChest = chest;
    this.promptBadge.setVisible(false);
    this.guideArrow.setVisible(false);
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);

    await this.cutsceneManager.playChestCutscene(this.player, chest);
    this.stateMode = 'SCROLL_QUIZ';
  }

  private async handleQuizResolved(payload: QuizResolvedPayload): Promise<void> {
    if (this.stateMode !== 'SCROLL_QUIZ' && this.stateMode !== 'CUTSCENE_CHEST') {
      return;
    }
    this.stateMode = 'REWARD_FEEDBACK';

    if (this.activeChest && this.activeChest.questionId === payload.questionId) {
      this.activeChest.opened = true;
      this.activeChest.sprite.play(
        this.activeChest.isGrand ? 'grand_chest_open' : 'chest_open'
      );
      this.tweens.killTweensOf(this.activeChest.glow);
      this.activeChest.glow.setAlpha(0.14);
      this.activeChest = null;
    }

    // Zoom camera back to 1.0x and retract letterbox
    await this.cutsceneManager.exitChestCutscene(this.player);

    // If Grand Quote on Map 6 was completed, launch Victory Summary!
    if (payload.isGrandQuote) {
      this.activatePortalInstant();
      this.openVictoryScreen();
      return;
    }

    // Check if ALL chests on this map are now opened -> Sequence C: Portal Ignition!
    if (gameState.isMapComplete(this.mapId) && !gameState.hasPortalAnimated(this.mapId)) {
      gameState.markPortalAnimated(this.mapId);
      this.portalActive = true;
      await this.cutsceneManager.playPortalUnlockCutscene(
        this.player,
        this.portal,
        this.portalGlow
      );
    }

    this.stateMode = 'EXPLORE';
  }

  private transitionToMap(targetMapId: number): void {
    if (this.stateMode === 'MAP_TRANSITION') return;
    this.stateMode = 'MAP_TRANSITION';
    audioManager.playSfx('sfx_interact_chime', 0.6, 1.15);

    this.cameras.main.fadeOut(320, 12, 8, 18);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (targetMapId === 6) {
        gameState.currentMapId = 6;
        if (this.scene.isActive('UIScene')) {
          this.scene.stop('UIScene');
        }
        this.scene.start('BossScene');
      } else {
        this.scene.restart({ mapId: targetMapId });
      }
    });
  }

  private openVictoryScreen(): void {
    this.stateMode = 'REWARD_FEEDBACK';
    audioManager.playSfx('sfx_victory', 0.8);
    this.game.events.emit(GameEvents.SHOW_VICTORY);
  }
}
