import type { Procedure } from '../types.ts';

export const tlh: Procedure = {
  id: 'tlh',
  title: '子宮全摘術',
  ports: [
    { id: 'RLQ', ja: '右下腹部', at: [-9.5, 8.9, 6.2], inward: [0.637, -0.677, -0.368], size: 5 },
    { id: 'LLQ', ja: '左下腹部', at: [9.5, 8.9, 6.2], inward: [-0.629, -0.669, -0.396], size: 5 },
    { id: 'SUP', ja: '下腹部正中', at: [0, 11.2, 10.5], inward: [0, -0.894, -0.447], size: 5 },
  ],
  intro: { port: 'RLQ', pose: { yaw: -120, pitch: 20, depth: 7, spin: 300 } },
  free: { step: 'ovarian', first: ['genital', 'vessel', 'urinary', 'wall', 'areolar'], under: { genital: ['bladder', 'psoasL', 'iliacusL', 'inguinalLigL'] } },
  steps: [
    {
      id: 'field', title: '体位と術野の展開', state: 'base', focus: ['uterus'],
      pose: { yaw: 180, pitch: 27.4, depth: 9.6, spin: 0 }, tools: [],
      labels: ['uterus', 'ovaryR', 'tubeR', 'vesicouterinePouch', 'rectum'], sources: ['10.1371/journal.pone.0190580', '10.24875/CIRU.20000845'],
    },
    {
      id: 'round', title: '子宮円索の切離', state: 'round', focus: ['roundLigR', 'roundLigL'],
      pose: { yaw: -172.3, pitch: 25.8, depth: 13.7, spin: 43 },
      tools: [{ port: 'RLQ', tool: 'energy', at: [-4.1, 3.9, 14.6], open: 14 }, { port: 'LLQ', tool: 'grasper', at: [-2.4, 3.7, 15.3], open: 12 }],
      labels: ['roundLigR', 'uterus', 'tubeR', 'bladderDome'], sources: ['10.1016/j.jmig.2019.06.001', '10.1007/s00464-025-12339-3'],
    },
    {
      id: 'ovarian', title: '卵巣提索の切離と尿管の確認', state: 'side', focus: ['ovarianVesselsR', 'ureterR'],
      pose: { yaw: -156.6, pitch: 40.6, depth: 10.8, spin: -62 }, tall: { yaw: -170.9, pitch: 33.8, depth: 10.1, spin: 9.3 },
      tools: [{ port: 'RLQ', tool: 'energy', at: [-5.5, 3.2, 12.3], open: 14 }, { port: 'LLQ', tool: 'grasper', at: [-2.1, 3.2, 14.4], open: 12 }],
      labels: ['ovarianVesselsR', 'ureterR', 'externalIliacArteryR', 'internalIliacArteryR', 'ovaryR'], sources: ['10.1016/j.jmig.2019.06.001', '10.1016/j.jmig.2018.05.023', '10.3390/diagnostics15141736'],
    },
    {
      id: 'bladder', title: '膀胱の剥離', state: 'flap', show: ['incisionLine'], focus: ['incisionLine'],
      pose: { yaw: -168.4, pitch: 23.5, depth: 10.5, spin: -43.8 },
      tools: [{ port: 'LLQ', tool: 'energy', at: [0.3, 3.3, 17.3], open: 14 }, { port: 'SUP', tool: 'grasper', at: [-0.2, 4, 17.3], open: 12 }],
      labels: ['incisionLine', 'bladderDome', 'uterus', 'roundLigR'], sources: ['10.1371/journal.pone.0190580', '10.1007/s00464-025-12339-3'],
    },
    {
      id: 'ureter', title: '尿管と子宮動脈の交差の確認', state: 'side', focus: ['uterineArteryR', 'ureterR'],
      pose: { yaw: -163.3, pitch: 33.4, depth: 14.9, spin: -33.9 }, tall: { yaw: -165.4, pitch: 33.4, depth: 15.5, spin: -25.6 },
      tools: [{ port: 'RLQ', tool: 'maryland', at: [-2.6, -0.5, 15.8], open: 20 }, { port: 'LLQ', tool: 'grasper', at: [-2.1, 3.2, 14.4], open: 12 }],
      labels: ['uterineArteryR', 'ureterR', 'cardinalLig', 'uterineVeinR', 'umbilicalArteryR'], sources: ['10.1016/j.jmig.2018.05.023', '10.1067/mob.2001.110296', '10.1016/j.jmig.2022.04.007'],
    },
    {
      id: 'uterine', title: '子宮動静脈・基靱帯の処理', state: 'uterine', focus: ['uterineArteryR', 'uterineVeinR', 'clip'],
      pose: { yaw: -166.7, pitch: 31.9, depth: 15.3, spin: -23.8 }, tall: { yaw: -166.9, pitch: 32.1, depth: 15.4, spin: -23.4 },
      tools: [{ port: 'RLQ', tool: 'energy', at: [-2.4, 0.5, 15.7], open: 14 }, { port: 'LLQ', tool: 'grasper', at: [-1.1, 3.4, 14.8], open: 12 }],
      labels: ['uterineArteryR', 'uterineVeinR', 'clip', 'cardinalLig', 'ureterR'], sources: ['10.1016/j.jmig.2019.06.001', '10.3390/diagnostics15141736', '10.1007/s00464-025-12339-3'],
    },
    {
      id: 'colpotomy', title: '腟管の切開', state: 'back', show: ['incisionLine'], focus: ['incisionLine'],
      pose: { yaw: -169.4, pitch: 29.6, depth: 13.4, spin: -46.4 },
      tools: [{ port: 'SUP', tool: 'hook', at: [0.4, 0.4, 16.9] }, { port: 'LLQ', tool: 'grasper', at: [1.8, 3, 16.1], open: 12 }],
      labels: ['incisionLine', 'bladderDome', 'uterus'], sources: ['10.1371/journal.pone.0190580', '10.1016/j.jmig.2019.06.001'],
    },
    {
      id: 'cuff', title: '腟断端の閉鎖', state: 'cuff', focus: ['vaginalCuff', 'suture'],
      pose: { yaw: 180, pitch: 51.5, depth: 14.2, spin: 180 },
      tools: [{ port: 'RLQ', tool: 'driver', at: [-0.6, 0.8, 14.8], open: 6 }, { port: 'LLQ', tool: 'grasper', at: [0.8, 1.1, 15.3], open: 14 }],
      labels: ['vaginalCuff', 'suture', 'bladderDome', 'rectum'], sources: ['10.1016/j.ajog.2018.01.029', '10.3390/diagnostics15141736'],
    },
  ],
  moves: [{ time: 1.1 }, { time: 3 }, { time: 1.3 }, { time: 1.4 }, { time: 1.1 }, { time: 1.2 }, { time: 1.5 }],
};
