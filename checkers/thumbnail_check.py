"""Compare clean and titled Remotion stills after look_check.py on each."""
import json
from pathlib import Path

import cv2
import numpy as np


def verify(root):
    qa = root / "thumbnail-qa"
    images, results = [], {}
    for name in ("clean", "vertical"):
        image = cv2.imread(str(root / f"thumbnail_{name}_1080x1920.png"))
        if image is None or image.shape != (1920, 1080, 3):
            raise ValueError(f"{name} must be a 1080 x 1920 PNG")
        images.append(image)
        report = json.loads((qa / name / "look_report.json").read_text(encoding="utf8"))
        mask = (image.max(axis=2) < 5).astype(np.uint8)
        blocks = cv2.erode(mask, np.ones((16, 16), np.uint8), borderValue=0)
        results[name] = {
            "nearWhite": report["max_near_white"], "nearBlack": report["max_black_share"],
            "contrast": report["median_contrast"], "solidBlackBlock": bool(blocks.any()),
            "pass": not (report["fails"] or report["warnings"] or blocks.any())
                    and report["max_near_white"] <= .35 and report["max_black_share"] <= .03
                    and report["median_contrast"] >= 20,
        }
    # Disregard only the low-opacity tail of the glow around the ink.
    y, x = np.where(cv2.absdiff(*images).max(axis=2) > 24)
    if not len(x):
        raise ValueError("No title found")
    results["title"] = {"bounds": list(map(int, (x.min(), y.min(), x.max(), y.max()))),
                        "pass": bool(x.min() > 0 and x.max() < 1079 and y.min() >= 420 and y.max() < 1500)}
    (qa / "result.json").write_text(json.dumps(results, indent=2), encoding="utf8")
    print(json.dumps(results))
    return all(r["pass"] for r in results.values())


if __name__ == "__main__":
    raise SystemExit(0 if verify(Path("out")) else 1)
