#!/usr/bin/env python3
"""Builds public/earth/ from free originals. Needs Pillow and numpy.

Usage: python3 -I scripts/build-earth-textures.py <empty download folder>
Sources and licences are listed in docs/earth-textures.md.
"""
import io
import math
import sys
import urllib.request
from datetime import date, timedelta
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
OUT = Path(__file__).resolve().parent.parent / "public" / "earth"
NASA = "https://assets.science.nasa.gov/content/dam/science/esd/eo/images"
DAY = f"{NASA}/bmng/bmng-topography-bathymetry/december/world.topo.bathy.200412.3x21600x10800.jpg"
NIGHT = f"{NASA}/imagerecords/144000/144898/BlackMarble_2016_3km.jpg"
GIBS = ("https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1"
        "&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=4096&HEIGHT=2048")
TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/4/{x}/{y}.png"
Z = 16  # tiles per side at zoom 4


def get(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=600) as r:
        return r.read()


def cached(folder: Path, name: str, url: str) -> Path:
    p = folder / name
    if not p.exists():
        p.write_bytes(get(url))
    return p


def rgb(path: Path, size: tuple[int, int]) -> Image.Image:
    return Image.open(path).convert("RGB").resize(size, Image.LANCZOS)


def height(folder: Path) -> np.ndarray:
    """Elevation above sea level (0..6400 m as 0..255), Web Mercator tiles re-projected to lat/lon."""
    merc = np.zeros((Z * 256, Z * 256), np.float32)
    for x in range(Z):
        for y in range(Z):
            data = cached(folder, f"t{x}_{y}.png", TILES.format(x=x, y=y)).read_bytes()
            t = np.asarray(Image.open(io.BytesIO(data)).convert("RGB"), np.float32)
            merc[y * 256:(y + 1) * 256, x * 256:(x + 1) * 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
    lat = np.radians(90 - (np.arange(2048) + 0.5) * 180 / 2048)
    lat = np.clip(lat, -math.radians(85), math.radians(85))
    row = (1 - np.arcsinh(np.tan(lat)) / math.pi) / 2 * (Z * 256) - 0.5
    eq = merc[np.clip(row.round().astype(int), 0, Z * 256 - 1)]
    return (np.clip(eq, 0, 6400) * 255 / 6400).astype(np.uint8)


def clouds(folder: Path, day: Image.Image) -> tuple[np.ndarray, str]:
    """Same rule as src/earth/scene/clouds.ts: how much whiter than the cloud-free picture."""
    for back in range(1, 6):
        d = (date.today() - timedelta(days=back)).isoformat()
        p = cached(folder, f"viirs_{d}.jpg", f"{GIBS}&FORMAT=image/jpeg&LAYERS=VIIRS_NOAA20_CorrectedReflectance_TrueColor&TIME={d}")
        v = np.asarray(Image.open(p).convert("RGB"), np.float32)
        if (v[1024].max(axis=1) > 8).mean() > 0.9:
            base = np.asarray(day.resize((4096, 2048)), np.float32).min(axis=2)
            return (np.clip((v.min(axis=2) - base - 80) / 150, 0, 1) * 255).astype(np.uint8), d
    raise SystemExit("No recent cloud picture")


def main() -> None:
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)

    day = rgb(cached(folder, "day.jpg", DAY), (8192, 4096))
    night = np.asarray(rgb(cached(folder, "night.jpg", NIGHT), (8192, 4096)), np.float32)
    # Black Marble shows land in dim blue; keep only the lights (red channel above that floor).
    night = Image.fromarray((np.clip((night[..., 0] - 22) / 233, 0, 1) * 255).astype(np.uint8)).convert("RGB")
    for tier, w, q in (("8k", 8192, 82), ("4k", 4096, 84), ("2k", 2048, 78)):
        for name, im in (("day", day), ("night", night)):
            im.resize((w, w // 2), Image.LANCZOS).save(OUT / f"{name}_{tier}.webp", quality=q, method=6)

    mask = cached(folder, "osm.png", f"{GIBS}&FORMAT=image/png&LAYERS=OSM_Land_Water_Map")
    wat = Image.fromarray(((np.asarray(Image.open(mask).convert("L")) > 100) * 255).astype(np.uint8))
    cl, when = clouds(folder, day)
    h = height(folder)
    # Red = height, green = roughness (unused by the shader), blue = clouds.
    brc = Image.fromarray(np.dstack([h, np.full_like(h, 128), cl]))
    for tier, w in (("4k", 4096), ("2k", 2048)):
        wat.resize((w, w // 2), Image.LANCZOS).convert("RGB").save(OUT / f"wat_{tier}.webp", quality=80, method=6)
        # 4:4:4 so the three packed channels do not bleed into each other.
        brc.resize((w, w // 2), Image.LANCZOS).save(OUT / f"brc_{tier}.jpg", quality=86, subsampling=0, optimize=True)
    print(f"Stored clouds are from {when}: set STORED_CLOUD_DATE in src/earth/scene/clouds.ts")


if __name__ == "__main__":
    main()
