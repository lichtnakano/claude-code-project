import type { Procedure } from '../types.ts';

// 画面の上が患者の左、左が頭側になる（内側から左側結腸間膜を持ち上げて見る向き）
export const sigm: Procedure = {
  id: 'sigm',
  title: 'S状結腸切除術',
  free: { state: 'open', view: { eye: [0.44, 10.02, 0.08], at: [4.45, 4.46, 1.49], up: [0.8, 0.6, 0.09] }, first: ['bowel', 'mesentery', 'vessel', 'nerve', 'urinary', 'areolar'], under: { areolar: ['aorta', 'commonIliacArteryL', 'commonIliacVeinL', 'externalIliacArteryL', 'externalIliacVeinL', 'psoasL', 'iliacusL'], mesentery: ['externalIliacArteryL', 'iliacusL'] } },
  steps: [
    {
      id: 'field', title: '体位と術野の展開', state: 'base', focus: ['sigmoidColon', 'sigmoidMesocolon'],
      view: { eye: [0.68, 9.54, 0.82], at: [3.47, 4.63, 4.96], up: [0.48, 0.71, 0.52] },
      labels: ['sigmoidColon', 'sigmoidMesocolon', 'promontory', 'descendingColon', 'rectum'], sources: ['10.1016/j.amjsurg.2010.01.031', '10.1007/s10151-017-1672-2'],
    },
    {
      id: 'incision', title: 'S状結腸間膜の挙上と切開', state: 'base', show: ['incisionLine'], focus: ['incisionLine'],
      view: { eye: [-1.5, 9, 3], at: [1.4, 3.8, 3.8], up: [0.6, 0.7, 0.2] },
      labels: ['incisionLine', 'sigmoidMesocolon', 'promontory', 'sigmoidColon'], sources: ['10.1097/DCR.0b013e31826b74ef', '10.1007/s10151-017-1672-2', '10.1007/s00384-019-03281-7'],
    },
    {
      id: 'plane', title: '内側からの間膜後方剥離', state: 'open', focus: ['areolarFibres'],
      view: { eye: [0.44, 10.02, 0.08], at: [4.45, 4.46, 1.49], up: [0.8, 0.6, 0.09] },
      labels: ['mesocolonDorsal', 'retroperitonealFascia', 'areolarFibres', 'superiorRectalArtery', 'ureterL'], sources: ['10.1007/s10151-017-1672-2', '10.1007/s00464-019-07281-0'],
    },
    {
      id: 'ureter', title: '左尿管・性腺血管の確認', state: 'open', focus: ['ureterL', 'testicularArteryL', 'testicularVeinL'],
      view: { eye: [0.52, 8.22, 0], at: [4.62, 2.54, 0], up: [0.81, 0.58, 0] },
      labels: ['ureterL', 'testicularArteryL', 'testicularVeinL', 'psoasUnderFascia', 'aortaUnderFascia'], sources: ['10.1007/s00595-022-02639-9', '10.1097/DCR.0b013e31826b74ef'],
    },
    {
      id: 'nerve', title: '上下腹神経叢の確認', state: 'open', focus: ['superiorHypogastricPlexus', 'hypogastricNerveL', 'hypogastricNerveR', 'lumbarSplanchnicNerves'],
      view: { eye: [0.58, 7.44, 0.42], at: [2.83, 1.8, 3.91], up: [0.74, 0.54, 0.4] },
      labels: ['superiorHypogastricPlexus', 'hypogastricNerveL', 'hypogastricNerveR', 'lumbarSplanchnicNerves', 'ureterL'], sources: ['10.1111/j.1463-1318.2010.02384.x', '10.1007/s10151-022-02622-z'],
    },
    {
      id: 'ima', title: 'IMA根部の処理', state: 'ligated', focus: ['ima', 'clip'],
      view: { eye: [0.65, 7.43, 0.12], at: [2.1, 5, -0.75], up: [0.87, 0.41, 0.29] },
      labels: ['ima', 'clip', 'leftColicArtery', 'aortaUnderFascia'], sources: ['10.1007/s00423-011-0891-7', '10.1007/s10147-019-01485-z', '10.1111/j.1463-1318.2010.02384.x'],
    },
    {
      id: 'lateral', title: '外側の剥離', state: 'lateral', show: ['incisionLine'], focus: ['incisionLine'],
      view: { eye: [6.9, 11, 3.2], at: [10.3, 1.5, 6] },
      labels: ['incisionLine', 'descendingColon', 'sigmoidColon', 'abdominalWall'], sources: ['10.1007/s10151-017-1672-2', '10.1097/DCR.0b013e31826b74ef', '10.1007/s00384-019-03281-7'],
    },
    {
      id: 'distal', title: '肛門側切離線の確認', state: 'ligated', show: ['divisionLine'], focus: ['divisionLine'],
      view: { eye: [-1.5, 5, 9.5], at: [2.6, -1.1, 11.7], tall: { eye: [-1.8, 5.6, 9.2], at: [2.4, -1.1, 11.7] } },
      labels: ['divisionLine', 'rectum', 'sigmoidColon', 'promontory', 'taeniaOmental'], sources: ['10.1007/s00423-011-0891-7', '10.1007/s10147-019-01485-z'],
    },
  ],
};
