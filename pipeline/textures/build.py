"""実写画像から 8 組織の PBR テクスチャを作り、WebP・一覧・計測値・出典の記録を書き出す。

使い方：python build.py --photos <DSAD の画像を展開したフォルダー> [--out ../../textures] [--only liver,fat]
写真そのものは、このリポジトリに含めない。使った写真は、識別子と SHA-256 で特定できる。
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
from datetime import date
from multiprocessing import Pool
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from maps import Maps, make
from photo import LUMA, extract
from PIL import Image
from quality import measure, to_linear
from tile import assemble, stack

HERE = Path(__file__).parent
SIZES = (1024, 512)
QUALITY = {"albedo": {1024: 92, 512: 92}, "normal": {1024: 88, 512: 88}, "roughness": {1024: 92, 512: 92}, "ao": {1024: 82, 512: 82}}


def webp(a: np.ndarray, quality: int) -> bytes:
    out = io.BytesIO()
    Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(out, "WEBP", quality=quality, method=6)
    return out.getvalue()


def shrink(a: np.ndarray, size: int) -> np.ndarray:
    return a if a.shape[0] == size else cv2.resize(a, (size, size), interpolation=cv2.INTER_AREA)


def encode(m: Maps, size: int, reach: float) -> dict[str, bytes]:
    """法線は、横と縦の傾きを灰色の 2 面にして左右に並べる。RGB で持つより、同じ容量で角度の誤差が小さい。"""
    normal = shrink(m.normal, size)
    normal = normal / np.linalg.norm(normal, axis=2, keepdims=True)
    planes = {
        "albedo": shrink(m.albedo, size),
        "normal": np.hstack([normal[..., 0], normal[..., 1]]) / (2 * reach) + 0.5,
        "roughness": shrink(m.roughness, size),
        "ao": shrink(m.ao, size),
    }
    return {k: webp(v, QUALITY[k][size]) for k, v in planes.items()}


def build(job: tuple[str, dict[str, Any], Path, Path]) -> tuple[str, dict[str, Any], dict[str, Any], list[dict[str, str]]]:
    name, tissue, photos, out = job
    cv2.setNumThreads(1)
    frames, surfaces = {}, []
    for source in tissue["sources"]:
        path = photos / f"dsad__{source['frame']}.jpg"
        frames[source["frame"]] = hashlib.sha256(path.read_bytes()).hexdigest()
        surfaces.append(extract(cv2.imread(str(path)), source, tissue, SIZES[0]))
    join = assemble(surfaces, SIZES[0], tissue["patch"], tissue["seed"]) if "patch" in tissue else stack(surfaces, SIZES[0], tissue["seed"])
    field, order, covered = join
    # 平均の色は、症例ごとの平均をさらに平均する。枚数の多い症例に偏らせない。照明が青に寄った写真（"tone": false）は、模様だけを使う
    cases: dict[str, list[np.ndarray]] = {}
    for source, s in zip(tissue["sources"], surfaces, strict=True):
        if source.get("tone", True):
            cases.setdefault(s.frame[:3], []).append(s.chroma)
    maps = make(field, np.mean([np.mean(v, 0) for v in cases.values()], 0), tissue)
    reach = round(max(0.2, float(np.percentile(np.abs(maps.normal[..., :2]), 99.9))), 3)
    sizes: dict[str, dict[str, int]] = {}
    for size in SIZES:
        (out / str(size)).mkdir(parents=True, exist_ok=True)
        files = encode(maps, size, reach)
        for kind, data in files.items():
            (out / str(size) / f"{name}_{kind}.webp").write_bytes(data)
        sizes[str(size)] = {k: len(v) for k, v in files.items()}
    linear = to_linear(maps.albedo)
    entry = {
        "name": tissue["name"],
        "tileCm": tissue["tileCm"],
        "normalReach": reach,
        "mean": [round(float(v), 4) for v in linear.mean((0, 1))],
        "luminance": round(float((linear @ LUMA).mean()), 4),
        "roughness": round(float(maps.roughness.mean()), 3),
        "bytes": sizes,
    }
    report = {
        "coverage": round(covered, 4),
        "pieces": len(order),
        "cases": sorted(k[1:] for k in cases),
        "highlightShareInPhotos": round(float(np.mean([s.glare for s in surfaces])), 4),
        "excludedShareInPhotos": round(float(np.mean([s.excluded for s in surfaces])), 4),
        "lightColour": [s.light for s in surfaces if s.light],
        **measure(maps.albedo, maps.normal, maps.roughness),
    }
    return name, entry, report, [{"id": k, "sha256": v} for k, v in frames.items()]


def write(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--photos", type=Path, required=True)
    a.add_argument("--out", type=Path, default=HERE / "../../textures")
    a.add_argument("--only", default="")
    a.add_argument("--jobs", type=int, default=4)
    args = a.parse_args()
    plan = json.loads((HERE / "sources.json").read_text())
    chosen = [n for n in plan["tissues"] if not args.only or n in args.only.split(",")]
    jobs = [(n, plan["tissues"][n], args.photos, args.out) for n in chosen]
    args.out.mkdir(parents=True, exist_ok=True)
    index, quality, credit = args.out / "index.json", args.out / "quality.json", args.out / "ATTRIBUTION.json"
    tissues, reports, textures = ({} for _ in range(3))
    if args.only and index.exists():  # 一部だけ作り直すときは、ほかの組織の記録を残す
        tissues, reports = json.loads(index.read_text())["tissues"], json.loads(quality.read_text())["tissues"]
        textures = json.loads(credit.read_text())["textures"]
    with Pool(args.jobs) as pool:
        for name, entry, report, frames in pool.imap_unordered(build, jobs):
            tissues[name], reports[name] = entry, report
            textures[name] = {
                "name": entry["name"],
                "files": [f"{s}/{name}_{k}.webp" for s in SIZES for k in QUALITY],
                "dataset": plan["dataset"]["id"],
                "license": plan["dataset"]["license"],
                "cases": len(report["cases"]),
                "frames": frames,
            }
            print(f"{name:12} 貼り片 {report['pieces']:3}  覆った割合 {report['coverage']:.4f}  容量 {[sum(v.values()) // 1000 for v in entry['bytes'].values()]} KB", flush=True)
    order = [n for n in plan["tissues"] if n in tissues]
    write(index, {"version": 1, "sizes": list(SIZES), "tissues": {n: tissues[n] for n in order}})
    write(quality, {"tissues": {n: reports[n] for n in order}})
    write(credit, {
        "generatedBy": "pipeline/textures/build.py",
        "generatedOn": date.today().isoformat(),
        "datasets": {plan["dataset"]["id"]: plan["dataset"]},
        "changes": "反射・照明むら・起伏の陰を除き、複数の写真の一部を回転・裏返しして貼り合わせ、固有色・法線・粗さ・遮蔽の画像に変換した。",
        "textures": {n: textures[n] for n in order},
        "notUsed": plan["notUsed"],
    })


if __name__ == "__main__":
    main()
