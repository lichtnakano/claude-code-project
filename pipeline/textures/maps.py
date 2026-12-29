"""貼り合わせた面から、PBR の 4 種類の画像（固有色・法線・粗さ・細部の遮蔽）を作る。"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
from photo import LUMA, to_srgb
from tile import wrap_blur


@dataclass
class Maps:
    albedo: np.ndarray  # sRGB
    normal: np.ndarray  # 単位ベクトル（x は右、y は下、z は手前）
    roughness: np.ndarray
    ao: np.ndarray


def make(field: np.ndarray, chroma: np.ndarray, tissue: dict[str, Any]) -> Maps:
    detail, height, vessel = field[..., :3], field[..., 3], np.clip(field[..., 4], 0, 1)
    detail = detail - 0.9 * wrap_blur(detail.mean(2), 120)[..., None]  # タイルを並べたときに目立つ、広いむらを除く
    colour = np.exp(detail)
    colour = colour / colour.mean((0, 1)) * np.exp(chroma)
    colour *= tissue["luminance"] / (colour @ LUMA).mean()

    height = height - wrap_blur(height, 40)
    gx, gy = ((np.roll(height, -1, a) - np.roll(height, 1, a)) / 2 for a in (1, 0))
    k = tissue["slope"] / np.sqrt((gx**2 + gy**2).mean() + 1e-9)
    z = 1 / np.sqrt(1 + (gx * k) ** 2 + (gy * k) ** 2)
    normal = np.dstack([-gx * k * z, -gy * k * z, z])

    depth, ao = height * k, np.ones_like(height)  # depth：画素を単位とする高さ
    for sigma in (3, 8, 20):
        ao -= 0.55 * np.clip((wrap_blur(depth, sigma) - depth) / (1.6 * sigma), 0, 0.6)
    ao = np.clip(wrap_blur(ao, 1.0), 0.35, 1)

    # 粗さ：細かな凹凸が多い所ほど反射が広がる。溝と血管の上も、わずかに粗くする
    fine = np.abs(height - wrap_blur(height, 4))
    busy = np.clip(wrap_blur(fine, 6) / (fine.mean() + 1e-6) - 1, -1, 2)
    base, spread = tissue["roughness"]
    roughness = np.clip(base + 0.5 * spread * busy + 0.05 * (1 - ao) + 0.05 * vessel, 0.08, 0.9)
    return Maps(to_srgb(np.clip(colour, 0, 1)), normal.astype(np.float32), roughness.astype(np.float32), ao.astype(np.float32))
