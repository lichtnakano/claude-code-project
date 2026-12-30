import type { Procedure } from '../types.ts';

export const tlh: Procedure = {
  id: 'tlh',
  title: '子宮全摘術',
  free: { state: 'side', view: { eye: [-2.05, 8.62, 8.07], at: [-2.92, 2.57, 11.49] }, first: ['genital', 'vessel', 'urinary', 'wall', 'areolar'], under: { genital: ['bladder', 'psoasL', 'iliacusL', 'inguinalLigL'] } },
  steps: [
    {
      id: 'field', title: '体位と術野の展開', state: 'base', focus: ['uterus'],
      view: { eye: [0, 9, 8.53], at: [0, 2, 13] },
      labels: ['uterus', 'ovaryR', 'tubeR', 'vesicouterinePouch', 'rectum'], sources: ['10.1371/journal.pone.0190580', '10.24875/CIRU.20000845'],
    },
    {
      id: 'round', title: '子宮円索の切離', state: 'round', focus: ['roundLigR', 'roundLigL'],
      view: { eye: [-2.6, 6.6, 11.2], at: [-3.8, 3.8, 15.2] },
      labels: ['roundLigR', 'uterus', 'tubeR', 'bladderDome'], sources: ['10.1016/j.jmig.2019.06.001', '10.1007/s00464-025-12339-3'],
    },
    {
      id: 'ovarian', title: '卵巣提索の切離と尿管の確認', state: 'side', focus: ['ovarianVesselsR', 'ureterR'],
      view: { eye: [-3.2, 6.4, 7.5], at: [-2.2, 2.6, 10.8] },
      labels: ['ovarianVesselsR', 'ureterR', 'externalIliacArteryR', 'internalIliacArteryR', 'ovaryR'], sources: ['10.1016/j.jmig.2019.06.001', '10.1016/j.jmig.2018.05.023', '10.3390/diagnostics15141736'],
    },
    {
      id: 'bladder', title: '膀胱の剥離', state: 'flap', show: ['incisionLine'], focus: ['incisionLine'],
      view: { eye: [0, 9.95, 9.91], at: [0, 3, 15.9] },
      labels: ['incisionLine', 'bladderDome', 'uterus', 'roundLigR'], sources: ['10.1371/journal.pone.0190580', '10.1007/s00464-025-12339-3'],
    },
    {
      id: 'ureter', title: '尿管と子宮動脈の交差の確認', state: 'side', focus: ['uterineArteryR', 'ureterR'],
      view: { eye: [-3.4, 3.4, 12.2], at: [-2.7, -0.6, 15.8] },
      labels: ['uterineArteryR', 'ureterR', 'cardinalLig', 'uterineVeinR', 'umbilicalArteryR'], sources: ['10.1016/j.jmig.2018.05.023', '10.1067/mob.2001.110296', '10.1016/j.jmig.2022.04.007'],
    },
    {
      id: 'uterine', title: '子宮動静脈・基靱帯の処理', state: 'uterine', focus: ['uterineArteryR', 'uterineVeinR', 'clip'],
      view: { eye: [-3.9, 2.6, 14.2], at: [-2.4, -0.6, 16.3] },
      labels: ['uterineArteryR', 'uterineVeinR', 'clip', 'cardinalLig', 'ureterR'], sources: ['10.1016/j.jmig.2019.06.001', '10.3390/diagnostics15141736', '10.1007/s00464-025-12339-3'],
    },
    {
      id: 'colpotomy', title: '腟管の切開', state: 'back', show: ['incisionLine'], focus: ['incisionLine'],
      view: { eye: [0, 7.5, 12.5], at: [0, 0.5, 17] },
      labels: ['incisionLine', 'bladderDome', 'uterus'], sources: ['10.1371/journal.pone.0190580', '10.1016/j.jmig.2019.06.001'],
    },
    {
      id: 'cuff', title: '腟断端の閉鎖', state: 'cuff', focus: ['vaginalCuff', 'suture'],
      view: { eye: [0, 4, 10], at: [0, -1, 17] },
      labels: ['vaginalCuff', 'suture', 'bladderDome', 'rectum'], sources: ['10.1016/j.ajog.2018.01.029', '10.3390/diagnostics15141736'],
    },
  ],
};
