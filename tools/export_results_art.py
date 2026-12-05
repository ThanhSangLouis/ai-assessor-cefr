"""Export the approved results-page art (SCRUM-156) to static WebP.

The design handoff (docs/design/shared/revision-v4/handoff/assets.json) pins
twelve banners, one per world and day/night, with the companion painted in,
and the atlas of the 17 achievement pictures (5 x 4 cells). Each source is
checked against its pinned SHA-256 before anything is written; the PNGs stay in
docs/design and only the downsampled WebP files go into the app.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
HANDOFF = ROOT / "docs/design/shared/revision-v4/handoff/assets.json"
OUTPUT = ROOT / "src/aicefr/api/static/art/results"
BANNER_WIDTHS = (768, 1280, 1800)
ATLAS_WIDTH = 1000  # 200 px per cell: a 100 px medal at DPR 2


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _banner_name(source: Path) -> tuple[str, str]:
    """(world, mode) from forest-banner-day.png or banners-v3/snow-night.png."""
    stem = source.stem
    if stem.startswith("forest-banner-"):
        return "forest", stem.removeprefix("forest-banner-")
    world, mode = stem.split("-")
    return world, mode


def main() -> None:
    assets = json.loads(HANDOFF.read_text(encoding="utf-8"))
    OUTPUT.mkdir(parents=True, exist_ok=True)
    exports = []
    for asset in assets:
        source = ROOT / asset["path"]
        digest = _sha256(source)
        if digest != asset["sha256"]:
            raise ValueError(f"{source} does not match the handoff pin")
        image = Image.open(source)
        if image.size != (asset["width"], asset["height"]):
            raise ValueError(f"Unexpected size for {source}: {image.size}")
        if "achievement" in source.stem:
            targets = [(OUTPUT / "achievements-v4.webp", ATLAS_WIDTH)]
            image = image.convert("RGBA")
        else:
            world, mode = _banner_name(source)
            targets = [(OUTPUT / f"banner-{world}-{mode}-{w}.webp", w) for w in BANNER_WIDTHS]
            image = image.convert("RGB")
        for target, width in targets:
            if width > image.width:
                raise ValueError(f"{target.name} would upscale {source}")
            size = (width, round(width * image.height / image.width))
            image.resize(size, Image.Resampling.LANCZOS).save(target, quality=86, method=6)
            exports.append(
                {
                    "file": target.relative_to(ROOT).as_posix(),
                    "source": asset["path"],
                    "source_sha256": digest,
                    "size": list(size),
                    "bytes": target.stat().st_size,
                    "sha256": _sha256(target),
                }
            )
    manifest = OUTPUT / "manifest.json"
    manifest.write_text(json.dumps(exports, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Exported {len(exports)} WebP files to {OUTPUT.relative_to(ROOT).as_posix()}")


if __name__ == "__main__":
    main()
