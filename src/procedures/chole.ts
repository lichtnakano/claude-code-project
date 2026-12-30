import type { Procedure } from '../types.ts';

export const chole: Procedure = {
  id: 'chole',
  title: '胆嚢摘出術',
  free: { state: 'cvs', view: { eye: [-2.3, 10.8, -6.2], at: [-4, 6, -11.4] }, first: ['biliary', 'liver', 'vessel', 'mesentery', 'bowel'] },
  steps: [
    {
      id: 'field', title: '体位と術野の展開', state: 'base', focus: ['gallbladder'],
      view: { eye: [-1.61, 11.67, -4.36], at: [-3.13, 6.26, -8.53], tall: { eye: [-2.2, 11.6, -4.8], at: [-3.7, 8.2, -10.4] } },
      labels: ['gallbladder', 'liver', 'omentum', 'stomach'], sources: ['10.1002/jhbp.517', '10.1016/j.sopen.2022.08.003'],
    },
    {
      id: 'fundus', title: '胆嚢底部の挙上', state: 'lift', focus: ['graspFundus', 'graspInfundibulum'],
      view: { eye: [-2.65, 11.85, -5.15], at: [-4.93, 7.8, -10.5], tall: { eye: [-2.65, 11.85, -5.15], at: [-5.2, 7.8, -10.5] } },
      labels: ['graspFundus', 'graspInfundibulum', 'gallbladder', 'hepatoduodenalLig', 'liver'], sources: ['10.1002/jhbp.517', '10.1016/j.sopen.2022.08.003'],
    },
    {
      id: 'rouviere', title: 'Rouvière溝とS4基部の確認', state: 'lift', show: ['safetyLine'], focus: ['safetyLine'],
      view: { eye: [-3.36, 9.29, -7.26], at: [-4.95, 3.41, -10.71], tall: { eye: [-2.4, 10.5, -6.5], at: [-3.6, 4.8, -11.6] } },
      labels: ['rouviereSulcus', 'segment4Base', 'safetyLine', 'gallbladder', 'hepatoduodenalLig'], sources: ['10.1002/jhbp.517', '10.4240/wjgs.v11.i2.62', '10.1002/ca.23605'],
    },
    {
      id: 'serosa', title: 'Calot三角の漿膜切開', state: 'lift', show: ['incisionLine', 'safetyLine'], focus: ['incisionLine'],
      view: { eye: [-2.2, 10.2, -7.5], at: [-4, 6.5, -11] },
      labels: ['incisionLine', 'calotTriangle', 'safetyLine', 'gallbladder'], sources: ['10.1002/jhbp.517', '10.4240/wjgs.v11.i2.62', '10.1002/jhbp.382'],
    },
    {
      id: 'cvs', title: 'critical view of safety の確認', state: 'cvs', focus: ['cysticArtery', 'cysticDuct'],
      view: { eye: [-2.47, 9.46, -8.28], at: [-3.63, 3.76, -12.18] },
      labels: ['cysticDuct', 'cysticArtery', 'cysticPlate', 'gallbladder', 'cysticNode'], sources: ['10.1016/j.jamcollsurg.2010.02.053', '10.1002/jhbp.517'],
    },
    {
      id: 'artery', title: '胆嚢動脈のクリップ・切離', state: 'artery', focus: ['cysticArtery', 'clip'],
      view: { eye: [-2.4, 8.2, -8.2], at: [-3.2, 4.7, -11.6] },
      labels: ['cysticArtery', 'clip', 'cysticDuct', 'gallbladder'], sources: ['10.1016/j.sopen.2022.08.003', '10.1007/s00276-015-1600-y'],
    },
    {
      id: 'duct', title: '胆嚢管のクリップ・切離', state: 'duct', focus: ['cysticDuct', 'clip'], ghost: ['hepatoduodenalLigCut'], show: ['commonBileDuct', 'commonHepaticDuct', 'properHepaticArtery'],
      view: { eye: [-2.4, 8.2, -8.2], at: [-3.2, 4.7, -11.6] },
      labels: ['cysticDuct', 'clip', 'commonBileDuct', 'commonHepaticDuct', 'gallbladder'], sources: ['10.1016/j.sopen.2022.08.003', '10.1002/jhbp.517'],
    },
    {
      id: 'bed', title: '胆嚢床からの剥離', state: 'bed', focus: ['gallbladderBed'],
      view: { eye: [-3.4, 8.6, -5.6], at: [-4.6, 7.6, -12] },
      labels: ['gallbladderBed', 'gallbladder', 'liver', 'clip'], sources: ['10.1002/jhbp.382', '10.1002/jhbp.517'],
    },
    {
      id: 'check', title: '胆嚢床と断端の確認', state: 'done', focus: ['clip'],
      view: { eye: [-2.2, 10.2, -7.5], at: [-4, 6.5, -11] },
      labels: ['gallbladderBed', 'clip', 'cysticArtery', 'cysticDuct', 'liver'], sources: ['10.1002/jhbp.517', '10.1016/j.sopen.2022.08.003'],
    },
  ],
};
