import type { Hold, Procedure, Vec3 } from '../types.ts';

/** 切開線（縫合線）の上の点。外側端から内側端へ、長さの 1 割ごと */
const SEAM: readonly Vec3[] = [[-10.35, 2.2, 7.9], [-10.75, 3.3, 8.6], [-10.88, 4.4, 9.2], [-10.47, 5.47, 9.47], [-9.55, 6.45, 9.24], [-8.54, 7.15, 9.23], [-7.41, 7.82, 9.35], [-6.37, 8.59, 9.56], [-5.27, 9.24, 9.81], [-4.05, 9.5, 10.13], [-3.25, 10.2, 10.3]];

/** 巻いたメッシュを広げる間に、タッカーの先が押していく点。段階（roll0 から）ごとに 1 つ */
const UNROLL: readonly Vec3[] = [[-5.16, 7.83, 11.79], [-5.46, 7.31, 12.15], [-5.78, 6.8, 12.52], [-6.09, 6.29, 12.86], [-6.4, 5.75, 13.22], [-6.7, 5.27, 13.59], [-6.86, 4.79, 13.72], [-6.84, 4.29, 13.59], [-6.59, 3.86, 13.24], [-6.26, 3.47, 12.79], [-5.89, 3.13, 12.31], [-5.51, 2.81, 11.8], [-5.12, 2.48, 11.29]];
const tacker = (at: Vec3, via?: readonly Vec3[]): Hold => ({ port: 'RT', tool: 'tacker', at, ...(via && { via }) });

export const tapp: Procedure = {
  id: 'tapp',
  title: '鼠径ヘルニア修復術（TAPP）',
  ports: [
    { id: 'RT', ja: '右側腹部', at: [-8.6, 11.4, -1.5], inward: [0.611, -0.791, -0.02], size: 5 },
    { id: 'LT', ja: '左側腹部', at: [8, 11.9, 1.2], inward: [-0.478, -0.866, -0.149], size: 5 },
  ],
  intro: { port: 'RT', pose: { yaw: -75, pitch: 10, depth: 3.5, spin: 300 } },
  free: { step: 'mpo', first: ['wall', 'muscle', 'vessel', 'nerve', 'genital', 'areolar', 'zone', 'urinary'], under: { areolar: ['psoasR', 'iliacusR', 'inguinalLigR'] } },
  steps: [
    {
      id: 'folds', title: '臍ひだと鼠径部の観察', state: 'base', focus: ['medialFoldR', 'epigastricRidgeR'],
      pose: { yaw: -166, pitch: 44, depth: 4.6, spin: 180 }, tools: [],
      labels: ['medianFold', 'medialFoldR', 'lateralFoldR', 'herniaOrifice', 'bladderDome'], sources: ['10.1590/0102-672020180001e1426', '10.1007/s10029-017-1668-x'],
    },
    {
      id: 'ring', title: 'ヘルニア門の確認', state: 'base', focus: ['deepRingPeritoneumR'],
      pose: { yaw: -158, pitch: 37, depth: 12.6, spin: 180 }, tall: { yaw: -156, pitch: 37, depth: 12, spin: 180 },
      tools: [{ port: 'RT', tool: 'grasper', at: [-7.7, 4.9, 13] }],
      labels: ['herniaOrifice', 'epigastricRidgeR', 'vasRidgeR', 'gonadalRidgeR', 'medialFoldR', 'iliopubicLine'], sources: ['10.1590/0102-672020180001e1426'],
    },
    {
      id: 'incision', title: '腹膜の切開', state: 'incision', show: ['incisionLine'], focus: ['incisionLine'],
      pose: { yaw: -130, pitch: 34, depth: 8, spin: 240 },
      tools: [{ port: 'RT', tool: 'scissors', at: [-6.84, 8.4, 9.52], roll: 228, open: 26, beats: 1 }, { port: 'LT', tool: 'grasper', keep: true, roll: -89, open: 8 }],
      labels: ['incisionLine', 'medialFoldR', 'epigastricRidgeR'], sources: ['10.1590/0102-672020180001e1426'],
    },
    {
      id: 'lateral', title: '外側の剥離', state: 'lateral', show: ['zonePainR'], focus: ['lateralFemoralCutaneousR'],
      pose: { yaw: -134, pitch: 34, depth: 12.5, spin: 280 }, tall: { yaw: -127, pitch: 32, depth: 12, spin: 280 },
      tools: [{ port: 'RT', tool: 'maryland', at: [-8.3, 2.7, 10.4], roll: 107, open: 20, beats: 1 }, { port: 'LT', tool: 'grasper', keep: true, roll: -88, open: 8 }],
      labels: ['lateralFemoralCutaneousR', 'iliopubicTract', 'iliopsoas', 'zonePainR'], sources: ['10.1590/0102-672020180001e1426', '10.1007/s10029-015-1396-z'],
    },
    {
      id: 'medial', title: '内側の剥離（Cooper靱帯）', state: 'medial', focus: ['cooperLig'],
      pose: { yaw: -153.5, pitch: 22.5, depth: 12.5, spin: 255 }, tall: { yaw: -152, pitch: 24, depth: 11.5, spin: 300 },
      tools: [{ port: 'RT', tool: 'maryland', at: [-5.1, 6.1, 14.6], via: [[-2.8, 5.3, 17.4], [-3.6, 6.4, 15.2]], roll: 243, open: 20, beats: 1 }, { port: 'LT', tool: 'grasper', keep: true, roll: -89, open: 8 }],
      labels: ['cooperLig', 'coronaMortisR', 'inferiorEpigastricArteryR', 'inferiorEpigastricVeinR', 'rectusMuscle'], sources: ['10.1590/0102-672020180001e1426', '10.1016/j.injury.2017.12.007'],
    },
    {
      id: 'mpo', title: 'critical view of the MPO の確認', state: 'mpo', focus: ['hesselbach', 'deepRing', 'femoralRing'],
      pose: { yaw: -140, pitch: 38, depth: 10.5, spin: 258 }, tall: { yaw: -144, pitch: 36, depth: 10.5, spin: 250 },
      tools: [{ port: 'LT', tool: 'grasper', keep: true, roll: -79, open: 8 }],
      labels: ['hesselbach', 'deepRing', 'femoralRing', 'vasR', 'testicularArteryR', 'cooperLig'], sources: ['10.1097/SLA.0000000000002104', '10.3389/jaws.2026.16223'],
    },
    {
      id: 'mesh', title: 'メッシュの留置・固定', state: 'fixed', focus: ['prosthesis', 'tack'],
      pose: { yaw: -144, pitch: 36, depth: 11, spin: 205 }, tall: { yaw: -143, pitch: 35, depth: 10, spin: 250 },
      tools: [tacker([-6.96, 8.01, 9.72]), { port: 'LT', tool: 'grasper', keep: true, roll: -79, open: 8 }],
      labels: ['prosthesis', 'tack', 'peritonealFlap'], sources: ['10.1007/s10029-017-1668-x', '10.1590/0102-672020180001e1426', '10.1007/s10029-015-1396-z', '10.1007/s10029-015-1444-8'],
    },
    {
      id: 'close', title: '腹膜の閉鎖', state: 'closed', focus: ['suture'],
      pose: { yaw: -130, pitch: 38, depth: 6, spin: 240 }, tall: { yaw: -134, pitch: 38, depth: 4.6, spin: 238 },
      tools: [{ port: 'RT', tool: 'driver', at: SEAM[10]!, via: SEAM.slice(1, 10), roll: 241, open: 6 }, { port: 'LT', tool: 'grasper', at: [-4.7, 8.3, 10.7], roll: -80, open: 14 }],
      labels: ['suture', 'medialFoldR', 'lateralFoldR'], sources: ['10.1590/0102-672020180001e1426', '10.1007/s10029-014-1301-1'],
    },
  ],
  moves: [
    // 右側腹部の把持鉗子で、ヘルニア門を指す
    { time: 1.1 },
    // 把持鉗子を剪刀に替え、左側腹部の把持鉗子で切開縁になる所をつまみ、外側端から内側へ切り開く
    { time: 1.8, way: [{ s: 0.2, depth: 7 }], keys: [
      { s: 0.42, tools: [{ port: 'RT', tool: 'scissors', at: SEAM[0]!, roll: 160, open: 26 }, { port: 'LT', tool: 'grasper', at: [-7.85, 7, 9.15], roll: -72, open: 40 }] },
      { s: 0.72, state: 'slit', from: 0.35, tools: [{ port: 'RT', tool: 'scissors', at: [-9.49, 6.6, 9.27], via: SEAM.slice(1, 4), roll: 240, open: 26, beats: 2 }, { port: 'LT', tool: 'grasper', on: 'pelvis', at: [-8.37, 7.2, 9.59], roll: -72, open: 8 }] },
    ] },
    // 内側端まで切り、剪刀をメリーランド剥離鉗子に替えて、腹膜を腸骨筋の前から剥がす
    { time: 2, keys: [
      { s: 0.4, state: 'cut', from: 0, tools: [{ port: 'RT', tool: 'scissors', at: SEAM[10]!, via: SEAM.slice(7, 10), roll: 240, open: 26, beats: 2 }] },
      { s: 0.72, state: 'lat1', tools: [{ port: 'RT', tool: 'maryland', at: [-8.9, 3.6, 10.9], roll: 107, open: 20 }] },
    ] },
    // 剥離鉗子をいったん引き、内側から入れ直して、恥骨の後ろの Cooper 靱帯まで剥離する
    { time: 1.5, way: [{ s: 0.5, depth: 7.5 }], keys: [{ s: 0.5, state: 'med1', from: 0, tools: [{ port: 'RT', tool: 'maryland', at: [-3.9, 7.3, 14.2], via: [[-8, 8.4, 3.2]], roll: 236, open: 24 }] }] },
    // ヘルニア嚢を内鼠径輪から引き出し、精管と精巣動静脈から離して頭側へ返す
    { time: 1.3, way: [{ s: 0.3, depth: 11 }], keys: [{ s: 0.5, state: 'sac1', from: 0, tools: [{ port: 'RT', tool: 'maryland', at: [-5.2, 6.15, 14.7], roll: 249, open: 12 }] }] },
    // 左手でフラップを引いたまま、右手で、巻いたメッシュを外側から剥離した腔へ滑り込ませる。上の縁から背側へ広げ、恥骨、前腹壁の内側、外側の順に止める
    { time: 3, keys: [
      { s: 0.1, state: 'laid', from: 0, tools: [{ port: 'RT', tool: 'grasper', at: [-8.265, 7.18, -0.72], roll: -44, open: 8 }] },
      { s: 0.16, state: 'bring1', tools: [{ port: 'RT', tool: 'grasper', on: 'prosthesis', at: [-8.19, 6.17, 3.25], roll: -44, open: 8 }] },
      { s: 0.22, state: 'bring2', tools: [{ port: 'RT', tool: 'grasper', keep: true, roll: -24, open: 8 }] },
      { s: 0.28, state: 'bring3', tools: [{ port: 'RT', tool: 'grasper', keep: true, roll: -27, open: 8 }] },
      ...UNROLL.map((at, i) => ({ s: +(0.34 + 0.0155 * i).toFixed(4), state: `roll${i}`, ...(i === 1 ? { pass: ['RT' as const] } : { tools: [(i ? { port: 'RT', tool: 'grasper', at, roll: -27, open: 6 } : { port: 'RT', tool: 'grasper', keep: true, roll: -27, open: 8 }) as Hold] }) })),
      { s: 0.545, state: 'spread', tools: [{ port: 'RT', tool: 'grasper', at: [-4.4, 2.1, 10.5], roll: -27, open: 6 }] },
      { s: 0.76, state: 'fix0', from: 0.9, tools: [tacker([-1.96, 4.28, 18.13])] },
      { s: 0.81, state: 'fix1', tools: [tacker([-2.36, 4.67, 17.9])] },
      { s: 0.885, state: 'fix2', tools: [tacker([-2.67, 7.88, 14.53], [[-1.69, 7.58, 15.45]])] },
      { s: 0.965, tools: [tacker([-6.87, 7.82, 10.39])] },
    ] },
    // フラップの縁をつまんで戻し、外側端から連続縫合で閉じる
    { time: 2.4, keys: [
      { s: 0.35, state: 'close1', out: ['RT'], tools: [{ port: 'LT', tool: 'grasper', keep: true, roll: -87, open: 8 }] },
      { s: 0.6, state: 'close2', tools: [{ port: 'RT', tool: 'driver', at: SEAM[0]!, roll: 160, open: 6 }, { port: 'LT', tool: 'grasper', keep: true, roll: -89, open: 8 }] },
    ] },
  ],
};
