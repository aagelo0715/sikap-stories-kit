"""Composite strictly centered word-by-word captions (y = 70%, 34 px word spacing, #2B1B12 stroke,
gold #FFD23A active word) onto a clean 1080x1920 MP4 WITHOUT re-rendering Three.js!

Uses Pillow + OpenCV + Remotion's bundled ffmpeg.exe (works even when bundled ffmpeg lacks libass).
"""
import argparse
import json
import os
import re
import subprocess
import sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def find_font(size):
    candidates = [
        r"C:\Windows\Fonts\ariblk.ttf",
        r"C:\Windows\Fonts\Montserrat-ExtraBold.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\impact.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def build_caption_lines(words_path, fps=30):
    raw = json.load(open(words_path, encoding="utf-8"))
    lines = []
    cur = []
    for item in raw:
        w = item["w"]
        f0 = round(float(item["a"]) * fps)
        f1 = max(f0 + 2, round(float(item["b"]) * fps))
        cur.append({"t": w, "f0": f0, "f1": f1})
        ends_sentence = bool(re.search(r"[.!?,]$", w))
        single_punch = bool(re.match(r"^(Boom,|Wait,|PC\.|half!|LOCKED)$", w, re.I))
        if single_punch or ends_sentence or len(cur) >= 2:
            lines.append(cur)
            cur = []
    if cur:
        lines.append(cur)
    return lines


def render_caption_overlay(width, height, visible_words, active_mask, font, y_frac=0.70, gap_px=34, stroke_w=9):
    """Render an RGBA transparent overlay with words strictly horizontally centered at y = y_frac."""
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    texts = [w["t"].upper() for w in visible_words]
    boxes = [draw.textbbox((0, 0), t, font=font, stroke_width=stroke_w) for t in texts]
    widths = [b[2] - b[0] for b in boxes]
    heights = [b[3] - b[1] for b in boxes]

    # Wrap cleanly into max 2 rows if wider than 940 px
    max_row_w = width - 140
    rows = []
    cur_row = []
    cur_w = 0
    for idx, w_px in enumerate(widths):
        add = w_px if not cur_row else gap_px + w_px
        if cur_row and cur_w + add > max_row_w:
            rows.append(cur_row)
            cur_row = [idx]
            cur_w = w_px
        else:
            cur_row.append(idx)
            cur_w += add
    if cur_row:
        rows.append(cur_row)

    row_h = max(heights) if heights else 80
    row_gap = 12
    total_h = len(rows) * row_h + (len(rows) - 1) * row_gap
    y_center = int(round(height * y_frac))
    y_cur = y_center - total_h // 2

    for row in rows:
        rw = sum(widths[i] for i in row) + gap_px * (len(row) - 1)
        x_cur = (width - rw) // 2
        for i in row:
            t = texts[i]
            b = boxes[i]
            fill = (255, 210, 58, 255) if active_mask[i] else (255, 255, 255, 255)
            # Subtle soft dark drop shadow matching kit/Captions.tsx
            draw.text((x_cur - b[0], y_cur - b[1] + 5), t, font=font, fill=(20, 10, 6, 115), stroke_width=stroke_w, stroke_fill=(20, 10, 6, 115))
            draw.text((x_cur - b[0], y_cur - b[1]), t, font=font, fill=fill, stroke_width=stroke_w, stroke_fill=(43, 27, 18, 255))
            x_cur += widths[i] + gap_px
        y_cur += row_h + row_gap

    return np.asarray(img, dtype=np.uint8)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", required=True)
    ap.add_argument("--words", required=True)
    ap.add_argument("--audio", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--ffmpeg", required=True)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--y-frac", type=float, default=0.70)
    ap.add_argument("--font-size", type=int, default=76)
    ap.add_argument("--gap-px", type=int, default=34)
    a = ap.parse_args()

    lines = build_caption_lines(a.words, a.fps)
    cap = cv2.VideoCapture(a.video)
    if not cap.isOpened():
        raise SystemExit(f"Could not open {a.video}")
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    font = find_font(a.font_size)

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    cmd = [
        a.ffmpeg, "-y",
        "-f", "image2pipe", "-vcodec", "mjpeg", "-r", str(a.fps), "-i", "-",
        "-i", a.audio,
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-shortest", "-movflags", "+faststart",
        a.out,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    overlay_cache = {}
    frame_idx = 0
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        line = next((l for l in lines if l and l[0]["f0"] - 2 <= frame_idx < l[-1]["f1"] + 8), None)
        if line:
            vis = [wd for wd in line if frame_idx >= wd["f0"]]
            if vis:
                act = tuple(wd["f0"] <= frame_idx < wd["f1"] + 2 for wd in vis)
                key = (tuple(wd["t"] for wd in vis), act)
                ov = overlay_cache.get(key)
                if ov is None:
                    rgba = render_caption_overlay(w, h, vis, act, font, a.y_frac, a.gap_px, stroke_w=9)
                    # Pre-split alpha & BGR for ultra-fast numpy composite!
                    alpha = rgba[:, :, 3:4].astype(np.float32) / 255.0
                    ov_bgr = rgba[:, :, [2, 1, 0]].astype(np.float32)
                    # Bounding box crop so we only blend the horizontal caption strip (10x faster!)
                    ys = np.where(rgba[:, :, 3] > 0)[0]
                    if len(ys):
                        y0, y1 = int(ys.min()), int(ys.max()) + 1
                        ov = (y0, y1, ov_bgr[y0:y1], alpha[y0:y1])
                    else:
                        ov = False
                    overlay_cache[key] = ov
                if ov:
                    y0, y1, ov_bgr, alpha = ov
                    strip = bgr[y0:y1].astype(np.float32)
                    bgr[y0:y1] = np.clip(strip * (1.0 - alpha) + ov_bgr * alpha, 0, 255).astype(np.uint8)
        ok_enc, buf = cv2.imencode(".jpg", bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 98])
        if ok_enc:
            proc.stdin.write(buf.tobytes())
        frame_idx += 1

    cap.release()
    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        raise SystemExit(f"ffmpeg failed with exit code {rc}")
    print(f"Composited {frame_idx} captioned frames ({len(overlay_cache)} unique cards) -> {a.out}")


if __name__ == "__main__":
    main()
