import Phaser from 'phaser';
import { audioManager } from '../../systems/AudioManager';
import {
  addGlowAt,
  animateRun,
  C,
  drawBolt,
  drawCandle,
  drawChimney,
  drawClouds,
  drawImpactRings,
  drawKey,
  drawKite,
  drawMoon,
  drawRainStrokes,
  drawRoofPlane,
  drawRunner,
  drawScholar,
  drawSky,
  drawSkyline,
  drawStars,
  drawWarmWindow,
  flickerBolt,
  IntroSet,
  mulberry32,
} from './IntroArt';

export interface IntroFxHooks {
  flash: (color?: number, alpha?: number, durationMs?: number) => void;
  shake: (durationMs: number, intensity: number) => void;
  thunder: (volume?: number, pitch?: number) => void;
}

function strike(
  set: IntroSet,
  hooks: IntroFxHooks,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  flashAlpha = 0.55,
  thunder = 0.6,
): void {
  const bolt = drawBolt(set, x0, y0, x1, y1, seed, C.cyan);
  flickerBolt(set.scene, bolt);
  hooks.flash(C.parchment, flashAlpha, 170);
  hooks.shake(240, 0.006);
  hooks.thunder(thunder, 0.94);
}

// ---------------------------------------------------------------------------
// Shot 1 — Establishing: Philadelphia rooftop in the storm (0-8s)
// ---------------------------------------------------------------------------
function buildEstablishing(
  scene: Phaser.Scene,
  originX: number,
  originY: number,
  hooks: IntroFxHooks,
): IntroSet {
  const s = new IntroSet(scene, 'establishing', 0, originX, originY);

  drawSky(s, C.night, C.violet, C.wine);
  drawStars(s, 44, 118, 101);
  drawMoon(s, 374, 48, 12);
  drawClouds(s, 10, 82, 16, 201, C.purple, C.royal);
  drawClouds(s, 58, 108, 11, 202, C.violet, C.royal);

  drawSkyline(s, 190, C.purple, 301, {
    minH: 12,
    maxH: 46,
    windowChance: 0.1,
    antennas: true,
  });
  drawSkyline(s, 214, C.coal, 302, {
    minH: 14,
    maxH: 34,
    minW: 11,
    maxW: 28,
    windowChance: 0.16,
  });

  // The Franklin house / lab on the right third.
  const lab = s.graphics();
  lab.fillStyle(C.coal, 1);
  lab.fillRect(300, 160, 132, 78);
  lab.fillStyle(C.ink, 1);
  lab.fillTriangle(292, 162, 366, 128, 440, 162);
  lab.fillRect(292, 158, 148, 5);
  // Chimney + lightning rod.
  lab.fillStyle(C.ink, 1);
  lab.fillRect(406, 132, 12, 22);
  lab.fillStyle(C.royal, 1);
  lab.fillRect(412, 112, 2, 20);
  lab.fillRect(405, 112, 16, 2);
  // Door and stoop.
  lab.fillStyle(C.brown, 1);
  lab.fillRect(408, 202, 22, 36);
  lab.fillStyle(C.gold, 0.5);
  lab.fillRect(425, 220, 1, 2);

  drawWarmWindow(s, 336, 182, 22, 26, C.gold);
  drawWarmWindow(s, 382, 190, 12, 16, C.gold);

  // Roof plane, chimneys and foreground framing chimney.
  drawRoofPlane(s, 238, C.ink, C.brown);
  drawChimney(s, 74, 238, 16, 42);
  drawChimney(s, 344, 238, 12, 30);
  drawChimney(s, 458, 238, 10, 20);

  const fg = s.graphics();
  fg.fillStyle(C.ink, 1);
  fg.fillRect(0, 154, 40, 128);
  fg.fillRect(30, 138, 14, 144);
  fg.fillStyle(C.brown, 0.45);
  for (let y = 162; y < 270; y += 7) fg.fillRect(0, y, 40, 1);
  for (let y = 148; y < 270; y += 6) fg.fillRect(30, y, 14, 1);
  fg.fillStyle(C.royal, 0.4);
  fg.fillRect(38, 138, 2, 132);

  // Foreground chimney on the left third frames the establishing shot.
  const fgChimney = s.graphics();
  fgChimney.fillStyle(C.ink, 1);
  fgChimney.fillRect(138, 174, 24, 100);
  fgChimney.fillRect(133, 168, 34, 7);
  fgChimney.fillStyle(C.brown, 0.5);
  for (let y = 182; y < 270; y += 6) fgChimney.fillRect(138, y, 24, 1);
  fgChimney.fillStyle(C.royal, 0.45);
  fgChimney.fillRect(158, 174, 2, 96);
  fgChimney.fillStyle(C.ink, 1);
  fgChimney.fillRect(150, 154, 12, 22);

  // Chimney smoke.
  const smoke = scene.add.particles(356, 196, 'intro_glow', {
    x: { min: -3, max: 4 },
    speedX: { min: 2, max: 7 },
    speedY: { min: -15, max: -7 },
    lifespan: { min: 2800, max: 4600 },
    scale: { start: 0.1, end: 0.42 },
    alpha: { start: 0.28, end: 0 },
    tint: [C.royal, C.purple],
    frequency: 330,
    quantity: 1,
    emitting: false,
  });
  s.add(smoke);
  s.onEnter(() => smoke.start());
  s.onExit(() => smoke.stop());

  s.onEnter(() => {
    s.later(2350, () => {
      strike(s, hooks, 54, 18, 72, 150, 501, 0.58, 0.62);
      const windowGlow = addGlowAt(s, 347, 195, 92, C.gold, 0.16);
      scene.tweens.add({
        targets: windowGlow,
        alpha: 0,
        duration: 900,
        onComplete: () => windowGlow.destroy(),
      });
    });
    s.later(5750, () => {
      strike(s, hooks, 436, 10, 414, 170, 502, 0.68, 0.72);
      hooks.shake(420, 0.01);
    });
  });

  return s;
}

// ---------------------------------------------------------------------------
// Shot 2 — Low angle: kite, ribbon and key against the sky (8-15s)
// ---------------------------------------------------------------------------
function buildKiteSky(
  scene: Phaser.Scene,
  originX: number,
  originY: number,
  hooks: IntroFxHooks,
): IntroSet {
  const s = new IntroSet(scene, 'kite-sky', 1, originX, originY);

  drawSky(s, C.night, C.violet, C.wine);
  drawStars(s, 30, 108, 111);
  drawMoon(s, 318, 54, 10);
  drawClouds(s, 8, 74, 12, 211, C.purple, C.royal);
  drawClouds(s, 62, 120, 10, 212, C.violet, C.royal);

  drawSkyline(s, 254, C.ink, 601, {
    minH: 6,
    maxH: 24,
    minW: 14,
    maxW: 32,
    windows: false,
    antennas: false,
  });

  // Wind streaks.
  const wind = s.graphics();
  wind.lineStyle(1, C.parchment, 0.14);
  for (let i = 0; i < 12; i++) {
    const wx = 20 + ((i * 41) % 440);
    const wy = 34 + ((i * 23) % 120);
    wind.lineBetween(wx, wy, wx + 16 + (i % 5) * 4, wy - 2);
  }

  // Kite string, key ribbon, kite and key.
  const string = s.graphics();
  string.lineStyle(1, C.tan, 0.62);
  string.lineBetween(112, 268, 300, 94);
  string.lineStyle(1, C.rose, 0.85);
  string.lineBetween(215, 171, 215, 175);

  const kite = drawKite(s, 300, 80, 1.4);
  scene.tweens.add({
    targets: kite,
    angle: { from: -4, to: 5 },
    x: { from: 297, to: 303 },
    duration: 2100,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  const key = drawKey(s, 218, 179, 1.15, true);
  scene.tweens.add({
    targets: key.container,
    angle: { from: -7, to: 7 },
    duration: 1650,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  if (key.glow) {
    scene.tweens.add({
      targets: key.glow,
      alpha: { from: 0.18, to: 0.44 },
      duration: 740,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  const glint = addGlowAt(s, 222, 197, 12, C.butter, 0);
  scene.tweens.add({
    targets: glint,
    alpha: { from: 0, to: 1 },
    displayWidth: { from: 8, to: 20 },
    displayHeight: { from: 8, to: 20 },
    duration: 420,
    delay: 1500,
    yoyo: true,
    repeat: -1,
    repeatDelay: 900,
    ease: 'Quad.easeOut',
  });

  // Foreground rooftop corner on the right.
  const fg = s.graphics();
  fg.fillStyle(C.ink, 1);
  fg.fillRect(424, 232, 56, 38);
  fg.fillRect(436, 222, 18, 48);
  fg.fillStyle(C.brown, 0.5);
  fg.fillRect(424, 236, 56, 1);
  fg.fillRect(436, 226, 18, 1);

  s.onEnter(() => {
    audioManager.playSfx('sfx_cutscene_whoosh', {
      volume: 0.24,
      rate: 1.08,
      bus: 'sfx',
      variation: false,
    });
    s.later(1800, () =>
      audioManager.playSfx('sfx_interact_chime', {
        volume: 0.2,
        rate: 1.6,
        bus: 'sfx',
        variation: false,
      }),
    );
    s.later(4900, () => strike(s, hooks, 448, 6, 430, 132, 611, 0.4, 0.38));
  });

  return s;
}

// ---------------------------------------------------------------------------
// Shot 3 — Interior track: Franklin's candle-lit workshop (15-24s)
// ---------------------------------------------------------------------------
function buildWorkshop(
  scene: Phaser.Scene,
  originX: number,
  originY: number,
  hooks: IntroFxHooks,
): IntroSet {
  const s = new IntroSet(scene, 'workshop', 2, originX, originY);

  const wall = s.graphics();
  wall.fillGradientStyle(C.brown, C.brown, C.purple, C.purple, 1);
  wall.fillRect(0, 0, s.width, 232);
  wall.fillStyle(C.ink, 0.28);
  for (let x = 0; x < s.width; x += 26) wall.fillRect(x, 0, 1, 232);
  wall.fillStyle(C.ink, 1);
  wall.fillRect(0, 232, s.width, 38);
  wall.fillStyle(C.leather, 0.55);
  wall.fillRect(0, 232, s.width, 2);

  // Storm window, left third.
  const win = s.graphics();
  win.fillStyle(C.leather, 1);
  win.fillRect(20, 40, 92, 104);
  win.fillStyle(C.deepTeal, 1);
  win.fillRect(26, 46, 80, 92);
  win.fillStyle(C.teal, 0.55);
  win.fillRect(26, 46, 80, 30);
  win.fillStyle(C.leather, 1);
  win.fillRect(64, 46, 3, 92);
  win.fillRect(26, 88, 80, 3);
  win.fillStyle(C.royal, 0.4);
  win.fillRect(22, 40, 88, 2);
  drawRainStrokes(s, 28, 48, 76, 88, 26, 701);
  addGlowAt(s, 66, 92, 120, C.cyan, 0.09);

  // Bookshelf with jars and books.
  const shelf = s.graphics();
  shelf.fillStyle(C.leather, 1);
  shelf.fillRect(126, 70, 128, 3);
  shelf.fillRect(126, 112, 128, 3);
  shelf.fillRect(126, 154, 128, 3);
  shelf.fillStyle(C.brown, 0.55);
  shelf.fillRect(126, 73, 128, 1);

  const rng = mulberry32(3111);
  const bookPalette = [C.crimson, C.teal, C.gold, C.leather, C.royal, C.ember];
  for (const shelfY of [112, 154]) {
    let bx = 130;
    while (bx < 250) {
      const bw = 2 + Math.floor(rng() * 4);
      const bh = 9 + Math.floor(rng() * 13);
      shelf.fillStyle(bookPalette[Math.floor(rng() * bookPalette.length)], 0.95);
      shelf.fillRect(bx, shelfY - bh, bw, bh);
      shelf.fillStyle(C.parchment, 0.35);
      shelf.fillRect(bx, shelfY - bh + 2, bw, 1);
      bx += bw + 1;
    }
  }
  // Glass jars on the top shelf.
  for (let i = 0; i < 4; i++) {
    const jx = 140 + i * 30;
    shelf.fillStyle(C.teal, 0.7);
    shelf.fillRect(jx, 52, 10, 16);
    shelf.fillStyle(C.butter, 0.6);
    shelf.fillRect(jx + 1, 61, 8, 6);
    shelf.fillStyle(C.parchment, 0.5);
    shelf.fillRect(jx + 2, 52, 2, 16);
    shelf.fillStyle(C.leather, 1);
    shelf.fillRect(jx - 1, 49, 12, 3);
  }

  // Printing press silhouette, centre.
  const press = s.graphics();
  press.fillStyle(C.ink, 1);
  press.fillRect(266, 146, 74, 86);
  press.fillRect(258, 224, 90, 8);
  press.fillRect(276, 132, 8, 16);
  press.fillRect(322, 132, 8, 16);
  press.fillStyle(C.leather, 1);
  press.fillRect(278, 150, 50, 5);
  press.fillRect(278, 178, 50, 5);
  press.fillStyle(C.brown, 1);
  press.fillCircle(303, 164, 11);
  press.fillStyle(C.ink, 1);
  press.fillCircle(303, 164, 6);
  press.fillStyle(C.parchment, 0.55);
  press.fillRect(284, 198, 38, 18);
  press.fillStyle(C.coal, 0.7);
  press.fillRect(284, 202, 38, 1);
  press.fillRect(284, 207, 38, 1);

  // Desk, papers, candle and scholar.
  const desk = s.graphics();
  desk.fillStyle(C.leather, 1);
  desk.fillRect(286, 196, 186, 9);
  desk.fillStyle(C.wood, 0.7);
  desk.fillRect(286, 196, 186, 2);
  desk.fillStyle(C.brown, 1);
  desk.fillRect(294, 205, 7, 30);
  desk.fillRect(456, 205, 7, 30);
  desk.fillStyle(C.parchment, 0.82);
  desk.fillRect(338, 188, 30, 7);
  desk.fillStyle(C.ink, 0.5);
  desk.fillRect(341, 190, 20, 1);
  desk.fillRect(341, 192, 14, 1);
  // Inkpot + quill.
  desk.fillStyle(C.ink, 1);
  desk.fillRect(376, 186, 7, 8);
  desk.fillStyle(C.royal, 0.9);
  desk.fillRect(377, 186, 5, 2);
  desk.lineStyle(1, C.parchment, 0.75);
  desk.lineBetween(383, 186, 392, 174);

  drawCandle(s, 322, 196, 12);

  // Wall shadow behind the scholar.
  const shadow = s.graphics();
  shadow.fillStyle(C.ink, 0.32);
  shadow.fillEllipse(432, 150, 54, 92);
  shadow.fillRect(416, 178, 30, 54);

  const scholar = drawScholar(s, 408, 232, 1);
  scholar.container.setScale(-1.1, 1.1);

  // Candle glow wash over the desk.
  addGlowAt(s, 322, 178, 120, C.gold, 0.12);

  const dust = scene.add.particles(0, 0, 'intro_glow', {
    x: { min: 160, max: 460 },
    y: { min: 70, max: 210 },
    speedX: { min: -3, max: 3 },
    speedY: { min: -5, max: -1 },
    lifespan: { min: 3200, max: 6200 },
    scale: { start: 0.03, end: 0.1 },
    alpha: { start: 0.32, end: 0 },
    tint: [C.gold, C.butter],
    quantity: 1,
    frequency: 260,
    blendMode: Phaser.BlendModes.ADD,
    emitting: false,
  });
  s.add(dust);
  s.onEnter(() => dust.start());
  s.onExit(() => dust.stop());

  s.onEnter(() => {
    s.later(1600, () =>
      audioManager.playSfx('sfx_paper_unfurl', {
        volume: 0.16,
        rate: 1.18,
        bus: 'sfx',
        variation: false,
      }),
    );
    s.later(4300, () => {
      strike(s, hooks, 22, 18, 58, 138, 711, 0.26, 0.34);
      const windowFlash = addGlowAt(s, 66, 92, 150, C.cyan, 0.85);
      scene.tweens.add({
        targets: windowFlash,
        alpha: 0,
        duration: 420,
        onComplete: () => windowFlash.destroy(),
      });
    });
    s.later(7200, () => {
      audioManager.playSfx('sfx_interact_chime', {
        volume: 0.12,
        rate: 0.72,
        bus: 'ui',
        variation: false,
      });
    });
  });

  return s;
}

// ---------------------------------------------------------------------------
// Shot 4 — Macro: the key, the spark, the idea (24-30s)
// ---------------------------------------------------------------------------
function buildKeyMacro(
  scene: Phaser.Scene,
  originX: number,
  originY: number,
  hooks: IntroFxHooks,
): IntroSet {
  const s = new IntroSet(scene, 'key-macro', 3, originX, originY);

  const bg = s.graphics();
  bg.fillGradientStyle(C.brown, C.brown, C.ink, C.ink, 1);
  bg.fillRect(0, 0, s.width, s.height);
  bg.fillStyle(C.leather, 1);
  bg.fillRect(0, 198, s.width, 72);
  bg.fillStyle(C.wood, 0.55);
  bg.fillRect(0, 198, s.width, 2);
  bg.fillStyle(C.ink, 0.6);
  for (let x = 0; x < s.width; x += 40) bg.fillRect(x, 212, 38, 1);

  // Candle out of focus on the left.
  drawCandle(s, 166, 210, 20);
  addGlowAt(s, 166, 182, 128, C.gold, 0.14);

  // Leyden jar on the right.
  const jar = s.graphics();
  jar.fillStyle(C.deepTeal, 0.5);
  jar.fillRoundedRect(338, 146, 42, 60, 7);
  jar.lineStyle(2, C.teal, 0.8);
  jar.strokeRoundedRect(338, 146, 42, 60, 7);
  jar.fillStyle(C.royal, 0.5);
  jar.fillRect(342, 178, 34, 24);
  jar.fillStyle(C.brass, 1);
  jar.fillRect(354, 122, 9, 28);
  jar.fillCircle(358, 118, 7);
  jar.fillStyle(C.butter, 0.85);
  jar.fillCircle(356, 116, 2);
  const jarGlow = addGlowAt(s, 358, 140, 84, C.cyan, 0.24);
  scene.tweens.add({
    targets: jarGlow,
    alpha: { from: 0.18, to: 0.4 },
    duration: 900,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  // The hero key.
  const key = drawKey(s, 246, 148, 1.8, true);
  if (key.glow) {
    key.glow.setAlpha(0.3);
    scene.tweens.add({
      targets: key.glow,
      alpha: { from: 0.22, to: 0.48 },
      duration: 680,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
  const keyLight = addGlowAt(s, 232, 128, 34, C.butter, 0.3);

  // Brass reflections on the desk.
  const reflect = s.graphics();
  reflect.fillStyle(C.gold, 0.12);
  reflect.fillRect(206, 206, 82, 3);
  reflect.fillStyle(C.butter, 0.18);
  reflect.fillRect(216, 212, 54, 1);

  const sparkGlow = addGlowAt(s, 282, 172, 14, C.cyan, 0);

  const zap = (volume: number) => {
    const bolt = drawBolt(s, 268, 172, 348, 142, 811 + Math.floor(Math.random() * 99), C.cyan);
    flickerBolt(scene, bolt);
    sparkGlow.setAlpha(0.9);
    scene.tweens.add({ targets: sparkGlow, alpha: 0, duration: 240 });
    audioManager.playSfx('sfx_staff_beam', {
      volume,
      rate: 1.5,
      bus: 'sfx',
      variation: false,
    });
  };

  s.onEnter(() => {
    audioManager.playSfx('sfx_staff_charge', {
      volume: 0.2,
      rate: 1.24,
      bus: 'sfx',
      variation: false,
    });
    s.later(900, () => zap(0.14));
    s.later(1900, () => zap(0.16));
    s.later(2850, () => {
      zap(0.24);
      hooks.flash(C.cyan, 0.32, 150);
      hooks.shake(180, 0.006);
      keyLight.setAlpha(0.75);
      scene.tweens.add({ targets: keyLight, alpha: 0.3, duration: 700 });
    });
  });

  return s;
}

// ---------------------------------------------------------------------------
// Shot 5 — Tracking: the run across the rooftops (30-38s)
// ---------------------------------------------------------------------------
function buildRooftopRun(
  scene: Phaser.Scene,
  originX: number,
  originY: number,
  hooks: IntroFxHooks,
): IntroSet {
  const s = new IntroSet(scene, 'rooftop-run', 4, originX, originY, 1100, 270);

  drawSky(s, C.night, C.violet, C.wine);
  drawStars(s, 34, 118, 121);
  drawMoon(s, 760, 46, 11);
  drawClouds(s, 8, 88, 18, 221, C.purple, C.royal);
  drawClouds(s, 66, 122, 12, 222, C.violet, C.royal);

  const far = drawSkyline(s, 208, C.purple, 901, {
    minH: 20,
    maxH: 58,
    minW: 10,
    maxW: 26,
    windowChance: 0.09,
  });
  const mid = drawSkyline(s, 226, C.coal, 902, {
    minH: 14,
    maxH: 38,
    minW: 14,
    maxW: 32,
    windowChance: 0.15,
  });

  drawRoofPlane(s, 238, C.ink, C.brown);
  drawChimney(s, 170, 238, 14, 34);
  drawChimney(s, 620, 238, 12, 28);
  drawChimney(s, 1030, 238, 10, 24);
  drawChimney(s, 42, 238, 12, 22);

  // Kite string is redrawn every frame so it stays attached to the runner.
  const stringG = s.graphics();
  const kite = drawKite(s, 982, 82, 1.32);
  scene.tweens.add({
    targets: kite,
    angle: { from: -3, to: 4 },
    duration: 1500,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  const rig = drawRunner(s, 300, 238, 1.15);

  // A long foreground roof lip adds depth under the runner.
  const lip = s.graphics();
  lip.fillStyle(C.ink, 1);
  lip.fillRect(0, 252, s.width, 18);
  lip.fillStyle(C.brown, 0.35);
  lip.fillRect(0, 252, s.width, 1);

  s.onEnter(() => {
    audioManager.playSfx('sfx_cutscene_whoosh', {
      volume: 0.28,
      rate: 0.94,
      bus: 'sfx',
      variation: false,
    });

    const runTween = scene.tweens.add({
      targets: rig.container,
      x: 850,
      duration: 7600,
      ease: 'Linear',
    });
    const runTweens = animateRun(scene, rig, 1.15);

    const redrawString = () => {
      stringG.clear();
      stringG.lineStyle(1, C.tan, 0.5);
      stringG.lineBetween(
        rig.container.x + 7,
        rig.container.y - 27,
        980,
        96,
      );
    };
    redrawString();
    scene.events.on(Phaser.Scenes.Events.UPDATE, redrawString);

    scene.tweens.add({
      targets: far,
      x: -44,
      duration: 7600,
      ease: 'Linear',
    });
    scene.tweens.add({
      targets: mid,
      x: -78,
      duration: 7600,
      ease: 'Linear',
    });

    const steps = scene.time.addEvent({
      delay: 310,
      loop: true,
      callback: () =>
        audioManager.playSfx('sfx_step', {
          volume: 0.2,
          rate: 0.9,
          bus: 'sfx',
          variation: true,
        }),
    });

    s.later(2300, () => strike(s, hooks, 560, 12, 590, 170, 921, 0.5, 0.5));
    s.later(5600, () => strike(s, hooks, 910, 8, 934, 188, 922, 0.58, 0.58));

    s.onExit(() => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, redrawString);
      steps.remove(false);
      runTween.stop();
      for (const tween of runTweens) tween.stop();
    });
  });

  return s;
}

// ---------------------------------------------------------------------------
// Shot 6 — High angle: the city under the storm (38-46s)
// ---------------------------------------------------------------------------
function buildCityAbove(
  scene: Phaser.Scene,
  originX: number,
  originY: number,
  hooks: IntroFxHooks,
): IntroSet {
  const s = new IntroSet(scene, 'city-above', 5, originX, originY);

  drawSky(s, C.night, C.violet, C.wine);

  const city = s.graphics();
  city.fillStyle(C.ink, 1);
  city.fillRect(0, 92, s.width, 178);

  const rng = mulberry32(1201);
  let y = 100;
  let row = 0;
  while (y < 268) {
    const rowH = 14 + row * 7;
    let x = -20 + (row % 2) * 13;
    while (x < 500) {
      const w = 24 + Math.floor(rng() * 38);
      const h = Math.min(rowH, 268 - y);
      city.fillStyle(row % 2 === 0 ? C.brown : C.leather, 1);
      city.fillRect(x, y, w, Math.floor(h * 0.55));
      city.fillStyle(C.ink, 1);
      city.fillRect(x, y + Math.floor(h * 0.55), w, Math.floor(h * 0.45));
      city.fillStyle(C.coal, 1);
      city.fillRect(x + 4, y - 3, 5, 4);
      if (rng() < 0.34) {
        city.fillStyle(C.gold, 0.65);
        city.fillRect(x + 8, y + Math.floor(h * 0.2), 2, 2);
      }
      if (rng() < 0.2) {
        city.fillStyle(C.butter, 0.5);
        city.fillRect(x + w - 9, y + Math.floor(h * 0.3), 1, 1);
      }
      x += w + 4;
    }
    y += rowH + 2;
    row += 1;
  }

  // Street cuts with warm gas lamps.
  const streets = s.graphics();
  streets.fillStyle(C.night, 1);
  streets.fillRect(150, 92, 12, 178);
  streets.fillRect(348, 92, 9, 178);
  streets.fillStyle(C.gold, 0.8);
  for (let sy = 112; sy < 260; sy += 30) {
    streets.fillRect(147, sy, 2, 2);
    streets.fillRect(346, sy + 12, 2, 2);
  }

  // Church tower + clock, a landmark for the high angle.
  const tower = s.graphics();
  tower.fillStyle(C.coal, 1);
  tower.fillRect(196, 58, 26, 48);
  tower.fillTriangle(188, 60, 209, 18, 230, 60);
  tower.fillStyle(C.leather, 1);
  tower.fillRect(200, 44, 18, 3);
  tower.fillStyle(C.gold, 0.9);
  tower.fillCircle(209, 72, 4);
  tower.fillStyle(C.ink, 1);
  tower.fillRect(209, 72, 1, 3);
  tower.fillRect(207, 72, 1, 1);

  // Tiny Franklin + kite.
  const stringG = s.graphics();
  stringG.lineStyle(1, C.tan, 0.55);
  stringG.lineBetween(322, 196, 372, 118);

  const rig = drawRunner(s, 320, 210, 0.46);
  const kite = drawKite(s, 374, 108, 0.5);
  scene.tweens.add({
    targets: kite,
    angle: { from: -5, to: 6 },
    duration: 1400,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  rig.arm.setRotation(-0.6);

  // Chimney smoke drifting across the roofs.
  const smoke = scene.add.particles(120, 120, 'intro_glow', {
    x: { min: -4, max: 6 },
    speedX: { min: 3, max: 9 },
    speedY: { min: -10, max: -4 },
    lifespan: { min: 2200, max: 3600 },
    scale: { start: 0.06, end: 0.26 },
    alpha: { start: 0.16, end: 0 },
    tint: [C.royal, C.purple],
    frequency: 420,
    quantity: 1,
    emitting: false,
  });
  s.add(smoke);
  s.onEnter(() => smoke.start());
  s.onExit(() => smoke.stop());

  s.onEnter(() => {
    s.later(2400, () => strike(s, hooks, 78, 64, 116, 168, 1311, 0.62, 0.72));
    s.later(5800, () => strike(s, hooks, 412, 58, 384, 154, 1312, 0.5, 0.5));
    s.later(3400, () =>
      audioManager.playSfx('sfx_cutscene_whoosh', {
        volume: 0.18,
        rate: 0.72,
        bus: 'ambience',
        variation: false,
      }),
    );
  });

  return s;
}

// ---------------------------------------------------------------------------
// Shot 7 — Final: lightning, key and title (46-52s)
// ---------------------------------------------------------------------------
function buildFinale(
  scene: Phaser.Scene,
  originX: number,
  originY: number,
  hooks: IntroFxHooks,
): IntroSet {
  const s = new IntroSet(scene, 'finale', 6, originX, originY);

  drawSky(s, C.night, C.violet, C.deepTeal);
  drawStars(s, 22, 96, 141);
  drawClouds(s, 4, 80, 16, 241, C.purple, C.royal);
  drawClouds(s, 54, 116, 11, 242, C.violet, C.royal);
  drawMoon(s, 390, 44, 9);

  // Kite string + kite.
  const string = s.graphics();
  string.lineStyle(1, C.tan, 0.6);
  string.lineBetween(96, 272, 318, 98);
  const kite = drawKite(s, 318, 86, 1.42);
  scene.tweens.add({
    targets: kite,
    angle: { from: -3, to: 4 },
    duration: 1700,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  // Key on its ribbon.
  string.lineStyle(1, C.rose, 0.9);
  string.lineBetween(250, 148, 250, 154);
  const key = drawKey(s, 248, 162, 2.5, true);
  scene.tweens.add({
    targets: key.container,
    angle: { from: -5, to: 5 },
    duration: 1400,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  // Distant Franklin silhouette watching from a roof corner.
  const roof = s.graphics();
  roof.fillStyle(C.ink, 1);
  roof.fillRect(0, 246, 122, 24);
  roof.fillRect(0, 236, 44, 34);
  const watcher = drawRunner(s, 70, 248, 0.9);
  watcher.legFront.setRotation(-0.08);
  watcher.legBack.setRotation(0.12);
  watcher.container.setScale(1.15, 1.15);

  // Impact sparks around the key (fired on cue).
  const sparks = scene.add.particles(248, 160, 'intro_glow', {
    x: { min: -8, max: 8 },
    y: { min: -6, max: 10 },
    speed: { min: 30, max: 110 },
    angle: { min: 200, max: 340 },
    gravityY: 130,
    lifespan: { min: 320, max: 720 },
    scale: { start: 0.14, end: 0.01 },
    alpha: { start: 1, end: 0 },
    tint: [C.butter, C.gold, C.white],
    quantity: 1,
    frequency: 40,
    blendMode: Phaser.BlendModes.ADD,
    emitting: false,
  });
  s.add(sparks);

  s.onEnter(() => {
    s.later(1500, () => {
      const bolt = drawBolt(s, 252, -6, 248, 138, 1777, C.butter);
      flickerBolt(scene, bolt);
      drawImpactRings(s, 248, 148, C.butter, 3);
      hooks.flash(C.white, 0.95, 240);
      hooks.shake(560, 0.014);
      hooks.thunder(0.9, 0.88);
      audioManager.playSfx('sfx_cutscene_impact', {
        volume: 0.72,
        rate: 1,
        bus: 'sfx',
        variation: false,
      });
      sparks.explode(30);
      if (key.glow) {
        scene.tweens.add({
          targets: key.glow,
          alpha: 0.95,
          displayWidth: 240,
          displayHeight: 240,
          duration: 260,
          yoyo: true,
          repeat: 3,
          ease: 'Sine.easeInOut',
        });
      }
    });
    s.later(2000, () => {
      audioManager.playSfx('sfx_interact_chime', {
        volume: 0.3,
        rate: 0.72,
        bus: 'ui',
        variation: false,
      });
    });
  });

  return s;
}

export function buildIntroSets(
  scene: Phaser.Scene,
  originXFor: (index: number) => number,
  originY: number,
  hooks: IntroFxHooks,
): IntroSet[] {
  return [
    buildEstablishing(scene, originXFor(0), originY, hooks),
    buildKiteSky(scene, originXFor(1), originY, hooks),
    buildWorkshop(scene, originXFor(2), originY, hooks),
    buildKeyMacro(scene, originXFor(3), originY, hooks),
    buildRooftopRun(scene, originXFor(4), originY, hooks),
    buildCityAbove(scene, originXFor(5), originY, hooks),
    buildFinale(scene, originXFor(6), originY, hooks),
  ];
}
