"""配布するテクスチャの検査。写真がなくても動く。1 つでも基準を外れると、終了コード 1 を返す。"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from quality import edge_step, measure, mend

KB = 1000
LIMIT = {1024: 500 * KB, 512: 150 * KB}  # 1 組織あたりの合計（固有色・法線・粗さ・遮蔽）
STEP = 3.0  # ファイルのままの端の段差（255 階調）。法線では約 0.4°、粗さでは 0.012 に当たり、見分けられない大きさ
KINDS = ("albedo", "normal", "roughness", "ao")
TISSUES = ("liver", "gallbladder", "serosa", "fat", "peritoneum", "muscle", "areolar", "vessel")


def read(path: Path) -> np.ndarray:
    return np.asarray(Image.open(path)).astype(np.float32) / 255


def main() -> int:
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "../../textures"
    index = json.loads((root / "index.json").read_text())["tissues"]
    credit = json.loads((root / "ATTRIBUTION.json").read_text())
    bad: list[str] = []
    seen = {str(p.relative_to(root)) for p in root.rglob("*.webp")}
    listed: set[str] = set()
    print("端/99%：端どうしの差と、内部の列の差の 99 パーセンタイル（読み込み後）。段差：ファイルのままの端の段差（255 階調）")
    print(f"{'組織':12}{'画素':>6}{'合計KB':>8}{'端/99% 固有色(横,縦)':>26}{'端/99% 法線(横,縦)':>28}{'段差':>8}{'残った反射':>8}{'傾き°':>7}")
    for name in TISSUES:
        entry = credit["textures"].get(name)
        if name not in index or not entry:
            bad.append(f"{name}：一覧または出典の記録がない")
            continue
        listed |= set(entry["files"])
        if not entry["frames"] or any(len(f["sha256"]) != 64 for f in entry["frames"]) or entry["dataset"] not in credit["datasets"]:
            bad.append(f"{name}：出典の記録が不完全")
        for size, limit in LIMIT.items():
            path = {k: root / str(size) / f"{name}_{k}.webp" for k in KINDS}
            if not all(p.exists() for p in path.values()):
                bad.append(f"{name} {size}：ファイルが足りない")
                continue
            total = sum(p.stat().st_size for p in path.values())
            if total > limit:
                bad.append(f"{name} {size}：{total / KB:.0f} KB が上限 {limit / KB:.0f} KB を超える")
            maps = {k: read(p) for k, p in path.items()}
            wide = {k: v.shape[:2] for k, v in maps.items()}
            if any(wide[k] != (size, size * (2 if k == "normal" else 1)) for k in KINDS):
                bad.append(f"{name} {size}：画像の大きさが違う {wide}")
                continue
            grey = {k: v if v.ndim == 2 else v[..., 1] for k, v in maps.items()}
            planes = np.dstack(np.hsplit(grey["normal"], 2))
            step = max(edge_step(maps["albedo"][..., :3]), edge_step(planes), edge_step(grey["roughness"]))
            if step > STEP:
                bad.append(f"{name} {size}：端の段差が 255 階調で {step} ある")
            xy = (mend(planes) - 0.5) * 2 * index[name]["normalReach"]
            normal = np.dstack([xy, np.sqrt(np.clip(1 - (xy**2).sum(2), 0, 1))])
            m = measure(mend(maps["albedo"][..., :3]), normal, mend(grey["roughness"]))
            for kind, axes in m["seam"].items():
                for axis, (edge, high) in axes.items():
                    if edge > high:
                        bad.append(f"{name} {size}：{kind} の {axis} 方向の端の差 {edge} が、内部の 99 パーセンタイル {high} を超える")
            if m["leftoverHighlights"] > 0.001:
                bad.append(f"{name} {size}：反射が {m['leftoverHighlights']:.2%} 残っている")
            show = lambda k, m=m: " ".join(f"{e:.2f}/{h:.2f}" for e, h in m["seam"][k].values())  # noqa: E731
            print(f"{name:12}{size:>6}{total / KB:>8.0f}{show('albedo'):>24}{show('normal'):>26}{step:>10.2f}{m['leftoverHighlights']:>11.3%}{m['meanTiltDeg']:>8.1f}")
    for f in sorted(seen ^ listed):
        bad.append(f"{f}：出典の記録と実際のファイルが一致しない")
    print("\n".join(["", *bad]) if bad else "\nすべての基準を満たす")
    return int(bool(bad))


if __name__ == "__main__":
    sys.exit(main())
