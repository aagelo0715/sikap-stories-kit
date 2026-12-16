"""Assemble the six independent Remotion stills at the requested review size."""
from pathlib import Path
from PIL import Image
out = Path(__file__).resolve().parents[2] / "out"
ims = sorted((out / "sync/frames").glob("*.png"))
assert len(ims) == 6
sheet = Image.new("RGB", (1080,1920))
for i, path in enumerate(ims):
    with Image.open(path) as src:
        assert src.size == (540,960)
        sheet.paste(src.convert("RGB").crop((0,160,540,800)), (i%2*540, i//2*640))
sheet.save(out / "sync/detail.jpg", quality=96, subsampling=0)
sheet.resize((540,960), Image.Resampling.LANCZOS).save(out / "sync_check_6up.jpg", quality=96, subsampling=0)
