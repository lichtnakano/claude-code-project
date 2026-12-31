"""V20（before/）、V22（out/）、実写の同じ組織を、同じ縮尺で切り出して比べる。

組織ごとに 1 辺 2.5 cm（採取範囲の狭い組織は 0.8〜1.6 cm）の区画を選び、60 画素/cm にそろえて次の 3 つを測る。
  色調　　カメラの階調を戻した光の比（赤・緑・青）の中央値を、同じ明るさの画面の色に直したときの、色差 ΔE*ab
  湿潤感　反射で白くなった画素（最小の成分が 0.86 を超える）の割合と、1 cm² あたりの反射点の数
  細部　　明るさの対数を 0.25〜0.75 mm、0.75〜2.2 mm、2.2〜6.6 mm の 3 帯に分けた標準偏差
実写の区画は、テクスチャの採取範囲（pipeline/textures/sources.json）から選ぶ。

使い方：python measure.py --photos <DSAD の画像のフォルダ>
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / "out"
SCALE = 60
FOV = 70  # 画面の短い辺が見込む角度（src/scene/scope.ts と同じ）
LUMA = np.array([0.0722, 0.7152, 0.2126], np.float32)
BANDS = [(1.5, 4.5), (4.5, 13.0), (13.0, 40.0)]
SIDE = {"muscle": 1.6, "areolar": 1.4, "vessel": 0.8}


def windows(mask, density, side, most, need=0.9):
    """mask が need 以上を占める区画を、重ならないように most 個まで選ぶ。density：画素ごとの、1 cm あたりの画素数"""
    total, found, taken = cv2.integral(mask.astype(np.float32)), [], np.zeros(mask.shape, bool)
    h, w = mask.shape
    spots = []
    for y in range(20, h - 20, 12):
        for x in range(20, w - 20, 12):
            if not mask[y, x]:
                continue
            r = int(side * density[y, x] / 2)
            a, b, c, d = y - r, y + r, x - r, x + r
            if r < 16 or a < 0 or c < 0 or b >= h or d >= w:
                continue
            cover = (total[b, d] - total[a, d] - total[b, c] + total[a, c]) / (4 * r * r)
            if cover >= need:
                spots.append((cover, a, b, c, d))
    for cover, a, b, c, d in sorted(spots, reverse=True):
        if not taken[a:b, c:d].any():
            taken[a:b, c:d] = True
            found.append((a, b, c, d))
            if len(found) == most:
                break
    return found


def crop(image, box, side):
    a, b, c, d = box
    n = round(side * SCALE)
    return cv2.resize(image[a:b, c:d], (n, n), interpolation=cv2.INTER_AREA if b - a > n else cv2.INTER_CUBIC)


def standard(ratio):
    """光の比を、画面の明るさ 0.42 の色（青・緑・赤）に直す"""
    lo, hi = 1e-3, 1e3
    for _ in range(40):
        mid = np.sqrt(lo * hi)
        shown = 1.14 * mid * ratio / (1 + mid * ratio)
        lo, hi = (mid, hi) if shown @ LUMA < 0.42 else (lo, mid)
    return np.clip(shown, 0, 1).astype(np.float32)


def measure(tiles):
    """区画の集まりの、代表の色、反射、細部"""
    ratios, hot, spots, detail = [], [], [], []
    for image, mask in tiles:
        f = image.astype(np.float32) / 255
        y = f @ LUMA
        shine = f.min(2) > 0.86
        light = f / (1.14 - f)
        flat = mask & (y > 0.05) & (y <= np.percentile(y[mask], 75))      # 反射の混じる明るい側は使わない
        if flat.sum() > 300:
            ratios.append(np.median(light[flat] / (light[flat] @ LUMA)[:, None], 0))
        hot.append(100 * shine[mask].mean())
        spots.append((cv2.connectedComponents((shine & mask).astype(np.uint8))[0] - 1) / (mask.sum() / SCALE**2))
        good = (mask & ~(cv2.dilate(shine.astype(np.uint8), np.ones((3, 3))) > 0)).astype(np.float32)
        level = np.log(np.maximum(y / (1.14 - y), 0.01))
        blur = lambda s: cv2.GaussianBlur(level * good, (0, 0), s) / np.maximum(cv2.GaussianBlur(good, (0, 0), s), 1e-3)
        detail.append([float(np.std((blur(p) - blur(q))[good > 0])) for p, q in BANDS])
    color = standard(np.median(ratios, 0))
    return {"color": [round(255 * float(v)) for v in color[::-1]], "lab": cv2.cvtColor(color[None, None], cv2.COLOR_BGR2LAB)[0, 0].tolist(), "shine": float(np.mean(hot)), "spots": float(np.mean(spots)), "detail": np.median(detail, 0).tolist(), "tiles": len(tiles)}


def differ(a, real):
    """実写との差：色差と、細部のコントラストの比（3 帯の、2 を底とする対数の絶対値の平均）"""
    return {"color": float(np.linalg.norm(np.subtract(a["lab"], real["lab"]))), "detail": float(np.mean(np.abs(np.log2(np.array(a["detail"]) / np.array(real["detail"])))))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--photos", required=True, type=Path)
    photos = ap.parse_args().photos
    plans = json.loads((HERE / "views.json").read_text())
    views = plans["scenes"] + plans["closeups"]
    names = json.loads((OUT / "tissues.json").read_text())
    plan = json.loads((ROOT / "pipeline/textures/sources.json").read_text())["tissues"]
    shots = []
    for v in views:
        ids = cv2.imread(str(OUT / f"{v['id']}_id.png"))
        far = ids[..., 1].astype(np.float32) + ids[..., 0].astype(np.float32) / 255
        lens = ids.shape[0] / 2 / np.tan(np.radians(FOV / 2))
        shots.append((v.get("tissue"), cv2.imread(str(HERE / "before" / f"{v['id']}.jpg")), cv2.imread(str(OUT / f"{v['id']}.png")), ids[..., 2], lens / np.maximum(far, 1)))
    report = {}
    for t, name in enumerate(names, 1):
        side = SIDE.get(name, 2.5)
        before, after, real, where = [], [], [], []
        for aim, old, new, ids, density in shots:
            if aim not in (None, name):      # 接写は、目標の組織だけに使う
                continue
            mask = cv2.erode((ids == t).astype(np.uint8), np.ones((7, 7))) > 0
            for box in windows(mask, density, side, 4, 0.55 if name == "vessel" else 0.9) or windows(mask, density, side, 2, 0.7):
                area = crop(mask.astype(np.float32), box, side) > 0.9
                before.append((crop(old, box, side), area))
                after.append((crop(new, box, side), area))
                where.append((aim, old, new, box))
        for s in plan[name]["sources"]:
            photo = cv2.imread(str(photos / f"dsad__{s['frame']}.jpg"))
            mask = np.zeros(photo.shape[:2], np.uint8)
            if "area" in s:
                cv2.fillPoly(mask, [np.array(s["area"], np.int32)], 1)
            else:  # 血管は、中心線と幅で指定してある
                cv2.polylines(mask, [np.array(s["line"], np.int32)], False, 1, round(1.6 * s["halfWidth"]))
            for box in windows(mask > 0, np.full(mask.shape, s["pxPerCm"], np.float32), side, 3, 0.55 if name == "vessel" else 0.75):
                real.append((crop(photo, box, side), crop(mask.astype(np.float32), box, side) > 0.9, s["frame"], box))
        if not after or not real:
            print(f"{name}: 区画がない（描画 {len(after)}、実写 {len(real)}）")
            continue
        m = {"before": measure(before), "after": measure(after), "real": measure([r[:2] for r in real])}
        m["error"] = {k: differ(m[k], m["real"]) for k in ("before", "after")}
        # 図に載せる区画：それぞれの集まりの中で、細部の強さが中央の値に近く、明るさがほどよいもの
        def typical(tiles, own):
            mid = np.array(own["detail"])
            return min(range(len(tiles)), key=lambda i: float(np.abs(np.log(np.array(measure([tiles[i][:2]])["detail"]) / mid)).sum()) + abs(tiles[i][0].mean() / 255 - 0.45) * 5 + (1 - tiles[i][1].mean()) * 3)

        near = [i for i, w in enumerate(where) if w[0]] or range(len(where))
        k, j = near[typical([after[i] for i in near], m["after"])], typical(real, m["real"])
        _, old, new, box = where[k]
        for tag, image, b in (("before", old, box), ("after", new, box), ("real", cv2.imread(str(photos / f"dsad__{real[j][2]}.jpg")), real[j][3])):
            cv2.imwrite(str(OUT / f"tile_{name}_{tag}.jpg"), cv2.resize(image[b[0]:b[1], b[2]:b[3]], (480, 480), interpolation=cv2.INTER_AREA if b[1] - b[0] > 480 else cv2.INTER_CUBIC), [cv2.IMWRITE_JPEG_QUALITY, 92])
        m.update(name=plan[name]["name"], side=side, frame=real[j][2])
        report[name] = m
        e = m["error"]
        print(f"{name:12s} 区画 {len(after)}/{len(real)}  色差 {e['before']['color']:5.1f} → {e['after']['color']:5.1f}（{m['before']['color']} → {m['after']['color']}、実写 {m['real']['color']}）  細部の差 {e['before']['detail']:.2f} → {e['after']['detail']:.2f}  反射 % {m['before']['shine']:.2f} → {m['after']['shine']:.2f}（実写 {m['real']['shine']:.2f}）  点/cm² {m['before']['spots']:.1f} → {m['after']['spots']:.1f}（実写 {m['real']['spots']:.1f}）  細部 {[round(v, 3) for v in m['before']['detail']]} → {[round(v, 3) for v in m['after']['detail']]}（実写 {[round(v, 3) for v in m['real']['detail']]}）")
    for v in plans["scenes"]:
        photo = cv2.imread(str(photos / f"dsad__{v['photo']}.jpg"))
        h, w = photo.shape[:2]
        photo = photo[round(0.075 * h) : round(0.925 * h)]  # 上下の、手術支援ロボットの表示を除く
        cv2.imwrite(str(OUT / f"{v['id']}_real.jpg"), photo, [cv2.IMWRITE_JPEG_QUALITY, 92])
    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
