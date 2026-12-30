import type { Procedure } from '../types.ts';

export const appe: Procedure = {
  id: 'appe',
  title: '虫垂切除術',
  free: { state: 'fan', view: { eye: [-4.33, 8.22, 8.04], at: [-6.01, 2.19, 11.17] }, first: ['bowel', 'mesentery', 'vessel', 'wall'] },
  steps: [
    {
      id: 'field', title: '体位と術野の展開', state: 'base', focus: ['ascendingColon'],
      view: { eye: [-2.98, 10.77, 4.5], at: [-5.14, 4.96, 7.76] },
      labels: ['ascendingColon', 'smallBowel', 'terminalIleum', 'mesentery'], sources: ['10.1016/j.sopen.2021.08.001'],
    },
    {
      id: 'base', title: '結腸ひもから虫垂根部へ', state: 'open', focus: ['taeniaLibera', 'taeniaOmental', 'taeniaMesocolic'],
      view: { eye: [-5.99, 7.43, 9.07], at: [-7.99, 1.44, 12.1] },
      labels: ['taeniaLibera', 'appendixBase', 'appendix', 'mesoappendix'], sources: ['10.1016/j.sopen.2021.08.001', '10.1016/j.amjsurg.2011.04.009'],
    },
    {
      id: 'whole', title: '虫垂全長の確認', state: 'open', focus: ['appendix'],
      view: { eye: [-3.77, 8.23, 8.32], at: [-5.24, 2.2, 11.57] },
      labels: ['appendixBase', 'appendixTip', 'mesoappendix', 'terminalIleum'], sources: ['10.1016/j.sopen.2021.08.001'],
    },
    {
      id: 'meso', title: '虫垂間膜の展開', state: 'fan', focus: ['appendicularArtery'], ghost: ['mesoappendix'], show: ['appendicularArtery'],
      view: { eye: [-4.33, 8.22, 8.04], at: [-6.01, 2.19, 11.17] },
      labels: ['appendicularArtery', 'mesoappendix', 'appendix', 'appendixBase', 'graspMesoappendix'], sources: ['10.1016/j.sopen.2021.08.001'],
    },
    {
      id: 'vessel', title: '虫垂動脈・虫垂間膜の切離', state: 'vessel', focus: ['appendicularArtery', 'clip'],
      view: { eye: [-4.33, 8.22, 8.04], at: [-6.01, 2.19, 11.17] },
      labels: ['appendicularArtery', 'clip', 'mesoappendix', 'appendix'], sources: ['10.1016/j.sopen.2021.08.001', '10.1186/s13017-020-00306-3'],
    },
    {
      id: 'ligate', title: '虫垂根部の結紮・切離', state: 'tied', focus: ['ligature'],
      view: { eye: [-5.8, 4.9, 8.9], at: [-6.95, 2.8, 11] },
      labels: ['ligature', 'appendixStump', 'appendix', 'ascendingColon'], sources: ['10.1186/s13017-020-00306-3', '10.1016/j.amjsurg.2011.04.009', '10.1007/s00268-019-05101-z'],
    },
    {
      id: 'check', title: '断端と周囲の確認', state: 'done', focus: ['ligature', 'clip'],
      view: { eye: [-4.1, 7.6, 8.5], at: [-6.3, 2.4, 10.8] },
      labels: ['appendixStump', 'clip', 'terminalIleum', 'ureterRidgeR', 'ascendingColon'], sources: ['10.1016/j.sopen.2021.08.001', '10.1016/j.amjsurg.2011.04.009'],
    },
  ],
};
