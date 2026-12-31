import type { Procedure } from '../types.ts';

export const appe: Procedure = {
  id: 'appe',
  title: '虫垂切除術',
  ports: [
    { id: 'LLQ', ja: '左下腹部', at: [7.5, 9.9, 7.4], inward: [-0.539, -0.668, -0.513], size: 5 },
    { id: 'SUP', ja: '恥骨上', at: [0, 7.2, 15], inward: [0, -0.352, -0.936], size: 5 },
  ],
  intro: { port: 'SUP', pose: { yaw: -165, pitch: 40, depth: 7, spin: 210 } },
  free: { step: 'meso', first: ['bowel', 'mesentery', 'vessel', 'wall'] },
  steps: [
    {
      id: 'field', title: '体位と術野の展開', state: 'base', focus: ['ascendingColon'],
      pose: { yaw: -146.5, pitch: 26, depth: 6, spin: 0 }, tools: [],
      labels: ['ascendingColon', 'smallBowel', 'terminalIleum', 'mesentery'], sources: ['10.1016/j.sopen.2021.08.001'],
    },
    {
      id: 'base', title: '結腸ひもから虫垂根部へ', state: 'open', focus: ['taeniaLibera', 'taeniaOmental', 'taeniaMesocolic'],
      pose: { yaw: -146.6, pitch: 28.8, depth: 12.4, spin: 0 },
      tools: [{ port: 'LLQ', tool: 'grasper', keep: true, grip: 0.3, open: 12 }, { port: 'SUP', tool: 'grasper', on: 'ascendingColon', with: ['taeniaLibera', 'taeniaOmental', 'taeniaMesocolic'], at: [-7.4, 4.1, 9.6], grip: 0.3, open: 12 }],
      labels: ['taeniaLibera', 'appendixBase', 'appendix', 'mesoappendix'], sources: ['10.1016/j.sopen.2021.08.001', '10.1016/j.amjsurg.2011.04.009'],
    },
    {
      id: 'whole', title: '虫垂全長の確認', state: 'open', focus: ['appendix'],
      pose: { yaw: -155.6, pitch: 29.5, depth: 10.5, spin: 0 },
      tools: [{ port: 'LLQ', tool: 'grasper', keep: true, grip: 0.3, open: 12 }, { port: 'SUP', tool: 'grasper', on: 'appendix', at: [-2.52, 2.12, 11.76], grip: 0.25, open: 12 }],
      labels: ['appendixBase', 'appendixTip', 'mesoappendix', 'terminalIleum'], sources: ['10.1016/j.sopen.2021.08.001'],
    },
    {
      id: 'meso', title: '虫垂間膜の展開', state: 'fan', focus: ['appendicularArtery'], ghost: ['mesoappendix'], show: ['appendicularArtery'],
      pose: { yaw: -159, pitch: 28, depth: 9.5, spin: 0 }, tall: { yaw: -159, pitch: 28, depth: 8.4, spin: 0 },
      tools: [{ port: 'SUP', tool: 'grasper', keep: true, grip: 0.3, open: 10 }],
      labels: ['appendicularArtery', 'mesoappendix', 'appendix', 'appendixBase'], sources: ['10.1016/j.sopen.2021.08.001'],
    },
    {
      id: 'vessel', title: '虫垂動脈・虫垂間膜の切離', state: 'vessel', focus: ['appendicularArtery'], show: ['appendicularArtery'],
      pose: { yaw: -159, pitch: 28, depth: 9.5, spin: 0 }, tall: { yaw: -159, pitch: 28, depth: 8.4, spin: 0 },
      tools: [{ port: 'SUP', tool: 'grasper', keep: true, grip: 0.3, open: 10 }, { port: 'LLQ', tool: 'energy', at: [-5.7, 3.35, 10.45], open: 14, roll: 58 }],
      labels: ['appendicularArtery', 'mesoappendix', 'appendix', 'appendixBase'], sources: ['10.1016/j.sopen.2021.08.001', '10.1186/s13017-020-00306-3'],
    },
    {
      id: 'ligate', title: '虫垂根部の結紮・切離', state: 'tied', focus: ['ligature'], show: ['appendicularArtery'],
      pose: { yaw: -142.2, pitch: 35.8, depth: 13.9, spin: -51 },
      tools: [{ port: 'SUP', tool: 'grasper', keep: true, grip: 0.3, open: 10 }, { port: 'LLQ', tool: 'scissors', at: [-7.65, 2.68, 11.01], open: 24, roll: 31 }],
      labels: ['ligature', 'appendixStump', 'appendix', 'ascendingColon'], sources: ['10.1186/s13017-020-00306-3', '10.1016/j.amjsurg.2011.04.009', '10.1007/s00268-019-05101-z'],
    },
    {
      id: 'check', title: '断端と周囲の確認', state: 'done', focus: ['ligature'], show: ['appendicularArtery'],
      pose: { yaw: -154.8, pitch: 30.1, depth: 10.3, spin: 18.8 }, tall: { yaw: -152, pitch: 30.2, depth: 10.7, spin: 8.5 },
      tools: [{ port: 'SUP', tool: 'grasper', at: [-5.6, 3.5, 12] }, { port: 'LLQ', tool: 'suction', at: [-6.4, 2.9, 10.6] }],
      labels: ['appendixStump', 'ligature', 'terminalIleum', 'ureterRidgeR', 'ascendingColon'], sources: ['10.1016/j.sopen.2021.08.001', '10.1016/j.amjsurg.2011.04.009'],
    },
  ],
  moves: [
    // 口側の小腸が、体位で頭側・左側へ滑る。左下腹部の鉗子で回腸末端をよけ、恥骨上の鉗子で盲腸をつかむ
    { time: 1.4, from: 0.5, keys: [
      { s: 0.38, state: 'slip', from: 0, tools: [{ port: 'LLQ', tool: 'grasper', at: [-2.19, 5.15, 9.81], open: 40 }] },
      { s: 0.6, state: 'sweep', from: 0.45, tools: [{ port: 'LLQ', tool: 'grasper', on: 'smallBowel', at: [-2.69, 5.49, 6.96], grip: 0.3, open: 12 }] },
      { s: 0.82, state: 'open', tools: [{ port: 'SUP', tool: 'grasper', at: [-6.3, 4.6, 10.4], open: 40 }] },
    ] },
    // 恥骨上の鉗子を、盲腸から虫垂の先端へ持ち替える
    { time: 0.9 },
    // 虫垂の先端を腹側へ引き、虫垂間膜を扇状に広げる
    { time: 1 },
    // エネルギーデバイスで、虫垂動脈の側から虫垂の根部へ、虫垂間膜を 2 回挟んで切る
    { time: 1.5, keys: [
      { s: 0.36, tools: [{ port: 'LLQ', tool: 'energy', at: [-6.16, 3.1, 10.65], open: 30, roll: 58 }] },
      { s: 0.48, state: 'bite1', from: 0, tools: [{ port: 'LLQ', tool: 'energy', at: [-6.16, 3.1, 10.65], open: 2, roll: 58 }] },
      { s: 0.62, state: 'cut1', tools: [{ port: 'LLQ', tool: 'energy', at: [-7.05, 3.05, 10.95], open: 26, roll: 58 }] },
      { s: 0.76, state: 'bite2', tools: [{ port: 'LLQ', tool: 'energy', at: [-7.05, 3.05, 10.95], open: 2, roll: 58 }] },
    ] },
    // 結紮ループを虫垂の先端から根部へ送り、3 か所を締めて、間を切る
    { time: 3, keys: [
      { s: 0.18, tools: [{ port: 'LLQ', tool: 'loop', at: [-0.95, 5.8, 12.49], open: 85, roll: 105 }, { port: 'SUP', tool: 'grasper', at: [-1.9, 5.8, 13.6], open: 32 }] },
      { s: 0.27, tools: [{ port: 'LLQ', tool: 'loop', at: [-3.08, 5.7, 12.4], open: 85, roll: 112 }] },
      { s: 0.36, from: 0.9, tools: [{ port: 'LLQ', tool: 'loop', at: [-5.29, 4.81, 11.68], open: 80, roll: 53 }, { port: 'SUP', tool: 'grasper', on: 'appendix', at: [-2.7, 5.5, 12.8], grip: 0.3, open: 10 }] },
      { s: 0.45, tools: [{ port: 'LLQ', tool: 'loop', at: [-6.71, 3.02, 10.58], open: 62, roll: 48 }] },
      { s: 0.51, state: 'loop1', tools: [{ port: 'LLQ', tool: 'loop', at: [-7.14, 2.81, 10.67], open: 20, roll: 48 }] },
      { s: 0.57, state: 'loop2', tools: [{ port: 'LLQ', tool: 'loop', at: [-7.07, 2.89, 10.72], open: 20, roll: 58, beats: 1 }] },
      { s: 0.65, state: 'loop3', tools: [{ port: 'LLQ', tool: 'loop', at: [-6.62, 3.57, 11.09], open: 20, roll: 45, beats: 1, spent: true }] },
      { s: 0.86, tools: [{ port: 'LLQ', tool: 'scissors', at: [-7.65, 2.68, 11.01], open: 24, roll: 31 }] },
      { s: 0.92, tools: [{ port: 'LLQ', tool: 'scissors', at: [-7.65, 2.68, 11.01], open: 0, roll: 31 }] },
    ] },
    // 切除した虫垂を術野の外へ運んでトロッカーから引き出し、断端のまわりを吸引する
    { time: 1.5, keys: [
      { s: 0.42, state: 'away', from: 0.1, out: ['LLQ'] },
      { s: 0.66, state: 'done' },
    ] },
  ],
};
