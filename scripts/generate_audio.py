"""
Synthesize crisp, warm 16-bit SNES/GBA retro SFX & looping BGM WAV files
for Unit 5I: Benjamin Franklin — Pixel Adventure Minigame.

All files are compact 22050Hz 16-bit mono WAV (< 1.6 MB total) so the game
loads instantaneously both online and offline from a USB drive.
"""

import math
import os
import random
import struct
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO_DIR = os.path.join(ROOT, "public", "assets", "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

SR = 22050


def save_wav(filename: str, samples: list[float]):
    path = os.path.join(AUDIO_DIR, filename)
    peak = max((abs(s) for s in samples), default=1.0)
    scale = 0.88 / max(peak, 1.0)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        frames = bytearray()
        for s in samples:
            v = max(-1.0, min(1.0, s * scale))
            frames += struct.pack("<h", int(v * 32767))
        wf.writeframes(bytes(frames))
    print(f"Generated {filename} ({len(samples)/SR:.2f}s)")


def tri(phase: float) -> float:
    p = phase % 1.0
    return 4.0 * abs(p - 0.5) - 1.0


def sq(phase: float, duty: float = 0.25) -> float:
    return 1.0 if (phase % 1.0) < duty else -1.0


def sine(phase: float) -> float:
    return math.sin(2.0 * math.pi * phase)


def midi_to_hz(note: int) -> float:
    return 440.0 * (2.0 ** ((note - 69) / 12.0))


def gen_interact_chime():
    """Warm crystalline 2-note interact chime (0.28s)."""
    dur = 0.28
    n = int(SR * dur)
    out = [0.0] * n
    for idx, (start, freq) in enumerate([(0.0, 880.0), (0.075, 1318.5)]):
        s0 = int(start * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = math.exp(-t * 14.0) * min(1.0, t / 0.008)
            out[i] += env * (0.65 * sine(freq * t) + 0.25 * tri(freq * 2.0 * t))
    save_wav("sfx_interact_chime.wav", out)


def gen_chest_creak_charge():
    """Wood tension creak + rising golden shimmer charge (0.35s)."""
    dur = 0.35
    n = int(SR * dur)
    out = [0.0] * n
    rng = random.Random(12)
    phase = 0.0
    for i in range(n):
        t = i / SR
        p = t / dur
        # Rising shimmer
        freq = 280.0 + 620.0 * (p ** 1.6)
        phase += freq / SR
        shimmer = (0.45 * tri(phase) + 0.2 * sq(phase * 1.5, 0.25)) * (0.3 + 0.7 * p)
        # Subtle wood creak pulses
        creak = math.sin(2 * math.pi * (95 + 40 * math.sin(t * 28)) * t) * 0.22 * (1.0 - p * 0.4)
        grit = (rng.random() * 2 - 1) * 0.08 * math.sin(t * 50)
        env = min(1.0, t / 0.02) * min(1.0, (dur - t) / 0.02)
        out[i] = (shimmer + creak + grit) * env
    save_wav("sfx_chest_creak_charge.wav", out)


def gen_chest_burst():
    """Punchy impact thump + dazzling 16-bit golden treasure burst (0.55s)."""
    dur = 0.55
    n = int(SR * dur)
    out = [0.0] * n
    rng = random.Random(77)
    notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
    for i in range(n):
        t = i / SR
        # Low punch thump
        thump_f = 150.0 * math.exp(-t * 18.0) + 45.0
        thump = math.sin(2 * math.pi * thump_f * t) * math.exp(-t * 16.0) * 0.85
        # Burst sparkle noise
        noise = (rng.random() * 2 - 1) * math.exp(-t * 22.0) * 0.28
        out[i] += thump + noise
    for k, freq in enumerate(notes):
        s0 = int((0.02 + k * 0.04) * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = math.exp(-t * 7.5) * min(1.0, t / 0.005)
            out[i] += env * (0.32 * sq(freq * t, 0.25) + 0.35 * sine(freq * t))
    save_wav("sfx_chest_burst.wav", out)


def gen_scroll_magic_rise():
    """Ethereal ascending celesta/harp glissando (0.80s)."""
    dur = 0.82
    n = int(SR * dur)
    out = [0.0] * n
    scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.5, 1479.98, 1760.0]
    for k, freq in enumerate(scale):
        s0 = int(k * 0.068 * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = math.exp(-t * 5.2) * min(1.0, t / 0.008)
            vib = 1.0 + 0.004 * math.sin(2 * math.pi * 6.0 * t)
            out[i] += env * (0.45 * sine(freq * vib * t) + 0.18 * tri(freq * 2.0 * t))
    save_wav("sfx_scroll_magic_rise.wav", out)


def gen_paper_unfurl():
    """Crisp parchment unfurl whoosh + soft wooden scroll click (0.36s)."""
    dur = 0.36
    n = int(SR * dur)
    out = [0.0] * n
    rng = random.Random(33)
    prev = 0.0
    for i in range(n):
        t = i / SR
        p = t / dur
        raw = rng.random() * 2 - 1
        # Band-ish crisp paper rustle
        hp = raw - prev * 0.65
        prev = raw
        env = math.sin(math.pi * p) ** 0.8
        whoosh = hp * env * 0.45
        # Soft wooden roller click near the end
        click = 0.0
        if 0.22 <= t <= 0.28:
            ct = t - 0.22
            click = math.sin(2 * math.pi * 310 * ct) * math.exp(-ct * 55) * 0.55
        out[i] = whoosh + click
    save_wav("sfx_paper_unfurl.wav", out)


def gen_step():
    """Soft, unobtrusive pixel footstep tap (0.07s)."""
    dur = 0.07
    n = int(SR * dur)
    rng = random.Random(9)
    out = []
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 55.0)
        s = (math.sin(2 * math.pi * 140 * t) * 0.55 + (rng.random() * 2 - 1) * 0.35) * env * 0.35
        out.append(s)
    save_wav("sfx_step.wav", out)


def gen_correct_kp():
    """Joyful RPG Knowledge Point +100 KP fanfare (0.65s)."""
    dur = 0.65
    n = int(SR * dur)
    out = [0.0] * n
    chord = [(0.0, 587.33), (0.08, 739.99), (0.16, 880.0), (0.24, 1174.66), (0.24, 1479.98)]
    for start, freq in chord:
        s0 = int(start * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = math.exp(-t * 5.0) * min(1.0, t / 0.006)
            out[i] += env * (0.35 * sq(freq * t, 0.25) + 0.45 * tri(freq * t))
    save_wav("sfx_correct_kp.wav", out)


def gen_wrong_buzz():
    """Gentle, classroom-friendly retro 'try again' double nudge (0.32s)."""
    dur = 0.32
    n = int(SR * dur)
    out = [0.0] * n
    for start, freq in [(0.0, 260.0), (0.13, 215.0)]:
        s0 = int(start * SR)
        for i in range(s0, min(n, s0 + int(0.14 * SR))):
            t = (i - s0) / SR
            env = math.exp(-t * 14.0) * min(1.0, t / 0.008)
            out[i] += env * (0.5 * tri(freq * t) + 0.22 * sq(freq * t, 0.5))
    save_wav("sfx_wrong_buzz.wav", out)


def gen_portal_open():
    """Mystical portal ignition chord & swirl (1.1s)."""
    dur = 1.1
    n = int(SR * dur)
    out = [0.0] * n
    freqs = [293.66, 440.0, 554.37, 659.25, 880.0, 1174.66]
    for k, freq in enumerate(freqs):
        s0 = int(k * 0.07 * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = math.exp(-t * 2.5) * min(1.0, t / 0.05)
            lfo = 1.0 + 0.012 * math.sin(2 * math.pi * 7.5 * t)
            out[i] += env * 0.22 * (sine(freq * lfo * t) + 0.4 * tri(freq * 2 * t))
    save_wav("sfx_portal_open.wav", out)


def gen_thunder():
    """Atmospheric low retro thunder crack & rumble for Map 4 (1.3s)."""
    dur = 1.3
    n = int(SR * dur)
    out = [0.0] * n
    rng = random.Random(1752)
    lp = 0.0
    for i in range(n):
        t = i / SR
        raw = rng.random() * 2 - 1
        lp = lp * 0.91 + raw * 0.09
        crack = raw * math.exp(-t * 18.0) * 0.45
        rumble = lp * math.exp(-t * 2.2) * (1.0 + 0.4 * math.sin(t * 14.0)) * 2.4
        out[i] = crack + rumble
    save_wav("sfx_thunder.wav", out)


def gen_victory():
    """Triumphant 16-bit SNES Quest Complete Fanfare (1.8s)."""
    dur = 1.8
    n = int(SR * dur)
    out = [0.0] * n
    melody = [
        (0.00, 0.14, 74), (0.15, 0.14, 74), (0.30, 0.14, 74),
        (0.45, 0.30, 78), (0.76, 0.20, 76), (0.98, 0.20, 78),
        (1.20, 0.58, 81), (1.20, 0.58, 74), (1.20, 0.58, 69),
    ]
    for start, length, midi in melody:
        freq = midi_to_hz(midi)
        s0 = int(start * SR)
        s1 = min(n, int((start + length) * SR))
        for i in range(s0, s1):
            t = (i - s0) / SR
            env = min(1.0, t / 0.01) * math.exp(-t * (2.2 if length > 0.3 else 5.5))
            out[i] += env * (0.28 * sq(freq * t, 0.25) + 0.35 * tri(freq * t))
    save_wav("sfx_victory.wav", out)


def gen_bgm_adventure():
    """Warm 16-bit colonial adventure seamless loop (16 seconds, 120 BPM, D Major)."""
    bpm = 120.0
    beat = 60.0 / bpm  # 0.5s
    step_s = beat / 2.0  # eighth note = 0.25s
    total_steps = 64  # 16 seconds seamless loop
    n = int(SR * total_steps * step_s)
    out = [0.0] * n

    # Cheerful, noble RPG exploration melody (MIDI notes, 0 = rest)
    melody = [
        74, 0, 78, 81, 86, 0, 81, 78,  79, 0, 78, 76, 74, 0, 71, 0,
        74, 0, 76, 78, 81, 0, 78, 76,  76, 0, 74, 73, 74, 0, 0, 0,
        81, 0, 83, 81, 78, 0, 74, 78,  79, 0, 81, 79, 76, 0, 74, 0,
        71, 74, 78, 81, 83, 0, 81, 78, 76, 0, 73, 0, 74, 0, 0, 0,
    ]
    bass = [
        50, 57, 50, 57, 50, 57, 50, 57,  55, 59, 55, 59, 50, 57, 50, 57,
        47, 54, 47, 54, 54, 57, 54, 57,  45, 52, 45, 52, 50, 57, 50, 57,
        54, 57, 54, 57, 50, 57, 50, 57,  55, 59, 55, 59, 45, 52, 45, 52,
        47, 54, 47, 54, 55, 59, 55, 59,  45, 52, 45, 52, 50, 57, 50, 57,
    ]

    for idx in range(total_steps):
        s0 = int(idx * step_s * SR)
        # Melody note
        m_note = melody[idx]
        if m_note > 0:
            freq = midi_to_hz(m_note)
            dur = step_s * 1.65
            s1 = min(n, s0 + int(dur * SR))
            for i in range(s0, s1):
                t = (i - s0) / SR
                env = min(1.0, t / 0.012) * math.exp(-t * 4.2)
                out[i] += env * 0.24 * (0.6 * tri(freq * t) + 0.4 * sq(freq * t, 0.25))
        # Warm plucked acoustic bass/harpsichord arpeggio
        b_note = bass[idx]
        if b_note > 0:
            freq = midi_to_hz(b_note)
            s1 = min(n, s0 + int(step_s * 0.92 * SR))
            for i in range(s0, s1):
                t = (i - s0) / SR
                env = min(1.0, t / 0.008) * math.exp(-t * 6.5)
                out[i] += env * 0.18 * tri(freq * t)

    save_wav("bgm_adventure.wav", out)


def gen_bgm_lab():
    """Inquisitive retro-science NASA Archive Lab seamless loop (16 seconds, A Dorian)."""
    step_s = 0.25
    total_steps = 64
    n = int(SR * total_steps * step_s)
    out = [0.0] * n

    melody = [
        69, 0, 72, 76, 79, 0, 76, 0,   74, 0, 72, 71, 69, 0, 0, 0,
        76, 0, 79, 81, 79, 0, 76, 74,  72, 0, 74, 71, 72, 0, 0, 0,
        69, 72, 76, 79, 81, 0, 79, 76, 74, 0, 76, 74, 71, 0, 69, 0,
        64, 69, 72, 76, 74, 0, 72, 71, 69, 0, 67, 0, 69, 0, 0, 0,
    ]
    arp = [
        45, 52, 57, 52, 45, 52, 57, 52,  50, 57, 62, 57, 45, 52, 57, 52,
        48, 55, 60, 55, 48, 55, 60, 55,  43, 50, 55, 50, 45, 52, 57, 52,
        45, 52, 57, 52, 50, 57, 62, 57,  43, 50, 55, 50, 45, 52, 57, 52,
        41, 48, 53, 48, 43, 50, 55, 50,  45, 52, 57, 52, 45, 52, 57, 52,
    ]

    for idx in range(total_steps):
        s0 = int(idx * step_s * SR)
        m_note = melody[idx]
        if m_note > 0:
            freq = midi_to_hz(m_note)
            s1 = min(n, s0 + int(step_s * 1.5 * SR))
            for i in range(s0, s1):
                t = (i - s0) / SR
                env = min(1.0, t / 0.015) * math.exp(-t * 4.8)
                out[i] += env * 0.22 * (0.7 * sine(freq * t) + 0.3 * sq(freq * t, 0.125))
        a_note = arp[idx]
        freq = midi_to_hz(a_note)
        s1 = min(n, s0 + int(step_s * 0.85 * SR))
        for i in range(s0, s1):
            t = (i - s0) / SR
            env = min(1.0, t / 0.006) * math.exp(-t * 7.5)
            out[i] += env * 0.16 * tri(freq * t)

    save_wav("bgm_lab.wav", out)


if __name__ == "__main__":
    gen_interact_chime()
    gen_chest_creak_charge()
    gen_chest_burst()
    gen_scroll_magic_rise()
    gen_paper_unfurl()
    gen_step()
    gen_correct_kp()
    gen_wrong_buzz()
    gen_portal_open()
    gen_thunder()
    gen_victory()
    gen_bgm_adventure()
    gen_bgm_lab()
    print("ALL AUDIO ASSETS GENERATED SUCCESSFULLY!")
