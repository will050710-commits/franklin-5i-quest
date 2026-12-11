/**
 * Pure zero-dependency Node.js synthesizer for the retro 16-bit WAV audio files.
 * Runs automatically during `npm run build` (takes <0.5s) so Vercel deploys stay ultra-lightweight!
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIO_DIR = path.resolve(__dirname, '..', 'public', 'assets', 'audio');
fs.mkdirSync(AUDIO_DIR, { recursive: true });

const SR = 22050;
let writtenCount = 0;
let keptCount = 0;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function saveWav(filename, samples) {
  const outPath = path.join(AUDIO_DIR, filename);

  // Never overwrite approved AI/generated audio on a normal build.
  // Regenerate the procedural fallback explicitly with FORCE_FALLBACK_AUDIO=1.
  if (!process.env.FORCE_FALLBACK_AUDIO && fs.existsSync(outPath)) {
    keptCount += 1;
    return;
  }

  let peak = 1.0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  const scale = 0.88 / peak;
  const dataBytes = samples.length * 2;
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i] * scale));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }

  fs.writeFileSync(outPath, buf);
  writtenCount += 1;
}

const tri = (phase) => {
  const p = ((phase % 1) + 1) % 1;
  return 4 * Math.abs(p - 0.5) - 1;
};
const sq = (phase, duty = 0.25) => ((((phase % 1) + 1) % 1) < duty ? 1 : -1);
const sine = (phase) => Math.sin(2 * Math.PI * phase);
const midiToHz = (note) => 440 * Math.pow(2, (note - 69) / 12);

function genInteractChime() {
  const n = Math.floor(SR * 0.28);
  const out = new Float32Array(n);
  for (const [start, freq] of [
    [0.0, 880.0],
    [0.075, 1318.5],
  ]) {
    const s0 = Math.floor(start * SR);
    for (let i = s0; i < n; i++) {
      const t = (i - s0) / SR;
      const env = Math.exp(-t * 14.0) * Math.min(1, t / 0.008);
      out[i] += env * (0.65 * sine(freq * t) + 0.25 * tri(freq * 2 * t));
    }
  }
  saveWav('sfx_interact_chime.wav', out);
}

function genChestCreakCharge() {
  const dur = 0.35;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  const rng = mulberry32(12);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = t / dur;
    const freq = 280 + 620 * Math.pow(p, 1.6);
    phase += freq / SR;
    const shimmer = (0.45 * tri(phase) + 0.2 * sq(phase * 1.5, 0.25)) * (0.3 + 0.7 * p);
    const creak = Math.sin(2 * Math.PI * (95 + 40 * Math.sin(t * 28)) * t) * 0.22 * (1 - p * 0.4);
    const grit = (rng() * 2 - 1) * 0.08 * Math.sin(t * 50);
    const env = Math.min(1, t / 0.02) * Math.min(1, (dur - t) / 0.02);
    out[i] = (shimmer + creak + grit) * env;
  }
  saveWav('sfx_chest_creak_charge.wav', out);
}

function genChestBurst() {
  const n = Math.floor(SR * 0.55);
  const out = new Float32Array(n);
  const rng = mulberry32(77);
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const thumpF = 150 * Math.exp(-t * 18) + 45;
    const thump = Math.sin(2 * Math.PI * thumpF * t) * Math.exp(-t * 16) * 0.85;
    const noise = (rng() * 2 - 1) * Math.exp(-t * 22) * 0.28;
    out[i] += thump + noise;
  }
  notes.forEach((freq, k) => {
    const s0 = Math.floor((0.02 + k * 0.04) * SR);
    for (let i = s0; i < n; i++) {
      const t = (i - s0) / SR;
      const env = Math.exp(-t * 7.5) * Math.min(1, t / 0.005);
      out[i] += env * (0.32 * sq(freq * t, 0.25) + 0.35 * sine(freq * t));
    }
  });
  saveWav('sfx_chest_burst.wav', out);
}

function genScrollMagicRise() {
  const n = Math.floor(SR * 0.82);
  const out = new Float32Array(n);
  const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.5, 1479.98, 1760.0];
  scale.forEach((freq, k) => {
    const s0 = Math.floor(k * 0.068 * SR);
    for (let i = s0; i < n; i++) {
      const t = (i - s0) / SR;
      const env = Math.exp(-t * 5.2) * Math.min(1, t / 0.008);
      const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 6 * t);
      out[i] += env * (0.45 * sine(freq * vib * t) + 0.18 * tri(freq * 2 * t));
    }
  });
  saveWav('sfx_scroll_magic_rise.wav', out);
}

function genPaperUnfurl() {
  const dur = 0.36;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  const rng = mulberry32(33);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = t / dur;
    const raw = rng() * 2 - 1;
    const hp = raw - prev * 0.65;
    prev = raw;
    const env = Math.pow(Math.sin(Math.PI * p), 0.8);
    let click = 0;
    if (t >= 0.22 && t <= 0.28) {
      const ct = t - 0.22;
      click = Math.sin(2 * Math.PI * 310 * ct) * Math.exp(-ct * 55) * 0.55;
    }
    out[i] = hp * env * 0.45 + click;
  }
  saveWav('sfx_paper_unfurl.wav', out);
}

function genStep() {
  const n = Math.floor(SR * 0.07);
  const out = new Float32Array(n);
  const rng = mulberry32(9);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 55);
    out[i] = (Math.sin(2 * Math.PI * 140 * t) * 0.55 + (rng() * 2 - 1) * 0.35) * env * 0.35;
  }
  saveWav('sfx_step.wav', out);
}

function genCorrectKp() {
  const n = Math.floor(SR * 0.65);
  const out = new Float32Array(n);
  const chord = [
    [0.0, 587.33],
    [0.08, 739.99],
    [0.16, 880.0],
    [0.24, 1174.66],
    [0.24, 1479.98],
  ];
  for (const [start, freq] of chord) {
    const s0 = Math.floor(start * SR);
    for (let i = s0; i < n; i++) {
      const t = (i - s0) / SR;
      const env = Math.exp(-t * 5) * Math.min(1, t / 0.006);
      out[i] += env * (0.35 * sq(freq * t, 0.25) + 0.45 * tri(freq * t));
    }
  }
  saveWav('sfx_correct_kp.wav', out);
}

function genWrongBuzz() {
  const n = Math.floor(SR * 0.32);
  const out = new Float32Array(n);
  for (const [start, freq] of [
    [0.0, 260.0],
    [0.13, 215.0],
  ]) {
    const s0 = Math.floor(start * SR);
    const s1 = Math.min(n, s0 + Math.floor(0.14 * SR));
    for (let i = s0; i < s1; i++) {
      const t = (i - s0) / SR;
      const env = Math.exp(-t * 14) * Math.min(1, t / 0.008);
      out[i] += env * (0.5 * tri(freq * t) + 0.22 * sq(freq * t, 0.5));
    }
  }
  saveWav('sfx_wrong_buzz.wav', out);
}

function genPortalOpen() {
  const n = Math.floor(SR * 1.1);
  const out = new Float32Array(n);
  const freqs = [293.66, 440.0, 554.37, 659.25, 880.0, 1174.66];
  freqs.forEach((freq, k) => {
    const s0 = Math.floor(k * 0.07 * SR);
    for (let i = s0; i < n; i++) {
      const t = (i - s0) / SR;
      const env = Math.exp(-t * 2.5) * Math.min(1, t / 0.05);
      const lfo = 1 + 0.012 * Math.sin(2 * Math.PI * 7.5 * t);
      out[i] += env * 0.22 * (sine(freq * lfo * t) + 0.4 * tri(freq * 2 * t));
    }
  });
  saveWav('sfx_portal_open.wav', out);
}

function genThunder() {
  const n = Math.floor(SR * 1.3);
  const out = new Float32Array(n);
  const rng = mulberry32(1752);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const raw = rng() * 2 - 1;
    lp = lp * 0.91 + raw * 0.09;
    const crack = raw * Math.exp(-t * 18) * 0.45;
    const rumble = lp * Math.exp(-t * 2.2) * (1 + 0.4 * Math.sin(t * 14)) * 2.4;
    out[i] = crack + rumble;
  }
  saveWav('sfx_thunder.wav', out);
}

function genVictory() {
  const n = Math.floor(SR * 1.8);
  const out = new Float32Array(n);
  const melody = [
    [0.0, 0.14, 74],
    [0.15, 0.14, 74],
    [0.3, 0.14, 74],
    [0.45, 0.3, 78],
    [0.76, 0.2, 76],
    [0.98, 0.2, 78],
    [1.2, 0.58, 81],
    [1.2, 0.58, 74],
    [1.2, 0.58, 69],
  ];
  for (const [start, length, midi] of melody) {
    const freq = midiToHz(midi);
    const s0 = Math.floor(start * SR);
    const s1 = Math.min(n, Math.floor((start + length) * SR));
    for (let i = s0; i < s1; i++) {
      const t = (i - s0) / SR;
      const env = Math.min(1, t / 0.01) * Math.exp(-t * (length > 0.3 ? 2.2 : 5.5));
      out[i] += env * (0.28 * sq(freq * t, 0.25) + 0.35 * tri(freq * t));
    }
  }
  saveWav('sfx_victory.wav', out);
}

function genBgmAdventure() {
  const stepS = 0.25;
  const totalSteps = 64;
  const n = Math.floor(SR * totalSteps * stepS);
  const out = new Float32Array(n);
  const melody = [
    74, 0, 78, 81, 86, 0, 81, 78, 79, 0, 78, 76, 74, 0, 71, 0,
    74, 0, 76, 78, 81, 0, 78, 76, 76, 0, 74, 73, 74, 0, 0, 0,
    81, 0, 83, 81, 78, 0, 74, 78, 79, 0, 81, 79, 76, 0, 74, 0,
    71, 74, 78, 81, 83, 0, 81, 78, 76, 0, 73, 0, 74, 0, 0, 0,
  ];
  const bass = [
    50, 57, 50, 57, 50, 57, 50, 57, 55, 59, 55, 59, 50, 57, 50, 57,
    47, 54, 47, 54, 54, 57, 54, 57, 45, 52, 45, 52, 50, 57, 50, 57,
    54, 57, 54, 57, 50, 57, 50, 57, 55, 59, 55, 59, 45, 52, 45, 52,
    47, 54, 47, 54, 55, 59, 55, 59, 45, 52, 45, 52, 50, 57, 50, 57,
  ];
  for (let idx = 0; idx < totalSteps; idx++) {
    const s0 = Math.floor(idx * stepS * SR);
    const mNote = melody[idx];
    if (mNote > 0) {
      const freq = midiToHz(mNote);
      const s1 = Math.min(n, s0 + Math.floor(stepS * 1.65 * SR));
      for (let i = s0; i < s1; i++) {
        const t = (i - s0) / SR;
        const env = Math.min(1, t / 0.012) * Math.exp(-t * 4.2);
        out[i] += env * 0.24 * (0.6 * tri(freq * t) + 0.4 * sq(freq * t, 0.25));
      }
    }
    const bNote = bass[idx];
    if (bNote > 0) {
      const freq = midiToHz(bNote);
      const s1 = Math.min(n, s0 + Math.floor(stepS * 0.92 * SR));
      for (let i = s0; i < s1; i++) {
        const t = (i - s0) / SR;
        const env = Math.min(1, t / 0.008) * Math.exp(-t * 6.5);
        out[i] += env * 0.18 * tri(freq * t);
      }
    }
  }
  saveWav('bgm_adventure.wav', out);
}

function genBgmLab() {
  const stepS = 0.25;
  const totalSteps = 64;
  const n = Math.floor(SR * totalSteps * stepS);
  const out = new Float32Array(n);
  const melody = [
    69, 0, 72, 76, 79, 0, 76, 0, 74, 0, 72, 71, 69, 0, 0, 0,
    76, 0, 79, 81, 79, 0, 76, 74, 72, 0, 74, 71, 72, 0, 0, 0,
    69, 72, 76, 79, 81, 0, 79, 76, 74, 0, 76, 74, 71, 0, 69, 0,
    64, 69, 72, 76, 74, 0, 72, 71, 69, 0, 67, 0, 69, 0, 0, 0,
  ];
  const arp = [
    45, 52, 57, 52, 45, 52, 57, 52, 50, 57, 62, 57, 45, 52, 57, 52,
    48, 55, 60, 55, 48, 55, 60, 55, 43, 50, 55, 50, 45, 52, 57, 52,
    45, 52, 57, 52, 50, 57, 62, 57, 43, 50, 55, 50, 45, 52, 57, 52,
    41, 48, 53, 48, 43, 50, 55, 50, 45, 52, 57, 52, 45, 52, 57, 52,
  ];
  for (let idx = 0; idx < totalSteps; idx++) {
    const s0 = Math.floor(idx * stepS * SR);
    const mNote = melody[idx];
    if (mNote > 0) {
      const freq = midiToHz(mNote);
      const s1 = Math.min(n, s0 + Math.floor(stepS * 1.5 * SR));
      for (let i = s0; i < s1; i++) {
        const t = (i - s0) / SR;
        const env = Math.min(1, t / 0.015) * Math.exp(-t * 4.8);
        out[i] += env * 0.22 * (0.7 * sine(freq * t) + 0.3 * sq(freq * t, 0.125));
      }
    }
    const freq = midiToHz(arp[idx]);
    const s1 = Math.min(n, s0 + Math.floor(stepS * 0.85 * SR));
    for (let i = s0; i < s1; i++) {
      const t = (i - s0) / SR;
      const env = Math.min(1, t / 0.006) * Math.exp(-t * 7.5);
      out[i] += env * 0.16 * tri(freq * t);
    }
  }
  saveWav('bgm_lab.wav', out);
}

function genStaffCharge() {
  const dur = 0.36;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = t / dur;
    const freq = 320 + 980 * Math.pow(p, 1.8);
    phase += freq / SR;
    const env = Math.min(1, t / 0.02) * (0.4 + 0.6 * p);
    out[i] = (0.5 * tri(phase) + 0.35 * sq(phase * 1.5, 0.25) + 0.15 * sine(phase * 2)) * env;
  }
  saveWav('sfx_staff_charge.wav', out);
}

function genStaffBeam() {
  const dur = 0.72;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  const rng = mulberry32(551);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const raw = rng() * 2 - 1;
    lp = lp * 0.8 + raw * 0.2;
    const impact = Math.sin(2 * Math.PI * (190 * Math.exp(-t * 14) + 55) * t) * Math.exp(-t * 9) * 0.9;
    const crackle = raw * Math.exp(-t * 6.5) * 0.42;
    const zap = sq((880 - 380 * t) * t, 0.25) * Math.exp(-t * 4.5) * 0.38;
    const choir = (sine(587.33 * t) + sine(880 * t) + sine(1174.66 * t)) * 0.14 * Math.exp(-t * 3.8);
    out[i] = impact + crackle + lp * 0.25 * Math.exp(-t * 5) + zap + choir;
  }
  saveWav('sfx_staff_beam.wav', out);
}

function genBossHit() {
  const dur = 0.42;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  const rng = mulberry32(808);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const thud = Math.sin(2 * Math.PI * (130 * Math.exp(-t * 12) + 42) * t) * Math.exp(-t * 10);
    const crunch = (rng() * 2 - 1) * Math.exp(-t * 18) * 0.45;
    const ring = tri((340 - 140 * t) * t) * Math.exp(-t * 8) * 0.35;
    out[i] = thud * 0.75 + crunch + ring;
  }
  saveWav('sfx_boss_hit.wav', out);
}

function genBossAttack() {
  const dur = 0.58;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  const rng = mulberry32(666);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const freq = 420 * Math.exp(-t * 4.2) + 72;
    phase += freq / SR;
    const slash = (rng() * 2 - 1) * Math.exp(-t * 9.5) * 0.52;
    const growl = sq(phase, 0.5) * Math.exp(-t * 5.2) * 0.48;
    out[i] = slash + growl;
  }
  saveWav('sfx_boss_attack.wav', out);
}

function genSoulCrack() {
  const dur = 0.26;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  const rng = mulberry32(2015);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const snap = (rng() * 2 - 1) * Math.exp(-t * 36) * 0.85;
    const drop = sq((520 - 380 * t * 3) * t, 0.5) * Math.exp(-t * 22) * 0.55;
    out[i] = snap + drop;
  }
  saveWav('sfx_soul_crack.wav', out);
}

function genSoulShatter() {
  const dur = 0.85;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  const rng = mulberry32(2016);
  const shards = [1046, 880, 740, 622, 523, 415];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] += (rng() * 2 - 1) * Math.exp(-t * 7.5) * 0.65;
  }
  shards.forEach((freq, idx) => {
    const s0 = Math.floor(idx * 0.032 * SR);
    for (let i = s0; i < n; i++) {
      const t = (i - s0) / SR;
      out[i] += sq(freq * t, 0.25) * Math.exp(-t * 9.5) * 0.24;
    }
  });
  saveWav('sfx_soul_shatter.wav', out);
}

function genVoiceBlip() {
  const dur = 0.05;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 48);
    out[i] = (0.65 * sq(240 * t, 0.5) + 0.35 * tri(120 * t)) * env * 0.5;
  }
  saveWav('sfx_voice_blip.wav', out);
}

function genUndertaleGameover() {
  const dur = 3.2;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  // Poignant slow Determination-inspired 8-bit piano/triangle progression
  const notes = [
    [0.0, 0.55, 64], [0.55, 0.55, 62], [1.1, 0.55, 60], [1.65, 0.55, 59],
    [2.2, 0.95, 57], [0.0, 1.1, 45], [1.1, 1.1, 48], [2.2, 0.95, 45],
  ];
  for (const [start, length, midi] of notes) {
    const freq = midiToHz(midi);
    const s0 = Math.floor(start * SR);
    const s1 = Math.min(n, Math.floor((start + length) * SR));
    for (let i = s0; i < s1; i++) {
      const t = (i - s0) / SR;
      const env = Math.min(1, t / 0.025) * Math.exp(-t * 2.4);
      out[i] += env * (0.42 * tri(freq * t) + 0.18 * sine(freq * 2 * t));
    }
  }
  saveWav('sfx_undertale_gameover.wav', out);
}

function genRainLoop() {
  // 4s seamless rain bed: high-passed noise + sparse droplet ticks.
  const loopS = 4;
  const fadeS = 0.6;
  const total = loopS + fadeS;
  const n = Math.floor(SR * total);
  const loopN = Math.floor(SR * loopS);
  const fadeN = Math.floor(SR * fadeS);
  const out = new Float32Array(n);
  const rng = mulberry32(9917);
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < n; i++) {
    const raw = rng() * 2 - 1;
    lp = lp * 0.985 + raw * 0.015;
    lp2 = lp2 * 0.6 + raw * 0.4;
    // High-passed hiss + a soft low bed for body.
    const hiss = (raw - lp2) * 0.32;
    const body = lp * 2.2;
    out[i] = hiss + body;
  }
  for (let d = 0; d < 42; d++) {
    const start = Math.floor(rng() * (n - SR * 0.12));
    const f = 1900 + rng() * 2600;
    const amp = 0.05 + rng() * 0.12;
    const len = Math.floor(SR * (0.03 + rng() * 0.05));
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      out[start + i] += Math.sin(2 * Math.PI * f * t) * amp * Math.exp(-t * 90);
    }
  }
  for (let i = 0; i < fadeN; i++) {
    const t = i / fadeN;
    out[i] = out[i] * t + out[loopN + i] * (1 - t);
  }
  saveWav('sfx_rain_loop.wav', out.slice(0, loopN));
}

function genWindLoop() {
  // 6s seamless storm wind: brown-noise body + slow gust LFO + airy whistle.
  const loopS = 6;
  const fadeS = 0.8;
  const total = loopS + fadeS;
  const n = Math.floor(SR * total);
  const loopN = Math.floor(SR * loopS);
  const fadeN = Math.floor(SR * fadeS);
  const out = new Float32Array(n);
  const rng = mulberry32(4421);
  let brown = 0;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const raw = rng() * 2 - 1;
    brown = (brown + raw * 0.018) * 0.997;
    lp = lp * 0.88 + raw * 0.12;
    const gust =
      0.5 +
      0.28 * Math.sin(2 * Math.PI * 0.085 * t) +
      0.14 * Math.sin(2 * Math.PI * 0.21 * t + 1.3);
    const whistle =
      Math.sin(2 * Math.PI * (620 + 90 * Math.sin(2 * Math.PI * 0.055 * t)) * t) *
      0.05 *
      Math.max(0, Math.sin(2 * Math.PI * 0.11 * t));
    out[i] = brown * 2.4 * gust + lp * 0.16 * gust + whistle;
  }
  for (let i = 0; i < fadeN; i++) {
    const t = i / fadeN;
    out[i] = out[i] * t + out[loopN + i] * (1 - t);
  }
  saveWav('sfx_wind_loop.wav', out.slice(0, loopN));
}

function genCutsceneWhoosh() {
  // Fast airy transition sweep, 0.55s.
  const n = Math.floor(SR * 0.55);
  const out = new Float32Array(n);
  const rng = mulberry32(6103);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = t / 0.55;
    const raw = rng() * 2 - 1;
    const cut = 0.02 + 0.5 * Math.sin(Math.PI * p);
    lp = lp * (1 - cut) + raw * cut;
    const env = Math.pow(Math.sin(Math.PI * p), 1.6);
    out[i] = lp * env * 0.9 + raw * 0.05 * env;
  }
  saveWav('sfx_cutscene_whoosh.wav', out);
}

function genCutsceneImpact() {
  // Cinematic storm braam: sub drop + detuned low saws + debris + metal ring.
  const n = Math.floor(SR * 1.9);
  const out = new Float32Array(n);
  const rng = mulberry32(8123);
  let noiseLp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const subFreq = 52 - 24 * Math.min(1, t / 0.7);
    const sub = Math.sin(2 * Math.PI * subFreq * t) * Math.exp(-t * 1.5) * 0.7;
    const braamFreq = 41 - 8 * Math.min(1, t / 1.1);
    const braam =
      (tri(braamFreq * t) * 0.5 +
        tri(braamFreq * 1.012 * t) * 0.35 +
        tri(braamFreq * 0.988 * t) * 0.35) *
      Math.exp(-t * 1.15) *
      0.6;
    const raw = rng() * 2 - 1;
    noiseLp = noiseLp * 0.9 + raw * 0.1;
    const debris = noiseLp * Math.exp(-t * 6.5) * 1.6;
    const ring =
      (Math.sin(2 * Math.PI * 1320 * t) * 0.5 +
        Math.sin(2 * Math.PI * 1970 * t) * 0.3) *
      Math.exp(-t * 4.2) *
      0.18;
    const attack = Math.min(1, t / 0.006);
    const mixed = (sub + braam + debris + ring) * attack;
    out[i] = Math.tanh(mixed * 1.4) * 0.9;
  }
  saveWav('sfx_cutscene_impact.wav', out);
}

function genBgmBoss() {
  const stepS = 0.175;
  const totalSteps = 64;
  const n = Math.floor(SR * totalSteps * stepS);
  const out = new Float32Array(n);
  // Driving heroic 16-bit Final Boss Battle theme (D Minor / Phrygian energy!)
  const lead = [
    74, 0, 77, 81, 86, 0, 84, 81,  82, 0, 81, 79, 77, 0, 76, 0,
    74, 77, 81, 86, 89, 0, 86, 84, 81, 0, 79, 77, 76, 0, 73, 0,
    74, 0, 81, 81, 82, 0, 81, 79,  77, 0, 79, 81, 86, 0, 84, 0,
    82, 81, 79, 77, 76, 79, 77, 76, 74, 0, 73, 0, 74, 0, 0, 0,
  ];
  const bass = [
    50, 50, 57, 50, 50, 50, 57, 50,  46, 46, 53, 46, 48, 48, 55, 48,
    50, 50, 57, 50, 46, 46, 53, 46,  45, 45, 52, 45, 45, 45, 49, 45,
    50, 50, 57, 50, 46, 46, 53, 46,  48, 48, 55, 48, 50, 50, 57, 50,
    46, 46, 53, 46, 45, 45, 52, 45,  50, 50, 45, 45, 50, 50, 57, 50,
  ];
  for (let idx = 0; idx < totalSteps; idx++) {
    const s0 = Math.floor(idx * stepS * SR);
    const mNote = lead[idx];
    if (mNote > 0) {
      const freq = midiToHz(mNote);
      const s1 = Math.min(n, s0 + Math.floor(stepS * 1.45 * SR));
      for (let i = s0; i < s1; i++) {
        const t = (i - s0) / SR;
        const env = Math.min(1, t / 0.008) * Math.exp(-t * 5.2);
        out[i] += env * 0.25 * (0.55 * sq(freq * t, 0.25) + 0.45 * tri(freq * t));
      }
    }
    const bFreq = midiToHz(bass[idx]);
    const s1 = Math.min(n, s0 + Math.floor(stepS * 0.85 * SR));
    for (let i = s0; i < s1; i++) {
      const t = (i - s0) / SR;
      const env = Math.min(1, t / 0.005) * Math.exp(-t * 8.5);
      out[i] += env * 0.22 * (0.65 * tri(bFreq * t) + 0.35 * sq(bFreq * t, 0.5));
    }
  }
  saveWav('bgm_boss.wav', out);
}

genInteractChime();
genChestCreakCharge();
genChestBurst();
genScrollMagicRise();
genPaperUnfurl();
genStep();
genCorrectKp();
genWrongBuzz();
genPortalOpen();
genThunder();
genVictory();
genBgmAdventure();
genBgmLab();
genStaffCharge();
genStaffBeam();
genBossHit();
genBossAttack();
genSoulCrack();
genSoulShatter();
genVoiceBlip();
genUndertaleGameover();
genBgmBoss();
genRainLoop();
genWindLoop();
genCutsceneWhoosh();
genCutsceneImpact();
console.log(
  `Audio fallback: ${writtenCount} written, ${keptCount} kept in public/assets/audio/`,
);
