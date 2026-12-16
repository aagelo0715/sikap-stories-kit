"""Automated visual look, overexposure, and 1-fps retention checker for rick-style-short.

Implements three PASS/FAIL gates inspired by WinkLore's cartoon-shorts-kit & workflow:
  1. Overexposure gate: fails if >35% of any sampled frame is near-white (default --max-white 0.35).
  2. CIELAB look & palette gate: measures L50, L90, contrast (L90-L50 >= 20), chroma C50/C90,
     near-black share (L* < 5 <= 3%), and 4 hue families (flags sepia/monochrome wide shots).
  3. 1-FPS Retention Contact Sheet (Rule 14): extracts 1 frame/sec, writes an ~800 px wide
     contact sheet (`retention_1fps.jpg`), and flags consecutive 1-fps frames that look too
     similar (default --min-change 3.5 mean abs diff on 0-255 greyscale), especially in 0-25 s.

Usage:
  python -I tools/look_check.py <frames_dir_or_video.mp4> --out qa/look [--fps 30] [--mode wide|macro|night]

Requires: numpy, pillow, opencv-python (cv2), ffmpeg (for MP4 input).
Exit code: 0 = PASS, 1 = FAIL.
"""
import argparse
import glob
import json
import math
import os
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw


def load_frames_from_dir(d, fps, every_sec=1.0):
    paths = (
        sorted(glob.glob(os.path.join(d, "f_*.png")))
        or sorted(glob.glob(os.path.join(d, "f[0-9]*.png")))
        or sorted(glob.glob(os.path.join(d, "*.png")))
    )
    if not paths:
        raise SystemExit(f"No PNG frames found in {d}")
    step = max(1, int(round(fps * every_sec)))
    picked = []
    for idx in range(0, len(paths), step):
        im = Image.open(paths[idx]).convert("RGB")
        picked.append((idx / fps, idx, np.asarray(im, dtype=np.uint8)))
    return picked


def load_frames_from_video(video_path, every_sec=1.0):
    try:
        cmd = [
            "ffprobe", "-v", "error", "-select_streams", "v:0",
            "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", video_path
        ]
        r = subprocess.run(cmd, capture_output=True, text=True, check=True)
        w, h = [int(x) for x in r.stdout.strip().split("x")[:2]]
        rate = 1.0 / every_sec
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", video_path, "-vf", f"fps={rate:.4f}",
             "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
            capture_output=True, check=True
        ).stdout
        frame_bytes = w * h * 3
        n = len(raw) // frame_bytes
        if n > 0:
            arr = np.frombuffer(raw[: n * frame_bytes], dtype=np.uint8).reshape(n, h, w, 3)
            return [(i * every_sec, i, arr[i]) for i in range(n)]
    except (subprocess.CalledProcessError, FileNotFoundError):
        pass

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise SystemExit(f"Could not open video {video_path} via ffmpeg or OpenCV")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    step = max(1, int(round(fps * every_sec)))
    picked = []
    idx = 0
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        if idx % step == 0:
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            picked.append((idx / fps, idx, rgb))
        idx += 1
    cap.release()
    if not picked:
        raise SystemExit(f"No frames extracted from {video_path}")
    return picked


def analyze_frame_lab(rgb):
    # Downscale to max 360x640 for fast consistent metrics
    h, w = rgb.shape[:2]
    scale = min(1.0, 360.0 / max(1, w))
    if scale < 1.0:
        rgb_s = cv2.resize(rgb, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    else:
        rgb_s = rgb

    # Near-white share (R,G,B >= 242)
    near_white = float(np.mean(np.all(rgb_s >= 242, axis=2)))

    # OpenCV Lab: L in [0,255] -> L* = L * 100/255; a,b in [0,255] -> centered at 128
    lab = cv2.cvtColor(rgb_s, cv2.COLOR_RGB2LAB).astype(np.float32)
    L = lab[:, :, 0] * (100.0 / 255.0)
    a = lab[:, :, 1] - 128.0
    b = lab[:, :, 2] - 128.0
    C = np.hypot(a, b)

    l50 = float(np.percentile(L, 50))
    l90 = float(np.percentile(L, 90))
    contrast = l90 - l50
    c50 = float(np.percentile(C, 50))
    c90 = float(np.percentile(C, 90))
    black_share = float(np.mean(L < 5.0))

    # 4 hue families on pixels with chroma C > 12
    colored = C > 12.0
    n_col = int(np.sum(colored))
    if n_col > 0:
        ang = (np.degrees(np.arctan2(b[colored], a[colored])) + 360.0) % 360.0
        fam = {
            "orange_brown": float(np.mean((ang >= 30.0) & (ang < 110.0))),
            "green": float(np.mean((ang >= 110.0) & (ang < 200.0))),
            "blue_violet": float(np.mean((ang >= 200.0) & (ang < 320.0))),
            "pink_red": float(np.mean((ang >= 320.0) | (ang < 30.0))),
        }
    else:
        fam = {"orange_brown": 0.0, "green": 0.0, "blue_violet": 0.0, "pink_red": 0.0}

    return {
        "near_white": round(near_white, 4),
        "L50": round(l50, 2),
        "L90": round(l90, 2),
        "contrast": round(contrast, 2),
        "C50": round(c50, 2),
        "C90": round(c90, 2),
        "black_share": round(black_share, 4),
        "hue_families": {k: round(v, 4) for k, v in fam.items()},
    }


def make_contact_sheet(samples, diffs, out_path, cols=5, target_w=800, min_change=3.5):
    if not samples:
        return
    tile_w = max(80, target_w // cols)
    h0, w0 = samples[0][2].shape[:2]
    tile_h = int(round(tile_w * (h0 / max(1, w0))))
    rows = math.ceil(len(samples) / cols)
    sheet = Image.new("RGB", (cols * tile_w, rows * (tile_h + 18)), (22, 22, 26))
    draw = ImageDraw.Draw(sheet)

    for idx, (t_s, f_idx, rgb) in enumerate(samples):
        r, c = divmod(idx, cols)
        x0, y0 = c * tile_w, r * (tile_h + 18)
        tile = Image.fromarray(rgb).resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        sheet.paste(tile, (x0, y0 + 18))
        diff_val = diffs[idx - 1] if idx > 0 else None
        is_flat = diff_val is not None and diff_val < min_change
        label = f"{t_s:04.1f}s" + (f" d={diff_val:.1f}" if diff_val is not None else " start")
        color = (255, 80, 80) if is_flat else (230, 230, 230)
        draw.text((x0 + 4, y0 + 2), label, fill=color)
        if is_flat:
            draw.rectangle([x0 + 1, y0 + 19, x0 + tile_w - 2, y0 + 18 + tile_h - 2], outline=(255, 60, 60), width=3)

    sheet.save(out_path, quality=88)


def main():
    ap = argparse.ArgumentParser(
        description="Check overexposure (>35% near-white), CIELAB look targets, and 1-fps retention change.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    ap.add_argument("source", help="JPG/PNG still, PNG frames directory or rendered MP4 video")
    ap.add_argument("--out", required=True, help="Output folder for look_report.json and retention_1fps.jpg")
    ap.add_argument("--fps", type=float, default=30.0, help="Frame rate when reading a PNG folder (default 30)")
    ap.add_argument("--mode", choices=["wide", "macro", "night"], default="wide",
                    help="Palette/contrast rule mode (default wide)")
    ap.add_argument("--max-white", type=float, default=0.35, help="Max near-white pixel share per frame (default 0.35)")
    ap.add_argument("--max-black", type=float, default=0.03, help="Max near-black (L*<5) pixel share (default 0.03)")
    ap.add_argument("--min-contrast", type=float, default=20.0, help="Min L90-L50 contrast (default 20.0)")
    ap.add_argument("--min-change", type=float, default=3.5,
                    help="Min mean abs greyscale diff (0-255) between consecutive 1-fps frames (default 3.5)")
    ap.add_argument("--hook-window", type=float, default=25.0,
                    help="Strict retention window in seconds for Rule 14 (default 25.0)")
    a = ap.parse_args()

    os.makedirs(a.out, exist_ok=True)
    if a.source.lower().endswith((".jpg", ".jpeg", ".png")):
        with Image.open(a.source) as still:
            samples = [(0.0, 0, np.asarray(still.convert("RGB")))]
    elif os.path.isdir(a.source):
        samples = load_frames_from_dir(a.source, a.fps, every_sec=1.0)
    else:
        samples = load_frames_from_video(a.source, every_sec=1.0)

    fails = []
    warnings = []
    per_frame = []
    diffs = []
    prev_gray = None

    for idx, (t_s, f_idx, rgb) in enumerate(samples):
        m = analyze_frame_lab(rgb)
        m["t_s"] = round(t_s, 2)
        m["frame_idx"] = f_idx

        gray = cv2.cvtColor(cv2.resize(rgb, (135, 240)), cv2.COLOR_RGB2GRAY).astype(np.float32)
        if prev_gray is not None:
            d = float(np.mean(np.abs(gray - prev_gray)))
            diffs.append(d)
            m["diff_prev_1fps"] = round(d, 2)
            if d < a.min_change:
                msg = f"t={t_s:.1f}s STATIC_1FPS diff={d:.2f} < {a.min_change} (two consecutive 1-fps frames look alike)"
                if t_s <= a.hook_window:
                    fails.append(f"RULE14_HOOK {msg}")
                else:
                    warnings.append(msg)
        prev_gray = gray

        if m["near_white"] > a.max_white:
            fails.append(f"t={t_s:.1f}s OVEREXPOSED near_white={m['near_white']*100:.1f}% > {a.max_white*100:.0f}%")
        if m["black_share"] > a.max_black:
            warnings.append(f"t={t_s:.1f}s CRUSHED_BLACK L*<5={m['black_share']*100:.1f}% > {a.max_black*100:.0f}%")
        if m["contrast"] < a.min_contrast:
            warnings.append(f"t={t_s:.1f}s LOW_CONTRAST L90-L50={m['contrast']:.1f} < {a.min_contrast}")

        if a.mode == "wide":
            fam = m["hue_families"]
            top_fam, top_val = max(fam.items(), key=lambda kv: kv[1])
            if fam["orange_brown"] > 0.70:
                warnings.append(f"t={t_s:.1f}s SEPIA_CAST orange_brown={fam['orange_brown']*100:.1f}% > 70%")
            elif top_val > 0.80:
                warnings.append(f"t={t_s:.1f}s MONOCHROME {top_fam}={top_val*100:.1f}% > 80%")

        per_frame.append(m)

    sheet_path = os.path.join(a.out, "retention_1fps.jpg")
    make_contact_sheet(samples, diffs, sheet_path, cols=5, target_w=800, min_change=a.min_change)

    summary = {
        "source": a.source,
        "frames_checked": len(samples),
        "mode": a.mode,
        "median_L50": round(float(np.median([x["L50"] for x in per_frame])), 2),
        "median_contrast": round(float(np.median([x["contrast"] for x in per_frame])), 2),
        "median_C90": round(float(np.median([x["C90"] for x in per_frame])), 2),
        "max_near_white": round(max(x["near_white"] for x in per_frame), 4),
        "max_black_share": round(max(x["black_share"] for x in per_frame), 4),
        "contact_sheet": sheet_path,
        "fails": fails,
        "warnings": warnings,
        "frames": per_frame,
    }
    report_path = os.path.join(a.out, "look_report.json")
    with open(report_path, "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2)

    print(
        f"LOOK CHECK ({len(samples)} 1-fps frames): "
        f"L50={summary['median_L50']} contrast={summary['median_contrast']} "
        f"C90={summary['median_C90']} max_white={summary['max_near_white']*100:.1f}% "
        f"max_black={summary['max_black_share']*100:.1f}%"
    )
    print(f"Contact sheet: {sheet_path}")
    for w in warnings[:15]:
        print(f"  WARN: {w}")
    for fl in fails[:20]:
        print(f"  FAIL: {fl}")
    if fails:
        print(f"RESULT: FAIL ({len(fails)} failure(s), {len(warnings)} warning(s))")
        sys.exit(1)
    print(f"RESULT: PASS (0 failures, {len(warnings)} warning(s))")


if __name__ == "__main__":
    main()
