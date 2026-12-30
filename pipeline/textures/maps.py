"""貼り合わせた面から、PBR の 4 種類の画像（固有色・法線・粗さ・細部の遮蔽）を作る。"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import cv2
import numpy as np
from photo import LUMA, to_srgb, valley
from tile import wrap_blur


@dataclass
class Maps:
    albedo: np.ndarray  # sRGB
    normal: np.ndarray  # 単位ベクトル（x は右、y は下、z は手前）
    roughness: np.ndarray
    ao: np.ndarray


def lobules(field: np.ndarray, radius: float) -> np.ndarray:
    """脂肪の小葉を、溝で囲まれたふくらみとして起こす。単位は画素。

    写真の明暗をそのまま高さにすると、細い溝だけが深く彫れて、小葉が平らになる。そこで、溝の位置だけを写真から取り、
    溝を縁とする膜を内側から押し上げた形（遮蔽つきポアソン方程式の解の平方根）を高さとする。溝が弱い所は、浅くつながる。
    """
    red = field[..., 0] - field[..., 1]
    around = lambda a: cv2.copyMakeBorder(a, 1, 1, 1, 1, cv2.BORDER_WRAP)  # noqa: E731  端の微分も、反対側の端とつなげて求める
    groove = np.max([np.clip(valley(around(wrap_blur(field[..., 3], s)))[1:-1, 1:-1] * s**2, 0, None) for s in (2.5, 4, 6)], 0)  # 暗い谷と、その底を走る赤い血管
    vessel = np.clip(red - wrap_blur(red, 20), 0, None)
    groove = wrap_blur(groove / np.percentile(groove, 90) + 0.5 * vessel / np.percentile(vessel, 90), 1.0)
    n = groove.shape[0]
    hold = 16 / radius**2 + np.clip(cv2.resize(groove, (n // 2, n // 2), interpolation=cv2.INTER_AREA) - 0.25, 0, 2) ** 2
    u = np.zeros_like(hold)
    for _ in range(700):
        u = (sum(np.roll(u, d, a) for d in (1, -1) for a in (0, 1)) + 1) / (4 + hold)
    b = cv2.copyMakeBorder(u.astype(np.float32), 8, 8, 8, 8, cv2.BORDER_WRAP)
    return 2 * np.sqrt(np.clip(cv2.resize(b, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)[16:-16, 16:-16], 0, None))


def comb(field: np.ndarray, sigma: float) -> np.ndarray:
    """線維のある組織：線維の向き（横）にだけぼかして、貼り片の境で短く途切れた筋をつなぐ。コントラストは元に戻す。"""
    n = field.shape[0]
    p = int(4 * sigma)
    wide = cv2.copyMakeBorder(field, 0, 0, p, p, cv2.BORDER_WRAP)
    long = np.dstack([cv2.GaussianBlur(wide[..., k], (0, 1), sigmaX=sigma, sigmaY=0.01)[:, p : p + n] for k in range(field.shape[2])])
    out = 0.4 * field + 0.6 * long
    return out * field.std((0, 1)) / np.maximum(out.std((0, 1)), 1e-6)


def make(field: np.ndarray, chroma: np.ndarray, tissue: dict[str, Any]) -> Maps:
    if "comb" in tissue:
        field = comb(field, tissue["comb"])
    height, vessel = field[..., 3], np.clip(field[..., 4], 0, 1)
    tint, dark = tissue.get("vessel", (0, 0))  # 縮尺をそろえるときに薄まった血管を、写真の濃さ（色みと暗さ）に戻す
    detail = tissue.get("gain", 1) * field[..., :3] * (1 + tint * vessel[..., None]) - dark * vessel[..., None]
    detail = detail - 0.9 * wrap_blur(detail.mean(2), 120)[..., None]  # タイルを並べたときに目立つ、広いむらを除く
    colour = np.exp(detail)
    colour = colour / colour.mean((0, 1)) * np.exp(chroma)
    colour *= tissue["luminance"] / (colour @ LUMA).mean()

    if "vessel" in tissue and "lobule" not in tissue:  # 漿膜の下を走る血管は、色だけが透けて見える。暗さを谷と取り違えないように、まわりの高さで埋める
        rest = 1 - np.clip(1.5 * wrap_blur(vessel, 1.5), 0, 0.98)
        height = height * rest + wrap_blur(height * rest, 10) / wrap_blur(rest, 10) * (1 - rest)
    height = height - wrap_blur(height, 40)
    if "lobule" in tissue:
        height = wrap_blur(lobules(field, tissue["lobule"]) + 5 * (height - wrap_blur(height, 12)), 1.2)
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
