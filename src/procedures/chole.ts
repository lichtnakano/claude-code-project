import type { Procedure } from '../types.ts';

export const chole: Procedure = {
  id: 'chole',
  title: '胆嚢摘出術',
  ports: [
    { id: 'AAL', ja: '右側腹部', at: [-11, 8.2, 0], inward: [0.945, -0.273, 0.182], size: 5 },
    { id: 'MCL', ja: '右季肋部', at: [-7.5, 12.2, -4], inward: [0.421, -0.904, -0.07], size: 5 },
    { id: 'EPI', ja: '心窩部', at: [-2.4, 14.1, -13.2], inward: [0.05, -0.969, 0.24], size: 12 },
  ],
  intro: { port: 'EPI', pose: { yaw: -15, pitch: 20, depth: 7, spin: 180 } },
  free: { step: 'cvs', first: ['biliary', 'liver', 'vessel', 'mesentery', 'bowel'] },
  steps: [
    {
      id: 'field', title: '体位と術野の展開', state: 'base', focus: ['gallbladder'],
      pose: { yaw: -20.3, pitch: 20.5, depth: 5, spin: 0 }, tall: { yaw: -32, pitch: 13, depth: 6, spin: 0 },
      tools: [{ port: 'AAL', tool: 'grasper', at: [-6.3, 8.9, -7.6], open: 36, roll: 60 }],
      labels: ['gallbladder', 'liver', 'omentum', 'stomach'], sources: ['10.1002/jhbp.517', '10.1016/j.sopen.2022.08.003'],
    },
    {
      id: 'fundus', title: '胆嚢底部の挙上', state: 'lift', focus: ['gallbladder'],
      pose: { yaw: -28, pitch: 12, depth: 7, spin: 30 }, tall: { yaw: -28, pitch: 14, depth: 7, spin: 20 },
      tools: [{ port: 'AAL', tool: 'grasper', on: 'gallbladder', at: [-6, 10.5, -12], grip: 0.45, open: 9, roll: 60 }],
      labels: ['gallbladder', 'liver', 'hepatoduodenalLig', 'omentum'], sources: ['10.1002/jhbp.517', '10.1016/j.sopen.2022.08.003'],
    },
    {
      id: 'rouviere', title: 'Rouvière溝とS4基部の確認', state: 'lift', show: ['safetyLine'], focus: ['safetyLine'],
      pose: { yaw: -24.8, pitch: 27.2, depth: 9, spin: 0 },
      tools: [{ port: 'AAL', tool: 'grasper', keep: true, grip: 0.45, open: 9, roll: 60 }, { port: 'MCL', tool: 'grasper', on: 'gallbladder', at: [-6.2, 5.5, -9.5], grip: 0.35, open: 9, roll: 20 }],
      labels: ['rouviereSulcus', 'segment4Base', 'safetyLine', 'gallbladder', 'hepatoduodenalLig'], sources: ['10.1002/jhbp.517', '10.4240/wjgs.v11.i2.62', '10.1002/ca.23605'],
    },
    {
      id: 'serosa', title: 'Calot三角の漿膜切開', state: 'taut', show: ['incisionLine', 'safetyLine'], focus: ['incisionLine'],
      pose: { yaw: -15.3, pitch: 19.7, depth: 8.6, spin: -20 },
      tools: [{ port: 'AAL', tool: 'grasper', keep: true, grip: 0.45, open: 9, roll: 60 }, { port: 'MCL', tool: 'grasper', keep: true, grip: 0.35, open: 9, roll: 20 }, { port: 'EPI', tool: 'hook', at: [-4.85, 5.55, -10], roll: 90 }],
      labels: ['incisionLine', 'calotTriangle', 'safetyLine', 'gallbladder'], sources: ['10.1002/jhbp.517', '10.4240/wjgs.v11.i2.62', '10.1002/jhbp.382'],
    },
    {
      id: 'cvs', title: 'critical view of safety の確認', state: 'cvs', focus: ['cysticArtery', 'cysticDuct'],
      pose: { yaw: -16.6, pitch: 24.5, depth: 9.5, spin: 0 },
      tools: [{ port: 'AAL', tool: 'grasper', keep: true, grip: 0.45, open: 9, roll: 60 }, { port: 'MCL', tool: 'grasper', keep: true, grip: 0.35, open: 9, roll: 20 }, { port: 'EPI', tool: 'maryland', at: [-3.4, 4.7, -11.6], open: 30, roll: 90 }],
      labels: ['cysticDuct', 'cysticArtery', 'cysticPlate', 'gallbladder', 'cysticNode'], sources: ['10.1016/j.jamcollsurg.2010.02.053', '10.1002/jhbp.517'],
    },
    {
      id: 'artery', title: '胆嚢動脈のクリップ・切離', state: 'artery', focus: ['cysticArtery', 'clip'],
      pose: { yaw: -16.6, pitch: 26.1, depth: 10.3, spin: 6 },
      tools: [{ port: 'AAL', tool: 'grasper', keep: true, grip: 0.45, open: 9, roll: 60 }, { port: 'MCL', tool: 'grasper', keep: true, grip: 0.35, open: 9, roll: 20 }, { port: 'EPI', tool: 'scissors', at: [-3.43, 4.22, -11.74], open: 24, roll: 154 }],
      labels: ['cysticArtery', 'clip', 'cysticDuct', 'gallbladder'], sources: ['10.1016/j.sopen.2022.08.003', '10.1007/s00276-015-1600-y'],
    },
    {
      id: 'duct', title: '胆嚢管のクリップ・切離', state: 'duct', focus: ['cysticDuct', 'clip'], ghost: ['hepatoduodenalLig'], show: ['commonBileDuct', 'commonHepaticDuct', 'properHepaticArtery'],
      pose: { yaw: -16.6, pitch: 26.1, depth: 10.3, spin: 6 },
      tools: [{ port: 'AAL', tool: 'grasper', keep: true, grip: 0.45, open: 9, roll: 60 }, { port: 'MCL', tool: 'grasper', keep: true, grip: 0.35, open: 9, roll: 20 }, { port: 'EPI', tool: 'scissors', at: [-3.06, 3.9, -10.91], open: 24, roll: 134 }],
      labels: ['cysticDuct', 'clip', 'commonBileDuct', 'commonHepaticDuct', 'gallbladder'], sources: ['10.1016/j.sopen.2022.08.003', '10.1002/jhbp.517'],
    },
    {
      id: 'bed', title: '胆嚢床からの剥離', state: 'bed', focus: ['gallbladderBed'],
      pose: { yaw: -36, pitch: 37.5, depth: 6.9, spin: 157 }, tall: { yaw: -30.3, pitch: 35, depth: 8.1, spin: 140 },
      tools: [{ port: 'AAL', tool: 'grasper', keep: true, grip: 0.45, open: 9, roll: 60 }, { port: 'MCL', tool: 'grasper', keep: true, grip: 0.35, open: 9, roll: 20 }, { port: 'EPI', tool: 'hook', at: [-4.7, 5.9, -11.8], roll: 90 }],
      labels: ['gallbladderBed', 'gallbladder', 'liver', 'clip'], sources: ['10.1002/jhbp.382', '10.1002/jhbp.517'],
    },
    {
      id: 'check', title: '胆嚢床と断端の確認', state: 'done', focus: ['clip'],
      pose: { yaw: -15.3, pitch: 19.7, depth: 8.6, spin: -20 }, tall: { yaw: -6.6, pitch: 22.6, depth: 7.3, spin: -53.7 },
      tools: [{ port: 'MCL', tool: 'grasper', at: [-7.4, 7.4, -10.3], roll: 20 }, { port: 'EPI', tool: 'suction', at: [-5.2, 6.2, -11.5] }],
      labels: ['gallbladderBed', 'clip', 'cysticArtery', 'cysticDuct', 'liver'], sources: ['10.1002/jhbp.517', '10.1016/j.sopen.2022.08.003'],
    },
  ],
  moves: [
    // 底部をつかんで頭側・腹側へ挙上し、肝の下面と頸部を出す
    { time: 1.1 },
    // 右季肋部の鉗子で頸部をつかむ
    { time: 1.1 },
    // 頸部を外側・尾側へ引いて Calot 三角を広げ、フックを漿膜に当てる
    { time: 0.9 },
    // フックで頸部の漿膜を切り、メリーランド鉗子で脂肪を内側へ寄せて、胆嚢管と胆嚢動脈を出す
    { time: 1.5, keys: [
      { s: 0.34, state: 'slit', from: 0.1, tools: [{ port: 'EPI', tool: 'hook', at: [-4.6, 5.65, -10.7], roll: 90, via: [[-4.75, 5.58, -10.35]] }] },
      { s: 0.74, tools: [{ port: 'EPI', tool: 'maryland', at: [-3.4, 4.7, -11.6], open: 2, roll: 90 }] },
    ] },
    // 胆嚢動脈にクリップを 3 本かけ、2 本目と 3 本目の間を切る
    { time: 2.4, keys: [
      { s: 0.24, state: 'node', tools: [{ port: 'EPI', tool: 'clipper', at: [-2.95, 3.92, -12.02], open: 30, roll: 147 }] },
      { s: 0.3, state: 'artery1', tools: [{ port: 'EPI', tool: 'clipper', at: [-2.95, 3.92, -12.02], open: 1.5, roll: 147 }] },
      { s: 0.42, state: 'artery2', tools: [{ port: 'EPI', tool: 'clipper', at: [-3.16, 4.09, -11.91], open: 1.5, roll: 154, beats: 1 }] },
      { s: 0.54, state: 'artery3', tools: [{ port: 'EPI', tool: 'clipper', at: [-3.68, 4.52, -11.62], open: 1.5, roll: 160, beats: 1, spent: true }] },
      { s: 0.84, tools: [{ port: 'EPI', tool: 'scissors', at: [-3.43, 4.22, -11.74], open: 24, roll: 154 }] },
      { s: 0.91, tools: [{ port: 'EPI', tool: 'scissors', at: [-3.43, 4.22, -11.74], open: 0, roll: 154 }] },
    ] },
    // 胆嚢管も、同じ順にクリップをかけて切る
    { time: 2.4, keys: [
      { s: 0.24, tools: [{ port: 'EPI', tool: 'clipper', at: [-2.37, 3.79, -10.88], open: 30, roll: 89 }] },
      { s: 0.3, state: 'duct1', tools: [{ port: 'EPI', tool: 'clipper', at: [-2.37, 3.79, -10.88], open: 1.5, roll: 89 }] },
      { s: 0.42, state: 'duct2', tools: [{ port: 'EPI', tool: 'clipper', at: [-2.7, 3.91, -10.97], open: 1.5, roll: 83, beats: 1 }] },
      { s: 0.54, state: 'duct3', tools: [{ port: 'EPI', tool: 'clipper', at: [-3.45, 4.11, -10.76], open: 1.5, roll: 128, beats: 1, spent: true }] },
      { s: 0.84, tools: [{ port: 'EPI', tool: 'scissors', at: [-3.06, 3.9, -10.91], open: 24, roll: 134 }] },
      { s: 0.91, tools: [{ port: 'EPI', tool: 'scissors', at: [-3.06, 3.9, -10.91], open: 0, roll: 134 }] },
    ] },
    // 頸部を頭側へ返しながら、フックで胆嚢を胆嚢床から剥がす
    { time: 1.5, keys: [
      { s: 0.3, tools: [{ port: 'EPI', tool: 'hook', at: [-4.6, 5.4, -11.3], roll: 90 }] },
      { s: 0.55, state: 'peel', tools: [{ port: 'EPI', tool: 'hook', at: [-5, 5.5, -11.4], roll: 90 }] },
      { s: 0.78, state: 'fold', tools: [{ port: 'EPI', tool: 'hook', at: [-4.9, 5.7, -11.6], roll: 90 }] },
    ] },
    // 胆嚢を術野の外へ運んでトロッカーから引き出し、胆嚢床と断端を洗う
    { time: 1.5, keys: [
      { s: 0.45, state: 'away', out: ['EPI'], tools: [{ port: 'MCL', tool: 'grasper', at: [-7, 8.6, -8.8], roll: 20 }] },
      { s: 0.68, state: 'done' },
    ] },
  ],
};
