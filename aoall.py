"""腹腔の臓器の陰（AO）の計算し直し：python aoall.py <組 0-2>
V14 の陰は、体位や操作で動く小腸・大網まで遮るものに含めて焼き込んでいたため、
接していた所の黒ずみが、よけたりめくったりした後も（アトラスで外から見ても）残っていた。
ここでは動かない臓器だけを遮るものにする。胆嚢の挙上で形が変わる臓器は、挙上後の陰（k|1）も計算する。
  腹腔内の臓器：腹壁・後腹膜も遮るものに含める
  後腹膜の臓器・血管：腹膜を外して見る（アトラス）ので、腹膜は含めない"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys, time, numpy as np
B = ROOT
sys.path.insert(0, B)
import geo
import bpy
import field as F0
from mathutils import Vector
from mathutils.bvhtree import BVHTree

part = int(sys.argv[1])
t0 = time.time()
Z = np.load(B + 'dump.npz')
Q = np.load(B + 'calot_prep.npz')
C1 = np.load(B + 'calot_p1.npz')


def mesh(k, lifted=False):
    if k == 'lomen':
        return (Q['lomen.V1'] if lifted else Q['lomen.V']).astype(float), Q['lomen.F']
    if k == 'liver':
        V, F = Q['liver.V'].astype(float), Q['liver.F']
    elif k in ('hdl', 'cov', 'cysd'):
        return (C1[k + '.V'] if lifted else Q[k + '.V0']).astype(float), C1[k + '.F']
    elif isinstance(geo.D.get(k), dict) and isinstance(geo.D[k].get('p'), str):
        V, F = geo.P(k), geo.I(k)
    else:
        V, F = Z[k + '.V'].astype(float), Z[k + '.F']
    if lifted:
        V = F0.liver(V) if k == 'liver' else F0.gb(V) if k == 'gb' else F0.bowel(V) if k in ('stom', 'duod', 'colT', 'colA', 'mcol') else V
    return V, F


def bvh(keys, lifted=False):
    V, F, n = [], [], 0
    for k in keys:
        v, f = mesh(k, lifted)
        V.append(v); F.append(f + n); n += len(v)
    return BVHTree.FromPolygons(np.vstack(V).tolist(), np.vstack(F).tolist())


def normals(V, F):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    vn = np.zeros_like(V)
    for k in range(3):
        np.add.at(vn, F[:, k], fn)
    L = np.linalg.norm(vn, axis=1)
    vn[L < 1e-12] = (0, 1, 0)
    return vn / np.linalg.norm(vn, axis=1)[:, None]


def ao(V, F, tr, R=3.0, n=64):
    vn = normals(V, F)
    i = np.arange(n) + .5
    ph = np.pi * (1 + 5 ** .5) * i
    ct, s = np.sqrt(1 - i / n), np.sqrt(i / n)                      # 余弦で重みづけした半球
    L = np.stack([s * np.cos(ph), s * np.sin(ph), ct], 1)
    t1 = np.cross(vn, np.where(np.abs(vn[:, 1:2]) < .9, np.array([[0, 1., 0]]), np.array([[1., 0, 0]])))
    t1 /= np.linalg.norm(t1, axis=1)[:, None]
    t2 = np.cross(vn, t1)
    D = np.einsum('kj,vji->vki', L, np.stack([t1, t2, vn], 1))
    O = V + vn * .04
    out = np.zeros(len(V))
    rc = tr.ray_cast
    for j in range(len(V)):
        o, h = Vector(O[j]), 0.0
        for d in D[j]:
            x = rc(o, Vector(d), R)[3]
            h += 1.0 if x is None else x / R                        # 近いものほど濃く
        out[j] = h / n
    return out


PERI = ['liver', 'gb', 'stom', 'spleen', 'panc', 'duod', 'colA', 'colT', 'colD', 'colS', 'colS2', 'mcol', 'lomen', 'hdl', 'ret', 'wall']
have = {k for k in PERI if k in ('lomen', 'hdl', 'liver') or (k in geo.D and isinstance(geo.D[k], dict) and 'i' in geo.D[k]) or k + '.V' in Z}
PERI = [k for k in PERI if k in have]
ALLK = [k for k in geo.D if isinstance(geo.D[k], dict) and 'ao' in geo.D[k]]
SKIP = {'liver', 'app', 'mapp', 'appA', 'tFree', 'tMeso', 'tOm', 'pv', 'bd', 'pha'}      # 別に計算したもの、結腸からひくもの
ORG1 = ['gb', 'stom', 'spleen', 'duod', 'colA', 'colT', 'colD', 'colS', 'lomen', 'mcol', 'omen']
RETRO = [k for k in ALLK if k not in SKIP and k not in ORG1]
MV = ('rca', 'rcv', 'mca', 'mcv', 'marg', 'rgev', 'lgev')                          # 胆嚢の挙上で動く間膜内の血管
RO = [k for k in RETRO if len(geo.P(k)) > 200 and k not in MV] + ['liver', 'spleen', 'duod', 'colA', 'colD', 'colS']      # 胃は挙上で離れるので、膵臓などに影を残さないように外す
JOB = [[('omen', 0), ('gb', 0), ('gb', 1), ('duod', 0), ('duod', 1), ('lomen', 0), ('lomen', 1), ('mcol', 0), ('spleen', 0), ('colS', 0)],
       [('stom', 0), ('stom', 1), ('colD', 0), ('colA', 0)],
       [('colT', 0), ('colT', 1), ('panc', 1)] + [(k, 0) for k in RETRO]][part]
trees, out = {}, {}
for k, l in JOB:
    g = 'omen' if k == 'omen' else 'kid' if k in ('kidL', 'kidR') else 'retro' if k in RETRO else 'peri'          # 腎臓はアトラスでしか見えない。接する十二指腸・結腸・肝の影は、それらを消すと汚れに見えるので含めない
    if (g, l) not in trees:
        trees[g, l] = bvh({'omen': ['omen'] + [q for q in PERI if q not in ('ret', 'wall', 'hdl', 'mcol')], 'retro': RO, 'kid': [q for q in RO if q not in ('liver', 'spleen', 'duod', 'colA', 'colD', 'colS', 'panc')], 'peri': PERI}[g], bool(l))
    V, F = mesh(k, bool(l))
    a = ao(V, F, trees[g, l], n=56 if len(V) > 6000 else 64)
    out[k + ('|1' if l else '')] = a
    if len(V) > 1400 or l:
        print('%-8s 頂点%5d 中央値 %.2f  下位10%% %.2f' % (k + ('|1' if l else ''), len(V), np.median(a), np.percentile(a, 10)))
np.savez_compressed(B + f'aoall{part}.npz', **out)
print('組%d %d件 %.1fs' % (part, len(out), time.time() - t0))
