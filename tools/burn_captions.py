"""Generate Rick-style word-by-word .ass captions (and optionally burn them in via ffmpeg).

Reads either rick-style-short's `vo_words.json` ([{"w","s","e"}]) or cartoon-shorts-kit's
`words_<lang>.json` ([{"w","a","b"}]).

Style targets (measured from Rick's Clips & cartoon-shorts-kit):
  - White bold sans (`Montserrat ExtraBold`, fallback `Arial Black`) with crisp black outline
  - Centred at ~70% of 1080x1920 height (y ≈ 1344; MarginV = 576 from bottom)
  - Hard swap on every word (no fade, no karaoke sweep, no colour pop)
  - >= 60% single-word cards, <= 18 chars per card

Usage:
  python -I tools/burn_captions.py audio/vo_words.json --ass out/captions.ass
  python -I tools/burn_captions.py audio/vo_words.json --ass out/captions.ass --video out/clean.mp4 --out out/final_captioned.mp4
"""
import argparse
import json
import os
import subprocess
import sys


def fmt_ass_time(sec):
    sec = max(0.0, float(sec))
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60.0
    return f"{h}:{m:02d}:{s:05.2f}"


def load_words(path):
    with open(path, encoding="utf-8") as fh:
        data = json.load(fh)
    out = []
    for item in data:
        w = str(item.get("w", "")).strip()
        if not w:
            continue
        # Prioritize a/b (cartoon-shorts-kit) before s/e so sentence-index 's' in words_<lang>.json is never read as start time
        s = item["a"] if "a" in item else item["s"]
        e = item["b"] if "b" in item else item["e"]
        out.append({"w": w, "s": float(s), "e": float(e)})
    return out


def build_cards(words, max_chars=18):
    """Keep single words by default; only pair ultra-short (<0.12s) function words if <= max_chars."""
    short_fn = {"a", "an", "the", "to", "of", "in", "on", "at", "he", "it", "is", "by"}
    cards = []
    i = 0
    while i < len(words):
        cur = words[i]
        dur = cur["e"] - cur["s"]
        if (
            i + 1 < len(words)
            and dur < 0.12
            and cur["w"].lower().strip(".,!?\"'") in short_fn
            and len(cur["w"]) + 1 + len(words[i + 1]["w"]) <= max_chars
            and (words[i + 1]["s"] - cur["e"]) < 0.08
        ):
            nxt = words[i + 1]
            cards.append({"text": f"{cur['w']} {nxt['w']}", "s": cur["s"], "e": nxt["e"], "n": 2})
            i += 2
        else:
            cards.append({"text": cur["w"], "s": cur["s"], "e": cur["e"], "n": 1})
            i += 1
    # Snap tiny gaps (<0.15s) so words swap cleanly without blinking off
    for idx in range(len(cards) - 1):
        if 0 < (cards[idx + 1]["s"] - cards[idx]["e"]) < 0.15:
            cards[idx]["e"] = cards[idx + 1]["s"]
    return cards


def write_ass(cards, ass_path, font="Montserrat ExtraBold", fontsize=96, y_frac=0.70):
    play_w, play_h = 1080, 1920
    pos_x = play_w // 2
    pos_y = int(round(play_h * y_frac))
    margin_v = int(round(play_h * (1.0 - y_frac)))
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {play_w}
PlayResY: {play_h}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font},{fontsize},&H00FFFFFF,&H00FFFFFF,&H00121B2B,&H00000000,-1,0,0,0,100,100,0,0,1,9,0,5,60,60,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    for c in cards:
        txt = c["text"].replace("{", "(").replace("}", ")")
        # Strict horizontal & vertical centering at (540, y=70%) via \an5\pos so single-word lines never drift left!
        lines.append(f"Dialogue: 0,{fmt_ass_time(c['s'])},{fmt_ass_time(c['e'])},Default,,0,0,0,,{{\\an5\\pos({pos_x},{pos_y})}}{txt}\n")
    os.makedirs(os.path.dirname(os.path.abspath(ass_path)), exist_ok=True)
    with open(ass_path, "w", encoding="utf-8") as fh:
        fh.writelines(lines)


def main():
    ap = argparse.ArgumentParser(description="Build Rick-style word-by-word .ass captions and optionally burn into MP4.")
    ap.add_argument("words_json", help="vo_words.json or words_<lang>.json")
    ap.add_argument("--ass", required=True, help="Output .ass subtitle path")
    ap.add_argument("--font", default="Montserrat ExtraBold", help="Font name (default Montserrat ExtraBold)")
    ap.add_argument("--fontsize", type=int, default=96, help="Font size at 1080x1920 (default 96)")
    ap.add_argument("--y-frac", type=float, default=0.70, help="Vertical center fraction (default 0.70)")
    ap.add_argument("--video", help="Optional clean input MP4 to burn captions onto")
    ap.add_argument("--out", help="Output captioned MP4 (required if --video is given)")
    a = ap.parse_args()

    words = load_words(a.words_json)
    if not words:
        raise SystemExit(f"No words found in {a.words_json}")
    cards = build_cards(words)
    single_pct = 100.0 * sum(1 for c in cards if c["n"] == 1) / len(cards)
    write_ass(cards, a.ass, font=a.font, fontsize=a.fontsize, y_frac=a.y_frac)
    print(f"Wrote {len(cards)} caption cards ({single_pct:.1f}% single-word) -> {a.ass}")

    if a.video:
        if not a.out:
            raise SystemExit("--out is required when --video is provided")
        if os.path.exists(a.out):
            raise SystemExit(f"Refusing to overwrite existing output: {a.out}")
        ass_esc = a.ass.replace("\\", "/").replace(":", "\\:")
        cmd = [
            "ffmpeg", "-n", "-i", a.video,
            "-vf", f"ass='{ass_esc}'",
            "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p",
            "-c:a", "copy", "-movflags", "+faststart", a.out
        ]
        subprocess.run(cmd, check=True)
        print(f"Burned captions -> {a.out}")


if __name__ == "__main__":
    main()
