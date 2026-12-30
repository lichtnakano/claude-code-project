import type { Procedure } from '../types.ts';

export const tapp: Procedure = {
  id: 'tapp',
  title: '鼠径ヘルニア修復術（TAPP）',
  free: { state: 'open', view: { eye: [-2.06, 6.47, 6.92], at: [-4, 4.81, 13.44] }, first: ['wall', 'muscle', 'vessel', 'nerve', 'genital', 'areolar', 'zone', 'urinary'], under: { areolar: ['psoasR', 'iliacusR', 'inguinalLigR'] } },
  steps: [
    {
      id: 'folds', title: '臍ひだと鼠径部の観察', state: 'base', focus: ['medialFoldR', 'epigastricRidgeR'],
      view: { eye: [-1, 9.85, 3.38], at: [-2.92, 8.03, 9.87] },
      labels: ['medianFold', 'medialFoldR', 'lateralFoldR', 'deepRingPeritoneumR', 'bladderDome'], sources: ['10.1590/0102-672020180001e1426', '10.1007/s10029-017-1668-x'],
    },
    {
      id: 'ring', title: 'ヘルニア門の確認', state: 'base', focus: ['deepRingPeritoneumR'],
      view: { eye: [-3, 6.39, 7.5], at: [-5.55, 5.06, 13.89] },
      labels: ['deepRingPeritoneumR', 'medialInguinalFossa', 'epigastricRidgeR', 'vasRidgeR', 'gonadalRidgeR'], sources: ['10.1590/0102-672020180001e1426'],
    },
    {
      id: 'incision', title: '腹膜の切開', state: 'base', show: ['incisionLine'], focus: ['incisionLine'],
      view: { eye: [0.5, 8, 4], at: [-4.8, 7.5, 12], tall: { eye: [1.5, 8.5, 3], at: [-5.6, 7, 12] } },
      labels: ['incisionLine', 'medialFoldR', 'lateralFoldR', 'deepRingPeritoneumR'], sources: ['10.1590/0102-672020180001e1426'],
    },
    {
      id: 'lateral', title: '外側の剥離', state: 'open', show: ['zonePainR'], focus: ['lateralFemoralCutaneousR', 'genitofemoralFemoralR', 'genitofemoralGenitalR', 'femoralNerveR'],
      view: { eye: [-2.9, 5.57, 7.02], at: [-5.46, 3.66, 13.25], tall: { eye: [-2, 6, 6], at: [-6, 4, 13] } },
      labels: ['lateralFemoralCutaneousR', 'genitofemoralFemoralR', 'femoralNerveR', 'iliopubicTract', 'zonePainR'], sources: ['10.1590/0102-672020180001e1426', '10.1007/s10029-015-1396-z'],
    },
    {
      id: 'medial', title: '内側の剥離（Cooper靱帯）', state: 'open', focus: ['cooperLig'],
      view: { eye: [-1.99, 4.63, 12.51], at: [-3.08, 4.07, 19.39] },
      labels: ['cooperLig', 'coronaMortisR', 'retzius', 'rectusMuscle', 'obturatorNerveR'], sources: ['10.1590/0102-672020180001e1426', '10.1016/j.injury.2017.12.007'],
    },
    {
      id: 'mpo', title: 'critical view of the MPO の確認', state: 'open', focus: ['hesselbach', 'deepRing', 'femoralRing'],
      view: { eye: [-2.06, 6.47, 6.92], at: [-4, 4.81, 13.44] },
      labels: ['hesselbach', 'deepRing', 'femoralRing', 'vasR', 'testicularArteryR'], sources: ['10.1097/SLA.0000000000002104', '10.3389/jaws.2026.16223'],
    },
    {
      id: 'mesh', title: 'メッシュの留置・固定', state: 'mesh', focus: ['prosthesis', 'tack'],
      view: { eye: [0, 9, 5.5], at: [-4.8, 5, 15.5], tall: { eye: [1, 9, 4], at: [-5.6, 5.2, 14.5] } },
      labels: ['prosthesis', 'tack', 'inferiorEpigastricArteryR', 'peritonealFlap'], sources: ['10.1007/s10029-017-1668-x', '10.1590/0102-672020180001e1426', '10.1007/s10029-015-1396-z', '10.1007/s10029-015-1444-8'],
    },
    {
      id: 'close', title: '腹膜の閉鎖', state: 'closed', focus: ['suture'],
      view: { eye: [0.5, 8, 4], at: [-4.8, 7.5, 12], tall: { eye: [1.5, 8.5, 3], at: [-5.6, 7, 12] } },
      labels: ['suture', 'medialFoldR', 'lateralFoldR', 'deepRingPeritoneumR'], sources: ['10.1590/0102-672020180001e1426', '10.1007/s10029-014-1301-1'],
    },
  ],
};
