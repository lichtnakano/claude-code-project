"""できたテクスチャの良否を数値にする。build.py（圧縮前）と check.py（配布する WebP）の両方が使う。"""

from __future__ import annotations

from typing import Any

import numpy as np
from photo import LUMA
from tile import wrap_blur


def to_linear(srgb: np.ndarray) -> np.ndarray:
    return np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4).astype(np.float32)


def mend(a: np.ndarray) -> np.ndarray:
    """端の 5 画素を、反対側の端も含めてならす。アプリは読み込み時に同じ処理をする（src/scene/textures.ts）。

    WebP は画像の外側を参照しないため、端にだけ圧縮むらの段差（255 階調で 1〜2）が残る。それを消す。
    """
    n = a.shape[0]
    near = np.clip((5 - np.minimum(np.arange(n), np.arange(n)[::-1])) / 4, 0, 1).astype(np.float32)
    for axis in (1, 0):
        soft = sum(w * np.roll(a, k, axis) for k, w in zip(range(-2, 3), (1, 4, 6, 4, 1), strict=True)) / 16
        share = near.reshape([-1 if i == axis else 1 for i in range(a.ndim)])
        a = a * (1 - share) + soft * share
    return a


def edge_step(a: np.ndarray) -> float:
    """端の段差の大きさ（255 階調）。内部の隣り合う列の差の中央値を引く。"""
    a = a if a.ndim == 3 else a[..., None]
    steps = [np.abs(np.roll(a, -1, axis) - a).mean((1 - axis, 2)) * 255 for axis in (0, 1)]
    return round(max(float(s[-1] - np.median(s[:-1])) for s in steps), 2)


def seams(a: np.ndarray) -> dict[str, list[float]]:
    """端どうしの差を、内部の隣り合う列（行）の差と比べる。[端の値, 内部の 99 パーセンタイル]、単位は内部の中央値。"""
    a = a if a.ndim == 3 else a[..., None]
    out = {}
    for label, axis in (("x", 1), ("y", 0)):
        step = np.abs(np.roll(a, -1, axis) - a).mean((1 - axis, 2))
        inside = step[:-1]
        out[label] = [round(float(v / np.median(inside)), 3) for v in (step[-1], np.percentile(inside, 99))]
    return out


def leftover_highlights(albedo: np.ndarray) -> float:
    """固有色に残った反射の割合：周囲の 1.6 倍より明るく、色が薄い画素。"""
    light = to_linear(albedo)
    bright = light @ LUMA
    around = wrap_blur(bright, 24)
    dull = 1 - light.min(2) / (light.max(2) + 1e-4)
    return round(float(((bright > 1.6 * around) & (dull < 0.55 * np.median(dull))).mean()), 5)


def repetition(albedo: np.ndarray) -> float:
    """広いむらの強さ（明るさの対数の標準偏差、ぼかし幅 1/16）。大きいほど、並べたときに同じ模様の反復が目につく。"""
    bright = np.log(to_linear(albedo) @ LUMA + 0.01)
    return round(float(wrap_blur(bright, albedo.shape[0] / 16).std()), 4)


def measure(albedo: np.ndarray, normal: np.ndarray, roughness: np.ndarray) -> dict[str, Any]:
    n = normal / np.linalg.norm(normal, axis=2, keepdims=True)
    return {
        "seam": {"albedo": seams(albedo), "normal": seams(n), "roughness": seams(roughness)},
        "leftoverHighlights": leftover_highlights(albedo),
        "broadUnevenness": repetition(albedo),
        "meanTiltDeg": round(float(np.degrees(np.arccos(np.clip(n[..., 2], -1, 1))).mean()), 2),
        "leanDeg": round(float(np.degrees(np.hypot(*n[..., :2].mean((0, 1))))), 3),
        "roughness": [round(float(v), 3) for v in np.percentile(roughness, [5, 50, 95])],
    }

