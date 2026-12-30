"""採取した範囲を、上下左右がつながった面（トーラス）の上に貼り合わせて、継ぎ目のない 1 枚にする。"""

from __future__ import annotations

from dataclasses import dataclass, field

import cv2
import numpy as np
from photo import Surface, blur
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import breadth_first_order, maximum_flow

COARSE = 128  # 貼る位置を探すときの粗い格子
MARGIN = 14  # 貼り片の縁。後から来た片と必ず重ね、切れ目が窓の輪郭どおりの直線になるのを防ぐ
WEIGHT = np.array([1, 1, 1, 0.6, 1.4], np.float32)  # 食い違いを測るときの各面の重み（赤・緑・青・起伏・血管）


@dataclass
class Canvas:
    size: int
    value: np.ndarray = field(init=False)
    dx: np.ndarray = field(init=False)
    dy: np.ndarray = field(init=False)
    known: np.ndarray = field(init=False)  # 勾配が決まっている所（横・縦）
    filled: np.ndarray = field(init=False)
    solid: np.ndarray = field(init=False)  # 縁を除いて覆われた所
    origin: np.ndarray = field(init=False)  # 各画素が何番目の片から来たか

    def __post_init__(self) -> None:
        self.value = np.zeros((self.size, self.size, 5), np.float32)
        self.dx, self.dy = np.zeros_like(self.value), np.zeros_like(self.value)
        self.known = np.zeros((2, self.size, self.size), bool)
        self.filled, self.solid = np.zeros((2, self.size, self.size), bool)
        self.origin = np.zeros((self.size, self.size), np.int16)


@dataclass
class Piece:
    """貼り片。box は採取元での位置（写真の番号, 上, 左, 下, 右）で、同じ箇所を二度使わないために持つ。"""

    frame: str
    box: tuple[int, int, int, int, int]
    value: np.ndarray
    valid: np.ndarray
    core: np.ndarray
    small: np.ndarray
    small_valid: np.ndarray
    small_core: np.ndarray
    used: float = 0


def wrap_blur(a: np.ndarray, sigma: float) -> np.ndarray:
    """つながった面の上でのぼかし。"""
    n = a.shape[0]
    p = int(min(n // 2, 4 * sigma + 2))
    b = cv2.copyMakeBorder(a.astype(np.float32), p, p, p, p, cv2.BORDER_WRAP)
    return cv2.GaussianBlur(b, (0, 0), sigma)[p:-p, p:-p]


def match_contrast(surfaces: list[Surface]) -> None:
    """写真ごとの細部の強さを、全体の中央値に近づける。"""
    spread = [(s.field[s.valid][:, :3].std(), s.field[s.valid][:, 3].std()) for s in surfaces]
    target = np.median(np.array(spread), 0)
    for s, (colour, height) in zip(surfaces, spread, strict=True):
        s.field[..., :3] -= s.field[s.valid][:, :3].mean(0)
        # 強めるのは 15 % まで。ぼけた写真の細部を持ち上げると、圧縮によるむらが凹凸に見える
        s.field[..., :3] *= np.clip(target[0] / colour, 0.6, 1.15)
        s.field[..., 3] = (s.field[..., 3] - s.field[s.valid][:, 3].mean()) * np.clip(target[1] / height, 0.6, 1.15)


def core_of(valid: np.ndarray) -> np.ndarray:
    return distance_inside(valid) > MARGIN


def distance_inside(m: np.ndarray) -> np.ndarray:
    """領域の外までの距離。画像の端も外とみなす。"""
    return cv2.distanceTransform(cv2.copyMakeBorder(m.astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 3)[1:-1, 1:-1]


def coarse(a: np.ndarray) -> np.ndarray:
    return cv2.resize(a.astype(np.float32), (COARSE, COARSE), interpolation=cv2.INTER_AREA)


def cut_windows(surfaces: list[Surface], size: int, patch: int, rng: np.random.Generator) -> list[Piece]:
    """範囲を、少しずつずらした丸い窓に切り分ける。大きなひだや長い血管が 1 片に丸ごと入ると、反復が目につく。

    光源はカメラと同軸で、陰は向きによらない。そのため、窓ごとに回転と裏返しをしても陰は矛盾しない。
    """
    y, x = np.mgrid[:patch, :patch] / (patch / 2) - 1
    wave = blur(rng.standard_normal((patch, patch)), patch / 14)
    disc = (np.abs(x) ** 3 + np.abs(y) ** 3 + wave / wave.std() * 0.08) < 0.92
    out: list[Piece] = []
    for i, s in enumerate(surfaces):
        h, w = s.valid.shape
        enough = min(0.30 * patch * patch, 0.60 * s.valid.sum())
        stop = [range(-patch // 4, max(n - patch * 3 // 4, 0) + 1, patch // 4) for n in (h, w)]
        for top in stop[0]:
            for left in stop[1]:
                y0, x0, y1, x1 = max(top, 0), max(left, 0), min(top + patch, h), min(left + patch, w)
                valid = s.valid[y0:y1, x0:x1] & disc[y0 - top : y1 - top, x0 - left : x1 - left]
                if valid.sum() < enough:
                    continue
                k = int(rng.integers(4)) * 2 if s.grain else int(rng.integers(8))  # 線維のある組織は、向きの変わらない 4 通りだけ
                value, valid = (np.rot90(a[:, ::-1] if k > 3 else a, k % 4) for a in (s.field[y0:y1, x0:x1], valid))
                value, valid = np.ascontiguousarray(value), np.ascontiguousarray(valid)
                core = core_of(valid)
                pad, on = np.zeros((size, size, 5), np.float32), np.zeros((2, size, size), np.float32)
                pad[: valid.shape[0], : valid.shape[1]] = value * valid[..., None]
                on[:, : valid.shape[0], : valid.shape[1]] = valid, core
                c, k = coarse(on[0]), coarse(on[1])
                small = coarse_field(pad, c)
                out.append(Piece(s.frame, (i, y0, x0, y1, x1), value, valid, core, small, (c > 0.5).astype(np.float32), k))
    return out


def coarse_field(value: np.ndarray, share: np.ndarray) -> np.ndarray:
    small = np.dstack([coarse(value[..., z]) for z in range(5)]) / np.maximum(share, 1e-3)[..., None]
    return small * (share > 0.5)[..., None] * np.sqrt(WEIGHT)


def common(a: Piece, b: Piece) -> float:
    """採取元で重なっている割合。"""
    if a.box[0] != b.box[0]:
        return 0.0
    h = min(a.box[3], b.box[3]) - max(a.box[1], b.box[1])
    w = min(a.box[4], b.box[4]) - max(a.box[2], b.box[2])
    return max(h, 0) * max(w, 0) / ((a.box[3] - a.box[1]) * (a.box[4] - a.box[2]))


def best_place(canvas: Canvas, parts: list[Piece], rng: np.random.Generator) -> tuple[Piece, int, int] | None:
    """重なる部分の食い違いが小さく、新しく覆える面積が大きい位置を、全位置の相関から選ぶ。"""
    fft, shape = np.fft.rfft2, (COARSE, COARSE)
    on = coarse(canvas.filled)
    have = (on > 0.5).astype(np.float32)
    now = coarse_field(canvas.value * canvas.filled[..., None], on)
    f_have, f_now, f_square = fft(have), [fft(now[..., z]) for z in range(5)], fft((now**2).sum(2))
    f_solid = fft(coarse(canvas.solid))
    first, best = not canvas.filled.any(), None
    for p in parts:
        area, inner = p.small_valid.sum(), p.small_core.sum()
        valid = np.conj(fft(p.small_valid))
        overlap = np.maximum(np.fft.irfft2(f_have * valid, s=shape), 0)
        cross = sum(f_now[z] * np.conj(fft(p.small[..., z])) for z in range(5))
        error = np.fft.irfft2(f_square * valid + f_have * np.conj(fft((p.small**2).sum(2))) - 2 * cross, s=shape)
        error = np.sqrt(np.maximum(error, 0) / np.maximum(overlap, 1))
        gain = np.maximum(inner - np.fft.irfft2(f_solid * np.conj(fft(p.small_core)), s=shape), 0)
        # 大きい片をやや優先する。ただし、面積に比例させると、広く写った写真ばかりが使われる
        score = (gain / inner - (0.0 if first else 0.6) * error - 0.5 * p.used) * np.sqrt(inner) + rng.random(shape) * 0.05
        if not first:
            score = np.where((overlap < 0.15 * area) | (gain < 1.5), -np.inf, score)
        j = int(score.argmax())
        if np.isfinite(score.flat[j]) and (best is None or score.flat[j] > best[0]):
            best = (float(score.flat[j]), p, j // COARSE, j % COARSE)
    return best and best[1:]


def cheapest_cut(cost: np.ndarray, keep: np.ndarray, take: np.ndarray) -> np.ndarray:
    """食い違いの小さい所を通る切れ目（最小カット）。keep は元の側、take は新しい側に必ず残す画素。"""
    h, w = cost.shape
    s = 2 if h * w < 100_000 else 3
    small = (w // s, h // s)
    c = cv2.resize(cost, small, interpolation=cv2.INTER_AREA)
    k, t = (cv2.resize(m.astype(np.uint8), small, interpolation=cv2.INTER_NEAREST) > 0 for m in (keep, take))
    ids = np.arange(c.size).reshape(c.shape)
    source, sink, large = c.size, c.size + 1, 2**29
    unit = 1000 / (np.median(c) + 1e-6)
    across = np.minimum((c[:, :-1] + c[:, 1:]) * unit + 1, large).astype(np.int32).ravel()
    down = np.minimum((c[:-1] + c[1:]) * unit + 1, large).astype(np.int32).ravel()
    a, b, d, e = ids[:, :-1].ravel(), ids[:, 1:].ravel(), ids[:-1].ravel(), ids[1:].ravel()
    row = np.r_[a, b, d, e, np.full(k.sum(), source), ids[t]]
    col = np.r_[b, a, e, d, ids[k], np.full(t.sum(), sink)]
    cap = np.r_[across, across, down, down, np.full(k.sum() + t.sum(), large)].astype(np.int32)
    graph = coo_matrix((cap, (row, col)), shape=(sink + 1, sink + 1)).tocsr()
    rest = graph - maximum_flow(graph, source, sink).flow
    rest.data[rest.data < 0] = 0
    rest.eliminate_zeros()
    old = np.zeros(sink + 1, bool)
    old[breadth_first_order(rest, source, return_predecessors=False)] = True
    return cv2.resize((~old[:source]).reshape(c.shape).astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR) > 0.5


def paste(canvas: Canvas, p: Piece, y: int, x: int) -> bool:
    """1 片を貼る。値そのものに加えて勾配も記録し、段差は最後にまとめて消す。"""
    h, w = p.valid.shape
    at = np.ix_((y + np.arange(h)) % canvas.size, (x + np.arange(w)) % canvas.size)
    now, have, new, on = canvas.value[at], canvas.filled[at], p.value, p.valid
    both = have & on
    chosen = on.copy()
    if both.any():
        gap = blur(np.sqrt((((new - now) ** 2) * WEIGHT).sum(2)), 1.0)
        # 模様の境（小葉の溝や血管の縁）では食い違いが目立たないため、勾配の大きい所を通りやすくする
        edge = sum(np.abs(np.diff(f, axis=a, append=np.take(f, [-1], a))).sum(2) for f in (now[..., :3], new[..., :3]) for a in (0, 1))
        inner = distance_inside(both)
        edge = np.where(inner > 4, edge, 0)
        cost = (gap + 0.2 * gap[both].mean()) / (blur(edge, 1.5) + edge[both].mean() + 1e-4) * (1 + 3 * np.exp(-inner / 8))
        keep = have & (distance_inside(on) < 5)
        take = (cv2.dilate((on & ~have).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & ~keep
        if take.sum() < 50:
            return False
        cost = np.where(both | take | keep, cost, cost[both].max() * 50).astype(np.float32)
        chosen = (cheapest_cut(cost, keep, take) & on) | (on & ~have)
    share = chosen.astype(np.float32)
    for axis, grad, known in ((1, canvas.dx, canvas.known[0]), (0, canvas.dy, canvas.known[1])):
        step = np.roll(new, -1, axis) - new
        pair = on & np.roll(on, -1, axis)
        pair[(slice(None), -1) if axis else -1] = False
        s = np.where(~known[at] & pair, 1.0, (share + np.roll(share, -1, axis)) / 2 * pair)[..., None]
        grad[at] = grad[at] * (1 - s) + step * s
        known[at] |= pair
    canvas.value[at] = now * (1 - share[..., None]) + new * share[..., None]
    canvas.filled[at] = have | on
    canvas.solid[at] |= p.core
    canvas.origin[at] = np.where(chosen, canvas.origin.max() + 1, canvas.origin[at])
    return True


def smooth_seams(canvas: Canvas, reach: float = 70.0) -> np.ndarray:
    """切れ目をまたぐ段差を消す。つながった面の上で勾配を積分し直す（FFT）。reach より広いむらは元の値に従う。"""
    n = canvas.size
    kx, ky = np.fft.rfftfreq(n) * 2 * np.pi, np.fft.fftfreq(n) * 2 * np.pi
    gx, gy, keep = np.exp(1j * kx)[None] - 1, np.exp(1j * ky)[:, None] - 1, (1 / reach) ** 2
    under = np.abs(gx) ** 2 + np.abs(gy) ** 2 + keep
    out = np.empty_like(canvas.value)
    for c in range(5):
        f = [np.fft.rfft2(a[..., c]) for a in (canvas.dx, canvas.dy, canvas.value)]
        out[..., c] = np.fft.irfft2((np.conj(gx) * f[0] + np.conj(gy) * f[1] + keep * f[2]) / under, s=(n, n))
    return out


def fade_cut_vessels(canvas: Canvas, field: np.ndarray) -> np.ndarray:
    """貼り片の切れ目で断たれた血管を、切れ目へ向けて薄くする。深い層へ潜っていくように見え、断端が目立たない。"""
    v, jump = canvas.value[..., 4], np.zeros((canvas.size, canvas.size), np.float32)
    for axis in (0, 1):
        cut = canvas.origin != np.roll(canvas.origin, -1, axis)
        jump = np.maximum(jump, np.abs(v - np.roll(v, -1, axis)) * cut)
    share = np.clip(wrap_blur(np.clip(jump - 0.15, 0, 1), 9) * 40, 0, 1)
    clear = (1 - np.clip(field[..., 4], 0, 1)) ** 2 + 0.02
    under = wrap_blur(field[..., :4] * clear[..., None], 9) / wrap_blur(clear, 9)[..., None]  # 血管のない所だけの平均
    share = (share * np.clip(field[..., 4] * 1.5, 0, 1))[..., None]
    return np.dstack([field[..., :4] * (1 - share) + under * share, field[..., 4] * (1 - share[..., 0])])


def assemble(surfaces: list[Surface], size: int, patch: int, seed: int, limit: int = 80) -> tuple[np.ndarray, list[str], float]:
    """全面が覆われるまで貼り合わせる。戻り値：細部 5 面、貼った順の画像名、覆った割合。"""
    rng, canvas = np.random.default_rng(seed), Canvas(size)
    match_contrast(surfaces)
    parts, order = cut_windows(surfaces, size, patch, rng), []
    for _ in range(limit):
        if canvas.solid.mean() > 0.9995:
            break
        found = best_place(canvas, parts, rng)
        if found is None:
            break
        p, y, x = found
        for q in parts:  # 採取元で重なる窓も「使った」とみなす。同じ症例ばかりにならないよう、わずかに差をつける
            q.used += (common(q, p) > 0.25) + 0.12 * (q.frame[:3] == p.frame[:3])
        if paste(canvas, p, y * size // COARSE, x * size // COARSE):
            order.append(p.frame)
    return fade_cut_vessels(canvas, smooth_seams(canvas)), order, float(canvas.filled.mean())


def stack(surfaces: list[Surface], size: int, seed: int) -> tuple[np.ndarray, list[str], float]:
    """血管用。まっすぐにした帯を、血管の走行（横方向）をそろえて段に積む。"""
    rng, canvas, order = np.random.default_rng(seed), Canvas(size), []
    match_contrast(surfaces)
    y, turn = 0, 0
    while y < size:
        s = surfaces[turn % len(surfaces)]
        k = int(rng.integers(4))
        value, valid = (a[:: 1 - 2 * (k & 1), :: 1 - (k & 2)] for a in (s.field, s.valid))
        h, w = valid.shape
        x, end = int(rng.integers(size)), 0
        while end < size:
            n = min(w, size + 60 - end)
            v, on = (np.ascontiguousarray(a[:, :n]) for a in (value, valid))
            piece = Piece(s.frame, (0, 0, 0, h, n), v, on, core_of(on), v, on, on)
            paste(canvas, piece, y, (x + end) % size)
            end += n - 60
        order.append(s.frame)
        y, turn = y + h - 14, turn + 1
    return smooth_seams(canvas), order, float(canvas.filled.mean())
