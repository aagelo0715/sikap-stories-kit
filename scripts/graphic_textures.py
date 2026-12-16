"""Install verified CC0 Poly Haven materials for the graphic look and showcase."""
from hashlib import md5
from io import BytesIO
from pathlib import Path

import requests
from PIL import Image

DEST = Path(__file__).resolve().parents[1] / "public" / "tex"
MAPS = {"Diffuse":"col", "nor_gl":"nor", "Rough":"rough", "AO":"ao"}
SURFACES = ("asphalt_02", "concrete_wall_004", "wood_floor_worn", "rusty_metal_04", "plastered_wall_04")


SHOWCASE = ("wood_floor_worn", "oak_wood_planks", "plastered_wall_04", "rusty_metal_04",
            "mossy_rock", "grass_ground", "dirt_floor", "bark_brown_02")


def install():
    DEST.mkdir(exist_ok=True, parents=True)
    with requests.Session() as client:
        client.headers.update({"User-Agent": "SikapStories/1.0 (animation texture prep)"})
        sky = "qwantani_sunset_puresky"
        path = DEST.parent / "sky" / f"{sky}_2k.hdr"
        path.parent.mkdir(exist_ok=True)
        response = client.get(f"https://api.polyhaven.com/files/{sky}", timeout=30)
        response.raise_for_status()
        hdr = response.json()["hdri"]["2k"]["hdr"]
        if not path.exists() or md5(path.read_bytes()).hexdigest() != hdr["md5"]:
            response = client.get(hdr["url"], timeout=90)
            response.raise_for_status()
            if md5(response.content).hexdigest() != hdr["md5"]:
                raise ValueError(f"Checksum mismatch for {path}")
            path.write_bytes(response.content)
        for name, size in [(n, "2k") for n in SURFACES] + [(n, "1k") for n in SHOWCASE]:
            response = client.get(f"https://api.polyhaven.com/files/{name}", timeout=30)
            response.raise_for_status()
            files = response.json()
            for kind, suffix in MAPS.items():
                if size == "1k" and kind == "AO":
                    continue
                entry = files[kind][size]["jpg"]
                path = DEST / f"{name}_{suffix}_{size}.jpg"
                if path.exists() and md5(path.read_bytes()).hexdigest() == entry["md5"]:
                    continue
                response = client.get(entry["url"], timeout=90)
                response.raise_for_status()
                data = response.content
                if md5(data).hexdigest() != entry["md5"]:
                    raise ValueError(f"Checksum mismatch for {path}")
                with Image.open(BytesIO(data)) as image:
                    if max(image.size) != (2048 if size == "2k" else 1024):
                        raise ValueError(f"Unexpected dimensions for {path}: {image.size}")
                    image.verify()
                path.write_bytes(data)
            print(f"PASS {name} {size} x {4 if size == '2k' else 3}", flush=True)


if __name__ == "__main__":
    install()
