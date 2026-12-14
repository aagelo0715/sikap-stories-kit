"""Generate original CC0-safe procedural Foley SFX WAVs, a subtle warm acoustic craftsman music bed,
and frame-accurate cues.json (frame-0 hit, <= 4 s max gap, zero voice-like/meme SFX) for audio/sound.py.
"""
import json
import os
import sys
import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "audio"))
from loudness import SR, write_wav  # noqa: E402

SFX_DIR = os.path.join(HERE, "sfx")
os.makedirs(SFX_DIR, exist_ok=True)
rng = np.random.default_rng(2026)


def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, hi], btype="bandpass", fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def lp(x, hz, order=2):
    sos = signal.butter(order, hz, btype="lowpass", fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def hp(x, hz, order=2):
    sos = signal.butter(order, hz, btype="highpass", fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def norm_peak(x, peak=0.85):
    m = float(np.max(np.abs(x))) + 1e-12
    return (x / m) * peak


def save_sfx(name, x):
    path = os.path.join(SFX_DIR, name)
    write_wav(path, norm_peak(x))
    return f"sfx/{name}"


# 1. Soft air whoosh (camera fly / intro)
def make_whoosh(dur=0.45, f0=220, f1=1400):
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.standard_normal(n)
    env = np.sin(np.pi * (t / dur)) ** 1.5
    low = bp(noise, f0, f0 * 3.2) * env
    high = bp(noise, f1 * 0.5, min(SR * 0.45, f1 * 1.4)) * (env ** 2)
    return low * 0.65 + high * 0.45


# 2. Organic dirt or wood footstep
def make_footstep(wood=False):
    dur = 0.14
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.standard_normal(n)
    env = np.exp(-t * (42 if wood else 32))
    thump = np.sin(2 * np.pi * (115 if wood else 82) * t * np.exp(-t * 8)) * np.exp(-t * 36)
    grit = bp(noise, 450 if wood else 700, 2200 if wood else 4200) * env
    return thump * (0.75 if wood else 0.45) + grit * (0.38 if wood else 0.65)


# 3. Crisp finger snap
def make_snap():
    dur = 0.11
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.standard_normal(n)
    click = bp(noise, 1800, 6200) * np.exp(-t * 95)
    body = np.sin(2 * np.pi * 1450 * t) * np.exp(-t * 70)
    pre = bp(noise, 900, 2600) * np.exp(-((t - 0.012) ** 2) / (2 * 0.004 ** 2)) * 0.3
    return click * 0.85 + body * 0.35 + pre


# 4. Poof / cabin reveal boom + warm timber air rush
def make_poof_boom():
    dur = 0.65
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    sub = np.sin(2 * np.pi * (95 * np.exp(-t * 3.8) + 38) * t) * np.exp(-t * 5.2)
    air = bp(rng.standard_normal(n), 320, 2400) * np.exp(-t * 7.0) * (1 - np.exp(-t * 90))
    return sub * 0.85 + air * 0.55


# 5. Wooden chest latch click + lid creak
def make_chest_open():
    dur = 0.58
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    latch = bp(rng.standard_normal(n), 1400, 4800) * np.exp(-t * 80) * 0.7
    # Subtle wood creak modulated harmonics
    f_creak = 240 + 95 * np.sin(2 * np.pi * 3.2 * t)
    phase = 2 * np.pi * np.cumsum(f_creak) / SR
    creak = (np.sin(phase) * 0.5 + np.sin(2.03 * phase) * 0.3) * np.sin(np.pi * t / dur) * 0.25
    creak = bp(creak + rng.standard_normal(n) * 0.04, 200, 1200) * np.sin(np.pi * t / dur)
    return latch + creak * 0.8


# 6. Brass lantern metallic bail clink
def make_brass_clink():
    dur = 0.42
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    ring = (
        0.55 * np.sin(2 * np.pi * 1980 * t) * np.exp(-t * 14)
        + 0.35 * np.sin(2 * np.pi * 3140 * t) * np.exp(-t * 19)
        + 0.20 * np.sin(2 * np.pi * 4720 * t) * np.exp(-t * 25)
    )
    tap = bp(rng.standard_normal(n), 2200, 6000) * np.exp(-t * 110) * 0.5
    return ring + tap


# 7. Wooden chair floor shift
def make_chair_shift():
    dur = 0.28
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = bp(rng.standard_normal(n), 180, 950)
    env = np.sin(np.pi * t / dur) ** 1.2
    thud = np.sin(2 * np.pi * 130 * t) * np.exp(-t * 28) * 0.5
    return noise * env * 0.6 + thud


# 8. Steel axe blade metallic ring / shimmer
def make_blade_ring():
    dur = 0.52
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    s = (
        0.5 * np.sin(2 * np.pi * 2460 * t) * np.exp(-t * 8.5)
        + 0.35 * np.sin(2 * np.pi * 3890 * t) * np.exp(-t * 11.0)
        + 0.2 * np.sin(2 * np.pi * 5620 * t) * np.exp(-t * 14.0)
    )
    brush = bp(rng.standard_normal(n), 2500, 7500) * np.exp(-t * 28) * 0.35
    return s + brush


# 9. Anime tension swell + big axe cleave + crisp wood-plank split boom
def make_anime_swell():
    dur = 1.6
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    env = (t / dur) ** 1.8 * np.exp(-np.maximum(0, t - dur * 0.92) * 30)
    sub = np.sin(2 * np.pi * (55 + 40 * (t / dur)) * t) * env * 0.65
    wind = bp(rng.standard_normal(n), 280, 1800) * env * 0.5
    return sub + wind


def make_wood_cleave_impact():
    dur = 0.85
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # Sharp wood snap crack + sub punch + tumbling wood planks clatter
    crack = bp(rng.standard_normal(n), 800, 5200) * np.exp(-t * 52) * 0.95
    punch = np.sin(2 * np.pi * (120 * np.exp(-t * 7) + 42) * t) * np.exp(-t * 6.5) * 0.95
    clatter = np.zeros(n)
    for dt_c, freq in [(0.14, 420), (0.23, 510), (0.36, 360), (0.48, 460)]:
        i0 = int(dt_c * SR)
        ln = min(n - i0, int(0.12 * SR))
        if ln > 0:
            tc = np.linspace(0, ln / SR, ln, endpoint=False)
            hit = (bp(rng.standard_normal(ln), freq * 0.7, freq * 2.5) + np.sin(2 * np.pi * freq * tc) * 0.4) * np.exp(-tc * 34)
            clatter[i0 : i0 + ln] += hit * 0.38
    return crack + punch + clatter


# 10. Heavy brass switchboard lever clunk + warm lock chime
def make_lever_lock():
    dur = 0.48
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    clunk = (np.sin(2 * np.pi * 165 * t) * np.exp(-t * 45) + bp(rng.standard_normal(n), 600, 2600) * np.exp(-t * 70)) * 0.8
    i0 = int(0.09 * SR)
    tc = np.linspace(0, (n - i0) / SR, n - i0, endpoint=False)
    chime = (0.55 * np.sin(2 * np.pi * 880 * tc) + 0.35 * np.sin(2 * np.pi * 1318.5 * tc)) * np.exp(-tc * 7.5)
    out = clunk.copy()
    out[i0:] += chime * 0.42
    return out


# 11. Subtle warm acoustic craftsman guitar/marimba music bed (loopable 16 s -> looped seamlessly by sound.py!)
def make_warm_music_bed(dur=16.0):
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # Warm folk progression in D major: D - A - Bm - G (4 bars x 4 s = 16 s)
    chords = [
        [146.83, 220.00, 293.66, 369.99],  # D
        [110.00, 220.00, 277.18, 329.63],  # A
        [123.47, 246.94, 293.66, 369.99],  # Bm
        [196.00, 246.94, 293.66, 392.00],  # G
    ]
    L = np.zeros(n)
    R = np.zeros(n)
    beat_s = 0.5  # 120 BPM gentle acoustic fingerpicking
    total_beats = int(dur / beat_s)
    for b in range(total_beats):
        ch = chords[(b // 8) % len(chords)]
        f = ch[b % len(ch)]
        i0 = int(b * beat_s * SR)
        ln = min(n - i0, int(1.6 * SR))
        tn = np.linspace(0, ln / SR, ln, endpoint=False)
        # Warm plucked acoustic string (fundamental + soft 2nd/3rd harmonics, gentle low-pass)
        note = (
            0.65 * np.sin(2 * np.pi * f * tn)
            + 0.25 * np.sin(2 * np.pi * f * 2 * tn) * np.exp(-tn * 3.5)
            + 0.10 * np.sin(2 * np.pi * f * 3 * tn) * np.exp(-tn * 6.0)
        ) * (1 - np.exp(-tn * 140)) * np.exp(-tn * 2.4)
        pan = 0.35 if b % 2 == 0 else 0.65
        L[i0 : i0 + ln] += note * (1 - pan * 0.4)
        R[i0 : i0 + ln] += note * (0.6 + pan * 0.4)
    # Gentle warm chord pad underneath
    for c_idx, ch in enumerate(chords):
        i0 = int(c_idx * 4.0 * SR)
        ln = int(4.0 * SR)
        tp = np.linspace(0, 4.0, ln, endpoint=False)
        env = np.sin(np.pi * tp / 4.0) ** 0.45
        pad = sum(np.sin(2 * np.pi * f * 0.5 * tp) for f in ch[:3]) * 0.10 * env
        L[i0 : i0 + ln] += pad
        R[i0 : i0 + ln] += pad
    bed = np.stack([lp(L, 3200), lp(R, 3200)])
    # Crossfade edges cleanly for seamless looping
    fade = int(0.05 * SR)
    ramp = np.linspace(0, 1, fade)
    bed[:, :fade] *= ramp
    bed[:, -fade:] *= ramp[::-1]
    return bed


files = {
    "whoosh_soft": save_sfx("whoosh_soft.wav", make_whoosh(0.42, 240, 1300)),
    "whoosh_fast": save_sfx("whoosh_fast.wav", make_whoosh(0.28, 340, 2200)),
    "step_dirt": save_sfx("step_dirt.wav", make_footstep(False)),
    "step_wood": save_sfx("step_wood.wav", make_footstep(True)),
    "snap": save_sfx("snap.wav", make_snap()),
    "poof_boom": save_sfx("poof_boom.wav", make_poof_boom()),
    "chest_open": save_sfx("chest_open.wav", make_chest_open()),
    "brass_clink": save_sfx("brass_clink.wav", make_brass_clink()),
    "chair_shift": save_sfx("chair_shift.wav", make_chair_shift()),
    "blade_ring": save_sfx("blade_ring.wav", make_blade_ring()),
    "anime_swell": save_sfx("anime_swell.wav", make_anime_swell()),
    "wood_cleave": save_sfx("wood_cleave.wav", make_wood_cleave_impact()),
    "lever_lock": save_sfx("lever_lock.wav", make_lever_lock()),
}
write_wav(os.path.join(SFX_DIR, "music_bed.wav"), norm_peak(make_warm_music_bed(16.0), 0.72))

# Frame-accurate cues across all 1,920 frames (frame-0 hit + max gap strictly <= 3.6 s!)
cues = [
    {"f": 0, "file": files["whoosh_soft"], "db": -10, "pan": 0.0},
    {"f": 12, "file": files["step_dirt"], "db": -16, "pan": -0.15, "rate": 0.96},
    {"f": 23, "file": files["step_dirt"], "db": -16, "pan": 0.15, "rate": 1.04},
    {"f": 34, "file": files["step_dirt"], "db": -16, "pan": -0.10, "rate": 0.98},
    {"f": 45, "file": files["step_dirt"], "db": -16, "pan": 0.10, "rate": 1.02},
    {"f": 102, "file": files["whoosh_soft"], "db": -14, "pan": 0.2},
    {"f": 201, "file": files["whoosh_fast"], "db": -13, "pan": -0.2},
    {"f": 222, "file": files["snap"], "db": -7, "pan": 0.15},
    {"f": 243, "file": files["poof_boom"], "db": -6, "pan": 0.0},
    {"f": 330, "file": files["chair_shift"], "db": -17, "pan": 0.35, "rate": 0.85},
    {"f": 402, "file": files["step_wood"], "db": -15, "pan": -0.15, "rate": 0.95},
    {"f": 414, "file": files["step_wood"], "db": -15, "pan": 0.15, "rate": 1.05},
    {"f": 425, "file": files["step_wood"], "db": -15, "pan": -0.10, "rate": 0.98},
    {"f": 436, "file": files["step_wood"], "db": -15, "pan": 0.10, "rate": 1.02},
    {"f": 510, "file": files["chest_open"], "db": -9, "pan": -0.25},
    {"f": 608, "file": files["brass_clink"], "db": -9, "pan": -0.15},
    {"f": 700, "file": files["brass_clink"], "db": -14, "pan": -0.10, "rate": 1.12},
    {"f": 731, "file": files["chair_shift"], "db": -11, "pan": 0.25},
    {"f": 774, "file": files["whoosh_fast"], "db": -11, "pan": 0.0},
    {"f": 850, "file": files["blade_ring"], "db": -9, "pan": -0.1},
    {"f": 924, "file": files["poof_boom"], "db": -13, "pan": 0.0, "rate": 0.78, "max": 0.4},
    {"f": 963, "file": files["anime_swell"], "db": -9, "pan": 0.0},
    {"f": 1055, "file": files["blade_ring"], "db": -12, "pan": 0.15, "rate": 0.88},
    {"f": 1136, "file": files["whoosh_fast"], "db": -6, "pan": -0.2, "rate": 0.82},
    {"f": 1142, "file": files["wood_cleave"], "db": -5, "pan": 0.1},
    {"f": 1211, "file": files["whoosh_soft"], "db": -11, "pan": -0.25},
    {"f": 1293, "file": files["brass_clink"], "db": -11, "pan": -0.15, "rate": 1.05},
    {"f": 1386, "file": files["whoosh_soft"], "db": -12, "pan": 0.25},
    {"f": 1484, "file": files["whoosh_soft"], "db": -11, "pan": -0.2},
    {"f": 1593, "file": files["whoosh_fast"], "db": -11, "pan": 0.2},
    {"f": 1692, "file": files["wood_cleave"], "db": -8, "pan": 0.0, "max": 0.45, "rate": 1.15},
    {"f": 1768, "file": files["lever_lock"], "db": -8, "pan": 0.25},
    {"f": 1869, "file": files["whoosh_soft"], "db": -12, "pan": 0.0, "rate": 0.9},
]

cues_path = os.path.join(HERE, "cues.json")
with open(cues_path, "w", encoding="utf-8") as fh:
    json.dump(cues, fh, indent=2)
print(f"Wrote {len(files)} procedural Foley WAVs + music_bed.wav + {len(cues)} timed cues -> {cues_path}")
