// 検査と作図のページ。教材と同じ描画を、好きな手順の位置と視野で動かす。公開版には含めない。
import * as THREE from 'three';
import { STRUCTURES, type StructureId } from '../../src/generated/structures.ts';
import { PROCEDURES } from '../../src/procedures/index.ts';
import { Engine } from '../../src/scene/engine.ts';
import { isTissue } from '../../src/scene/material.ts';
import { distance } from '../../src/scene/rig.ts';
import { sightline, UMBILICUS } from '../../src/scene/scope.ts';
import type { Look, Pose, Vec3 } from '../../src/types.ts';

/** 支点によらない視点。目の位置、視線、画面の上に来る向き */
export interface View { eye: Vec3; dir: Vec3; up: Vec3 }

const engine = new Engine(document.querySelector('canvas')!), { scope } = engine, follow = scope.follow.bind(scope);
let fixed: View | null = null;
scope.follow = (base, dt) => {
  if (!fixed) { follow(base, dt); return; }
  const { camera } = scope;
  camera.position.set(...fixed.eye);
  camera.up.set(...fixed.up);
  camera.lookAt(camera.position.clone().add(new THREE.Vector3(...fixed.dir)));
  camera.updateMatrixWorld();
};

const lab = {
  engine, distance, sightline, UMBILICUS, THREE, procedures: PROCEDURES,
  /** 術式 id を、手順の位置 u で開く。look があれば、フリーモードと同じく、この見せ方で描く */
  async open(id: string, u = 0, look?: Look): Promise<void> {
    fixed = null;
    await engine.open(PROCEDURES.find((p) => p.id === id)!, { step: Math.max(0, Math.round(u)), look });
    engine.seek(u);
  },
  /** 視野を姿勢 pose に置く。null なら規定の視野に戻す */
  pose(pose: Pose | null): void {
    fixed = null;
    engine.home();
    engine.seek(engine.at);
    if (pose) Object.assign(scope, { own: pose });
    engine.invalidate();
  },
  /** 支点によらない位置から見る（以前の版と同じ視野で比べる図のためだけに使う）。null なら元へ戻す */
  view(view: View | null): void {
    fixed = view;
    scope.follow(scope.pose, 0);
    scope.measure();
    engine.invalidate();
  },
  /** 線分 a → b が、いま描いている組織（遷移の途中なら、途中の形）と交わる所のうち、a にいちばん近いもの。半透明の組織も調べる */
  crossing(a: THREE.Vector3, b: THREE.Vector3): { id: StructureId; far: number } | null {
    const { root } = engine.model!, step = root.scale.x, d = b.clone().sub(a), [ex, ey, ez] = a.clone().divideScalar(step).toArray(), [dx, dy, dz] = d.clone().divideScalar(step).toArray();
    let best: { id: StructureId; far: number } | null = null, least = 1;
    for (const group of root.children) {
      const id = group.name as StructureId;
      if (!group.visible || !isTissue(STRUCTURES[id].tissue)) continue;
      const { geometry, material } = group.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial[]>, P = geometry.getAttribute('from').array, Q = geometry.getAttribute('position').array, I = geometry.index!.array, t = material[0]!.uniforms.uMix!.value as number;
      const at = (i: number): number => P[i]! + (Q[i]! - P[i]!) * t;
      for (let i = 0; i < I.length; i += 3) {
        const A = 4 * I[i]!, B = 4 * I[i + 1]!, C = 4 * I[i + 2]!, ax = at(A), ay = at(A + 1), az = at(A + 2), ux = at(B) - ax, uy = at(B + 1) - ay, uz = at(B + 2) - az, vx = at(C) - ax, vy = at(C + 1) - ay, vz = at(C + 2) - az;
        const hx = dy * vz - dz * vy, hy = dz * vx - dx * vz, hz = dx * vy - dy * vx, q = ux * hx + uy * hy + uz * hz;
        if (Math.abs(q) < 1e-9) continue;
        const wx = ex - ax, wy = ey - ay, wz = ez - az, r = (wx * hx + wy * hy + wz * hz) / q;
        if (r < 0 || r > 1) continue;
        const gx = wy * uz - wz * uy, gy = wz * ux - wx * uz, gz = wx * uy - wy * ux, s = (dx * gx + dy * gy + dz * gz) / q, k = (vx * gx + vy * gy + vz * gz) / q;
        if (s >= 0 && r + s <= 1 && k >= 0 && k <= least) { least = k; best = { id, far: k * d.length() }; }
      }
    }
    return best;
  },
};
export type Lab = typeof lab;
Object.assign(window, { lab });
