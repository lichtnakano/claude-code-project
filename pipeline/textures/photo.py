"""実写の 1 枚から、反射・照明むら・映り込みを除いた組織の表面だけを取り出す。"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import cv2
import numpy as np

LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)
PANEL = (75, 950)  # 画面の上端と下端にある手術支援ロボットの表示。採取範囲には含めない

# カメラの階調特性：表示値 = CEILING × 光量 ／（1 + 光量）。
# 同じ組織でも、暗い所では赤く、明るい所では白く写る。「同じ組織なら、赤・緑・青の光量の比は一定」という条件から
# 写真全体で推定した曲線を、この式で近似した。sRGB の曲線で戻すより、明るさによる色の変化が半分以下になる。
CEILING = 1.14
SHARP = 0.012  # これより細部が弱い範囲は、煙やぼけで模様が失われているとみなす（採用した範囲の最小は 0.018）


@dataclass
class Surface:
    """採取した範囲。field は（赤・緑・青の細部、起伏、血管）の 5 面で、単位は光量の自然対数。"""

    frame: str
    field: np.ndarray
    valid: np.ndarray
    chroma: np.ndarray
    glare: float  # 範囲の中で反射が占める割合
    excluded: float  # 範囲の中で、器具などとして除いた割合
    light: tuple[float, float] | None
    grain: bool = False  # 線維の向きを横にそろえてある（筋）


def to_light(display: np.ndarray) -> np.ndarray:
    """写真の表示値（0〜1）を光量に戻す。"""
    return (display / (CEILING - display)).astype(np.float32)


def to_display(light: np.ndarray) -> np.ndarray:
    return np.clip(CEILING * light / (1 + light), 0, 1).astype(np.float32)


def to_srgb(v: np.ndarray) -> np.ndarray:
    """反射率を、画像ファイルに保存する値へ変換する。"""
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 0, None) ** (1 / 2.4) - 0.055).astype(np.float32)


def blur(a: np.ndarray, sigma: float) -> np.ndarray:
    return cv2.GaussianBlur(a.astype(np.float32), (0, 0), sigma, borderType=cv2.BORDER_REFLECT)


def local_mean(a: np.ndarray, weight: np.ndarray, sigma: float) -> np.ndarray:
    """重みのある画素だけの平均。範囲の外や反射の値が混ざらない。"""
    d = blur(weight, sigma) + 1e-4
    return blur(a * weight, sigma) / d


def local_plane(a: np.ndarray, weight: np.ndarray, sigma: float) -> np.ndarray:
    """重みのある画素に、場所ごとに平面を当てはめた値。範囲の縁でも、照明の傾きに引きずられない。"""
    h, w = weight.shape
    f = max(int(sigma // 8), 1)
    small = (max(w // f, 4), max(h // f, 4))
    m = cv2.resize(weight.astype(np.float32), small, interpolation=cv2.INTER_AREA).astype(np.float64)
    v = cv2.resize((a * weight).astype(np.float32), small, interpolation=cv2.INTER_AREA).astype(np.float64)
    s = sigma / f
    y, x = np.mgrid[: small[1], : small[0]] / s
    g = lambda q: cv2.GaussianBlur(q, (0, 0), s, borderType=cv2.BORDER_CONSTANT)  # noqa: E731
    w0, wx, wy = g(m) + 1e-6, g(m * x), g(m * y)
    cx, cy = wx / w0, wy / w0
    xx, yy, xy = g(m * x * x) / w0 - cx**2 + 0.05, g(m * y * y) / w0 - cy**2 + 0.05, g(m * x * y) / w0 - cx * cy
    mean = g(v) / w0
    px, py = g(v * x) / w0 - cx * mean, g(v * y) / w0 - cy * mean
    det = xx * yy - xy**2
    fit = mean + (yy * px - xy * py) / det * (x - cx) + (xx * py - xy * px) / det * (y - cy)
    return cv2.resize(fit.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)


def valley(a: np.ndarray) -> np.ndarray:
    """谷の鋭さ：2 次微分の最大の固有値。暗い線の上で正になる。"""
    xx, yy = (cv2.Sobel(a, cv2.CV_32F, *d, ksize=3) / 4 for d in ((2, 0), (0, 2)))
    return (xx + yy) / 2 + np.hypot((xx - yy) / 2, cv2.Sobel(a, cv2.CV_32F, 1, 1, ksize=3) / 4)


def highlights(bgr: np.ndarray) -> np.ndarray:
    """鏡面反射：周囲より明るく、かつ色が薄い画素。白飛びとその縁も含める。"""
    f = bgr.astype(np.float32) / 255
    high, low = f.max(2), f.min(2)
    saturation = 1 - low / (high + 1e-3)
    around, dull = (cv2.medianBlur((v * 255).astype(np.uint8), 61).astype(np.float32) / 255 for v in (high, saturation))
    m = ((high > around * 1.12) & (saturation < dull * 0.80)) | (high > 0.985) | (low > 0.80)
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))) > 0


def foreign(bgr: np.ndarray, spots: np.ndarray) -> np.ndarray:
    """器具・ガーゼ・画面表示：赤みのない灰色の、まとまった面。組織は、白っぽい所でも赤の光量が緑より多い。

    細い反射は色が薄く写るため、反射の画素は判定から外し、直径 13 画素以上の広がりだけを残す。
    """
    light = to_light(bgr[..., ::-1].astype(np.float32) / 255) + 0.004
    light = np.dstack([local_mean(light[..., k], (~spots).astype(np.float32) + 1e-3, 2.5) for k in range(3)])
    grey = (light[..., 0] < 1.22 * light[..., 1]) & (light[..., 0] < 1.55 * light[..., 2])
    disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
    body = cv2.morphologyEx((grey & ~spots).astype(np.uint8), cv2.MORPH_OPEN, disc)
    body[: PANEL[0]], body[PANEL[1] :] = 1, 1
    return cv2.dilate(body, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21))) > 0


def sharpness(bgr: np.ndarray, inside: np.ndarray) -> float:
    """細部の強さ（明るさの対数の、幅 1〜4 画素の成分の標準偏差）。煙やぼけがあると小さくなる。"""
    bright = np.log(to_light(bgr[..., ::-1].astype(np.float32) / 255) @ LUMA + 0.02)
    return float((blur(bright, 1) - blur(bright, 4))[inside].std())


def light_colour(bgr: np.ndarray) -> tuple[float, float] | None:
    """光源の色（赤／緑、青／緑）。反射の縁では、組織の色に光源の色が足される。周囲との差がその色になる。"""
    f = bgr[..., ::-1].astype(np.float32) / 255
    rgb, high = to_light(f), f.max(2)
    core = cv2.morphologyEx((f.min(2) > 0.86).astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    core[: PANEL[0]] = 0
    core[PANEL[1] :] = 0
    near, far = (cv2.dilate(core, np.ones((k, k), np.uint8)) > 0 for k in (13, 31))
    outside = (far & ~near & (high < 0.95)).astype(np.float32)
    share = blur(outside, 9)
    tissue = blur(rgb * outside[..., None], 9) / (share[..., None] + 1e-3)
    added = (rgb - tissue)[near & (core == 0) & (high < 0.93) & (share > 0.05)]
    added = added[added.min(1) > 0.1]
    if len(added) < 200:
        return None
    c = np.median(added / added.sum(1, keepdims=True), 0)
    return round(float(c[0] / c[1]), 2), round(float(c[2] / c[1]), 2)


def straighten(bgr: np.ndarray, line: list[list[int]], half: int, scale: float) -> np.ndarray:
    """血管の中心線に沿って、まっすぐな帯に引き伸ばす。"""
    p = np.array(line, np.float32)
    for _ in range(3):  # 折れ線の角を丸める（Chaikin 法）
        q = np.empty((2 * len(p) - 2, 2), np.float32)
        q[0::2], q[1::2] = 0.75 * p[:-1] + 0.25 * p[1:], 0.25 * p[:-1] + 0.75 * p[1:]
        p = np.vstack([p[:1], q, p[-1:]])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    t = np.linspace(0, s[-1], max(int(s[-1] * scale), 8))
    x, y = np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])
    dx, dy = np.gradient(x), np.gradient(y)
    n = np.hypot(dx, dy)
    r = np.linspace(-half, half, max(int(2 * half * scale), 8))[:, None]
    return cv2.remap(bgr, (x - r * dy / n).astype(np.float32), (y + r * dx / n).astype(np.float32), cv2.INTER_CUBIC)


def resize(a: np.ndarray, scale: float) -> np.ndarray:
    size = (max(round(a.shape[1] * scale), 1), max(round(a.shape[0] * scale), 1))
    return cv2.resize(a, size, interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC)


def extract(bgr: np.ndarray, source: dict[str, Any], tissue: dict[str, Any], tile: int) -> Surface:
    """採取範囲を切り出し、タイルと同じ縮尺にそろえてから、照明と起伏の陰を分ける。"""
    scale = tile / tissue["tileCm"] / source["pxPerCm"]
    light, spots = light_colour(bgr), highlights(bgr)
    alien = foreign(bgr, spots)
    if "line" in source:
        half = source["halfWidth"]
        photo, glare, away = (straighten(a, source["line"], half, scale) for a in (bgr, *(m.astype(np.uint8) * 255 for m in (spots, alien))))
        inside, glare, holes = away < 128, glare > 127, np.zeros(photo.shape[:2], bool)
        excluded, sharp = float((~inside).mean()), sharpness(photo, inside & ~glare)
        filled = cv2.inpaint(photo, glare.astype(np.uint8), 7, cv2.INPAINT_TELEA)
    else:
        area = np.array(source["area"], np.int32)
        (x0, y0), (x1, y1) = area.min(0), area.max(0) + 1
        mask = np.zeros((y1 - y0, x1 - x0), np.uint8)
        cv2.fillPoly(mask, [area - [x0, y0]], 1)
        for x, y, r in source.get("skip", []):  # レンズの汚れなど、範囲の中で使わない所
            cv2.circle(mask, (x - x0, y - y0), r, 0, -1)
        excluded = float(alien[y0:y1, x0:x1][mask > 0].mean())
        mask[alien[y0:y1, x0:x1]] = 0
        spots = spots[y0:y1, x0:x1] & (mask > 0)
        sharp = sharpness(bgr[y0:y1, x0:x1], (mask > 0) & ~spots)
        # 小さな反射は周囲から埋め戻す。大きな反射は下の組織が写っていないため、穴として残して別の写真で覆う
        disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))
        wide = cv2.morphologyEx(spots.astype(np.uint8), cv2.MORPH_OPEN, disc)
        crop = cv2.fastNlMeansDenoisingColored(np.ascontiguousarray(bgr[y0:y1, x0:x1]), None, 3, 5, 5, 13)
        repaired = cv2.inpaint(crop, spots.astype(np.uint8), 5, cv2.INPAINT_TELEA)
        filled = np.clip(resize(repaired, scale), 0, 255).astype(np.uint8)
        inside, glare, holes = (resize(m.astype(np.float32), scale) > 0.5 for m in (mask, spots, wide))
    if sharp < SHARP:
        raise ValueError(f"{source['frame']}：細部が弱い（{sharp:.4f}）。煙やぼけのない範囲を選び直す")
    field, chroma, steep = separate(filled, inside & ~glare, tissue)
    rim = cv2.erode(inside.astype(np.uint8), np.ones((15, 15), np.uint8), borderValue=int("line" in source)) > 0
    share = float((glare & inside).sum() / max(inside.sum(), 1))
    valid = rim & ~holes & (filled.max(2) >= 26)
    if "line" not in source:  # 光が斜めに当たる縁は、陰が濃く、模様も遠近で縮むため使わない
        valid &= steep < tissue.get("steep", 0.65)
        valid = cv2.morphologyEx(valid.astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)) > 0
    if tissue.get("grain"):
        field, valid = level(field, valid)
    return Surface(source["frame"], field, valid, chroma, share, excluded, light, bool(tissue.get("grain")))


def level(field: np.ndarray, valid: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """線維の向きが横になるように回す。向きは、明るさの勾配の主軸（構造テンソル）から求める。"""
    bright = field[..., :3].mean(2)
    fine = blur(bright, 1.5) - blur(bright, 7)
    on = cv2.erode(valid.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    gx, gy = (np.clip(cv2.Sobel(fine, cv2.CV_32F, *d), -0.5, 0.5)[on] for d in ((1, 0), (0, 1)))
    across = 0.5 * np.arctan2(2 * (gx * gy).mean(), (gx**2 - gy**2).mean())  # 勾配の向き＝線維に直交する向き
    h, w = valid.shape
    turn = cv2.getRotationMatrix2D((w / 2, h / 2), float(np.degrees(across)) - 90, 1)
    c, d = np.abs(turn[0, :2])
    size = (int(h * d + w * c) + 1, int(h * c + w * d) + 1)
    turn[:, 2] += [size[0] / 2 - w / 2, size[1] / 2 - h / 2]
    spread = np.dstack([cv2.warpAffine(field[..., k], turn, size, flags=cv2.INTER_CUBIC) for k in range(field.shape[2])])
    return spread, cv2.warpAffine(valid.astype(np.uint8), turn, size, flags=cv2.INTER_NEAREST) > 0


def separate(bgr: np.ndarray, use: np.ndarray, tissue: dict[str, Any]) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """写っている明るさを、照明むら・起伏の陰・固有色の細部に分ける。戻り値：細部 5 面、平均の色、照明の傾き。"""
    weight = use.astype(np.float32)
    rgb = to_light(bgr[..., ::-1].astype(np.float32) / 255) + 0.004
    bright = np.log(rgb @ LUMA)
    broad = local_plane(bright, weight, tissue["sigma"])
    detail = bright - broad
    detail = np.where(detail > 0, 0.45 * np.tanh(detail / 0.45), detail)  # 除ききれなかった小さな反射の点を抑える
    steep = np.hypot(*np.gradient(blur(broad, 6))) * tissue["sigma"]
    colour = np.log(rgb) - bright[..., None]
    chroma = np.median(colour[use], 0)
    # 色の細部は、映像の圧縮で落ちている細かさのぶんだけぼかす（暗い写真の色ノイズを拾わない）
    colour = np.dstack([local_mean(colour[..., k], weight + 1e-3, 1.8) - local_plane(colour[..., k], weight, tissue["sigma"]) for k in range(3)])
    # 血管：まわりより赤い、暗い線。線らしさは、明るさの 2 次微分（谷の鋭さ）で測る
    red = colour[..., 0] - colour[..., 1]
    line = np.max([valley(local_mean(detail, weight + 1e-3, s)) * s**2 for s in (1.5, 2.5, 4.5)], 0)
    redder = local_mean(red, weight + 1e-3, 2) - local_mean(red, weight, 16)
    vessel = np.clip((line - 0.012) / 0.05, 0, 1) * np.clip((redder - tissue.get("redness", -0.02)) / 0.05, 0, 1)
    # 起伏：血管の暗さは色によるもので、くぼみではない。脂肪は小葉の境の溝に血管が走るため、そのまま使う
    solid = weight * (1 if tissue.get("grooves") else 1 - 0.9 * vessel) + 1e-3
    middle = local_mean(detail, solid, 5.0)
    height = middle + 0.35 * local_mean(detail, solid, 1.6)
    fine = detail - tissue["shading"] * middle
    fine = np.where(fine < 0, -0.8 * np.tanh(-fine / 0.8), fine)  # 血液や焦げの黒い点が、反復して目立つのを抑える
    # 写真ごとに違う広い色むらだけを弱め、血管の赤みは残す
    wide = np.dstack([local_mean(colour[..., k], weight + 1e-3, 14) for k in range(3)])
    albedo = colour - (1 - tissue.get("tint", 1)) * wide + fine[..., None]
    return np.dstack([albedo, height, vessel]).astype(np.float32), chroma, steep
