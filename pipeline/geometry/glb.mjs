// GLB（glTF 2.0 のバイナリ形式）の読み書き。形の原本は Blender などの 3D ソフトで開ける。
// 頂点は KHR_mesh_quantization で量子化する：位置は 0.02 mm 刻みの 16 ビット整数、法線は 8 ビット、色は 8 ビット。
import fs from 'node:fs';

const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** 位置 1 刻み = 0.002 cm（大網のように 33 cm 動く構造の差分も 16 ビットに収まる）。glTF の単位はメートルなので、節点の倍率は 2e-5 */
export const STEP = 0.002;

/** meshes: [{ name, extras, pos, nrm, col, mix, idx, targets: [{ name, pos, col }] }]（位置は cm の Float32Array、色と mix は 1 頂点 4 バイト） */
export function writeGLB(file, meshes, extras) {
  const bin = [], views = [], acc = []; let off = 0;
  const push = (a, target, stride) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(stride ? { byteStride: stride } : {}), target }); bin.push(b, Buffer.alloc(pad)); off += b.length + pad; return views.length - 1; };
  const accessor = (a, o) => { acc.push({ bufferView: push(a, o.target, o.stride), componentType: o.ct, count: o.count, type: o.type, ...(o.norm ? { normalized: true } : {}), ...(o.min ? { min: o.min, max: o.max } : {}) }); return acc.length - 1; };
  const position = (p, base) => { const n = p.length / 3, q = new Int16Array(n * 4), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = Math.round(p[3 * i + k] / STEP) - (base ? Math.round(base[3 * i + k] / STEP) : 0); if (v < -32768 || v > 32767) throw new Error('位置が 16 ビットに収まらない'); q[4 * i + k] = v; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } return accessor(q, { ct: 5122, count: n, type: 'VEC3', stride: 8, target: 34962, min: lo, max: hi }); };
  const vec4 = (a, norm) => accessor(a, { ct: a instanceof Int8Array ? 5120 : 5121, count: a.length / 4, type: 'VEC4', stride: 4, target: 34962, norm });
  const nodes = [], M = meshes.map((m) => {
    const n = m.pos.length / 3, nn = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nn[4 * i + k] = Math.round(m.nrm[3 * i + k] * 127); const nAcc = accessor(nn, { ct: 5120, count: n, type: 'VEC3', stride: 4, target: 34962, norm: true });
    const attributes = { POSITION: position(m.pos), NORMAL: nAcc, COLOR_0: vec4(m.col, true) }; if (m.mix) attributes._MIX = vec4(m.mix, false); m.targets.forEach((t, k) => { if (t.col) attributes['_COLOR_' + (k + 1)] = vec4(t.col, true); });
    const small = n < 65536, idx = small ? Uint16Array.from(m.idx) : Uint32Array.from(m.idx), indices = accessor(idx, { ct: small ? 5123 : 5125, count: idx.length, type: 'SCALAR', target: 34963 });
    nodes.push({ name: m.name, mesh: nodes.length, scale: [STEP / 100, STEP / 100, STEP / 100] });
    return { name: m.name, primitives: [{ attributes, indices, material: 0, ...(m.targets.length ? { targets: m.targets.map((t) => ({ POSITION: position(t.pos, m.pos) })) } : {}) }], ...(m.targets.length ? { weights: m.targets.map(() => 0) } : {}), extras: { ...m.extras, targetNames: m.targets.map((t) => t.name) } };
  });
  const J = { asset: { version: '2.0', generator: 'LAP VIEW pipeline/geometry' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: nodes.map((_, i) => i), extras }], nodes, meshes: M, materials: [{ name: 'tissue', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.4 }, doubleSided: true }], accessors: acc, bufferViews: views, buffers: [{ byteLength: off }] };
  let j = Buffer.from(JSON.stringify(J)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]); const head = Buffer.alloc(12), hj = Buffer.alloc(8), hb = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + off, 8); hj.writeUInt32LE(j.length, 0); hj.writeUInt32LE(0x4e4f534a, 4); hb.writeUInt32LE(off, 0); hb.writeUInt32LE(0x004e4942, 4); fs.writeFileSync(file, Buffer.concat([head, hj, j, hb, ...bin]));
}

/** writeGLB と同じ形に戻す。targets の pos は絶対座標（cm） */
export function readGLB(file) {
  const f = fs.readFileSync(file), nj = f.readUInt32LE(12), J = JSON.parse(f.subarray(20, 20 + nj)), B = 20 + nj + 8;
  const get = (i, comps) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], T = CT[a.componentType], nc = NC[a.type], bs = T.BYTES_PER_ELEMENT, st = v.byteStride || nc * bs, k = comps || nc, out = new T(a.count * k), src = f.subarray(B + v.byteOffset, B + v.byteOffset + v.byteLength), dv = new DataView(src.buffer, src.byteOffset, src.length), rd = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) out[q * k + c] = dv[rd](q * st + c * bs, true); return out; };
  const meshes = J.meshes.map((m) => { const p = m.primitives[0], A = p.attributes, pos = Float32Array.from(get(A.POSITION), (v) => v * STEP), names = m.extras.targetNames || [];
    return { name: m.name, extras: m.extras, pos, nrm: Float32Array.from(get(A.NORMAL), (v) => v / 127), col: get(A.COLOR_0), mix: A._MIX === undefined ? null : get(A._MIX), idx: Uint32Array.from(get(p.indices)), targets: (p.targets || []).map((t, k) => { const d = get(t.POSITION), q = new Float32Array(pos.length); for (let i = 0; i < q.length; i++) q[i] = (Math.round(pos[i] / STEP) + d[i]) * STEP; return { name: names[k], pos: q, col: A['_COLOR_' + (k + 1)] === undefined ? null : get(A['_COLOR_' + (k + 1)]) }; }) }; });
  return { meshes, extras: J.scenes[0].extras };
}
