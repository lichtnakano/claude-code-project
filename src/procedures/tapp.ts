import type { Procedure } from '../types.ts';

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
      pose: { yaw: -163.5, pitch: 45.1, depth: 5, spin: 180 }, tools: [],
      labels: ['medianFold', 'medialFoldR', 'lateralFoldR', 'deepRingPeritoneumR', 'bladderDome'], sources: ['10.1590/0102-672020180001e1426', '10.1007/s10029-017-1668-x'],
    },
    {
      id: 'ring', title: 'ヘルニア門の確認', state: 'base', focus: ['deepRingPeritoneumR'],
      pose: { yaw: -158.2, pitch: 40.9, depth: 10.7, spin: 180 },
      tools: [{ port: 'RT', tool: 'grasper', at: [-7.5, 4.4, 13.6] }],
      labels: ['deepRingPeritoneumR', 'medialInguinalFossa', 'epigastricRidgeR', 'vasRidgeR', 'gonadalRidgeR'], sources: ['10.1590/0102-672020180001e1426'],
    },
    {
      id: 'incision', title: '腹膜の切開', state: 'base', show: ['incisionLine'], focus: ['incisionLine'],
      pose: { yaw: -169.2, pitch: 40.7, depth: 5.6, spin: 147 }, tall: { yaw: -174.1, pitch: 38.9, depth: 5.1, spin: 132.3 },
      tools: [{ port: 'RT', tool: 'scissors', at: [-9, 6, 10.5], open: 26 }, { port: 'LT', tool: 'grasper', at: [-6.1, 7.6, 11.3], open: 20 }],
      labels: ['incisionLine', 'medialFoldR', 'lateralFoldR', 'deepRingPeritoneumR'], sources: ['10.1590/0102-672020180001e1426'],
    },
    {
      id: 'lateral', title: '外側の剥離', state: 'open', show: ['zonePainR'], focus: ['lateralFemoralCutaneousR', 'genitofemoralFemoralR', 'genitofemoralGenitalR', 'femoralNerveR'],
      pose: { yaw: -141.1, pitch: 19.4, depth: 8.5, spin: 0 },
      tools: [{ port: 'RT', tool: 'maryland', at: [-8.3, 2.5, 8.6], open: 20 }, { port: 'LT', tool: 'grasper', at: [-4.8, 2.4, 12.1], open: 10 }],
      labels: ['lateralFemoralCutaneousR', 'genitofemoralFemoralR', 'femoralNerveR', 'iliopubicTract', 'zonePainR'], sources: ['10.1590/0102-672020180001e1426', '10.1007/s10029-015-1396-z'],
    },
    {
      id: 'medial', title: '内側の剥離（Cooper靱帯）', state: 'open', focus: ['cooperLig'],
      pose: { yaw: -168, pitch: 35.9, depth: 14.3, spin: -164 },
      tools: [{ port: 'RT', tool: 'maryland', at: [-2.4, 4.5, 18.4], open: 20 }, { port: 'LT', tool: 'grasper', at: [-2.8, 1.1, 15.5], open: 10 }],
      labels: ['cooperLig', 'coronaMortisR', 'retzius', 'rectusMuscle', 'obturatorNerveR'], sources: ['10.1590/0102-672020180001e1426', '10.1016/j.injury.2017.12.007'],
    },
    {
      id: 'mpo', title: 'critical view of the MPO の確認', state: 'open', focus: ['hesselbach', 'deepRing', 'femoralRing'],
      pose: { yaw: -163.4, pitch: 43.8, depth: 10, spin: 180 },
      tools: [{ port: 'LT', tool: 'grasper', at: [-4.8, 2, 13], open: 10 }],
      labels: ['hesselbach', 'deepRing', 'femoralRing', 'vasR', 'testicularArteryR'], sources: ['10.1097/SLA.0000000000002104', '10.3389/jaws.2026.16223'],
    },
    {
      id: 'mesh', title: 'メッシュの留置・固定', state: 'mesh', focus: ['prosthesis', 'tack'],
      pose: { yaw: 179.4, pitch: 39, depth: 7.1, spin: 123 },
      tools: [{ port: 'RT', tool: 'tacker', at: [-4.6, 6.4, 14.5] }, { port: 'LT', tool: 'grasper', at: [-4, 3.8, 17.1], open: 10 }],
      labels: ['prosthesis', 'tack', 'inferiorEpigastricArteryR', 'peritonealFlap'], sources: ['10.1007/s10029-017-1668-x', '10.1590/0102-672020180001e1426', '10.1007/s10029-015-1396-z', '10.1007/s10029-015-1444-8'],
    },
    {
      id: 'close', title: '腹膜の閉鎖', state: 'closed', focus: ['suture'],
      pose: { yaw: -170.1, pitch: 39.8, depth: 5.9, spin: 143 },
      tools: [{ port: 'RT', tool: 'driver', at: [-6.7, 8, 9.9], open: 6 }, { port: 'LT', tool: 'grasper', at: [-4.4, 8.9, 10.9], open: 14 }],
      labels: ['suture', 'medialFoldR', 'lateralFoldR', 'deepRingPeritoneumR'], sources: ['10.1590/0102-672020180001e1426', '10.1007/s10029-014-1301-1'],
    },
  ],
  moves: [{ time: 1.1 }, { time: 1.3 }, { time: 1.5 }, { time: 1.5 }, { time: 1.1 }, { time: 1.3 }, { time: 1.3 }],
};
