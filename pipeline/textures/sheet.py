"""写真とテクスチャを並べた比較図を作る。左から、写真 2 枚（同じ縮尺）、2×2 に並べた固有色、同軸光で照らした見え方。

使い方：python sheet.py --photos <フォルダー> --out <図のファイル名>
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from check import read
from photo import to_display
from PIL import Image, ImageDraw, ImageFont
from quality import mend, to_linear

HERE = Path(__file__).parent
CELL, GAP, HEAD = 400, 8, 34
FONTS = ("/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf", "/usr/share/fonts/truetype/fonts-japanese-gothic.ttf")


def font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    found = next((f for f in FONTS if Path(f).exists()), None)
    return ImageFont.truetype(found, size) if found else ImageFont.load_default(size)


def photo_cell(path: Path, source: dict, tile_cm: float) -> np.ndarray:
    """採取範囲の中心を、テクスチャと同じ縮尺（1 マス = タイル 1 枚分の長さ）で切り出す。"""
    bgr = cv2.imread(str(path))
    points = np.array(source.get("area") or source["line"])
    centre = (points.min(0) + points.max(0)) / 2
    side = min(tile_cm * source["pxPerCm"], 860)
    x, y = (int(np.clip(c - side / 2, low, high - side)) for c, low, high in zip(centre, (0, 80), (1280, 945), strict=True))
    crop = bgr[y : y + int(side), x : x + int(side), ::-1]
    size = round(CELL * side / (tile_cm * source["pxPerCm"]))
    out = np.zeros((CELL, CELL, 3), np.uint8)
    at = (CELL - size) // 2
    out[at : at + size, at : at + size] = cv2.resize(crop, (size, size), interpolation=cv2.INTER_AREA if side > size else cv2.INTER_CUBIC)
    return out


def lit(albedo: np.ndarray, normal: np.ndarray, roughness: np.ndarray, ao: np.ndarray) -> np.ndarray:
    """カメラと同じ軸の光で、平らな面を正面から照らした見え方。"""
    n = albedo.shape[0]
    y, x = np.mgrid[:n, :n] / n - 0.5
    view = np.dstack([-x * 0.5, -y * 0.5, np.ones((n, n))])
    view /= np.linalg.norm(view, axis=2, keepdims=True)
    facing = np.clip((normal * view).sum(2), 0, 1)
    a = roughness**2
    shine = a * a / (np.pi * (facing**2 * (a * a - 1) + 1) ** 2)
    fall = 1 / (1 + 2.4 * (x**2 + y**2))
    exposure = 2.4 / (albedo[..., 0].mean() + 0.2)
    return to_display((albedo * (facing * ao)[..., None] * exposure + 0.031 * shine[..., None]) * fall[..., None])


def tissue_row(root: Path, photos: Path, name: str, tissue: dict, entry: dict) -> list[np.ndarray]:
    maps = {k: read(root / "1024" / f"{name}_{k}.webp") for k in ("albedo", "normal", "roughness", "ao")}
    grey = {k: v if v.ndim == 2 else v[..., 1] for k, v in maps.items()}
    albedo = to_linear(mend(maps["albedo"][..., :3]))
    xy = (mend(np.dstack(np.hsplit(grey["normal"], 2))) - 0.5) * 2 * entry["normalReach"]
    normal = np.dstack([xy, np.sqrt(np.clip(1 - (xy**2).sum(2), 0, 1))])
    flat = to_display(albedo * 2.4 / (albedo[..., 0].mean() + 0.2))
    seen: list[dict] = []
    for s in sorted(tissue["sources"], key=lambda s: -cv2.contourArea(np.array(s["area"], np.int32)) if "area" in s else 0):
        if all(s["frame"][:3] != t["frame"][:3] for t in seen):  # 2 枚は、できるだけ別の症例から選ぶ
            seen.append(s)
    seen = (seen + [s for s in tissue["sources"] if s not in seen])[:2]
    shrink = lambda a: (cv2.resize(a, (CELL, CELL), interpolation=cv2.INTER_AREA) * 255 + 0.5).astype(np.uint8)  # noqa: E731
    return [
        *(photo_cell(photos / f"dsad__{s['frame']}.jpg", s, tissue["tileCm"]) for s in seen),
        shrink(np.tile(flat, (2, 2, 1))),
        shrink(lit(albedo, normal, mend(grey["roughness"]), grey["ao"])),
    ]


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--photos", type=Path, required=True)
    a.add_argument("--textures", type=Path, default=HERE / "../../textures")
    a.add_argument("--out", type=Path, required=True)
    args = a.parse_args()
    plan = json.loads((HERE / "sources.json").read_text())
    index = json.loads((args.textures / "index.json").read_text())["tissues"]
    names = list(plan["tissues"])
    rows = (len(names) + 1) // 2
    block = 4 * CELL + 3 * GAP
    sheet = Image.new("RGB", (2 * block + 3 * 20, rows * (CELL + HEAD + GAP) + 92), (14, 20, 28))
    draw = ImageDraw.Draw(sheet)
    draw.text((20, 14), "実写の腹腔鏡画像と、そこから作ったテクスチャ（同じ縮尺）", font=font(26), fill=(238, 243, 247))
    for i, name in enumerate(names):
        x0, y0 = 20 + (i % 2) * (block + 20), 56 + (i // 2) * (CELL + HEAD + GAP)
        entry = index[name]
        size = sum(entry["bytes"]["1024"].values()) // 1000, sum(entry["bytes"]["512"].values()) // 1000
        text = f"{entry['name']}　1 辺 {entry['tileCm']} cm　{size[0]} KB／{size[1]} KB　｜　写真、写真、固有色（2×2 に反復）、同軸光での見え方"
        draw.text((x0, y0 + 8), text, font=font(19), fill=(166, 214, 208))
        for k, cell in enumerate(tissue_row(args.textures, args.photos, name, plan["tissues"][name], entry)):
            sheet.paste(Image.fromarray(cell), (x0 + k * (CELL + GAP), y0 + HEAD))
    d = plan["dataset"]
    draw.text((20, sheet.height - 30), f"写真：{d['id']}（{d['authors'].split(',')[0]} ほか、{d['citation']}、doi:{d['doi']}、{d['license']}）の一部を切り出して使用", font=font(17), fill=(150, 165, 178))
    args.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out, quality=88)
    print(args.out, sheet.size)


if __name__ == "__main__":
    main()
