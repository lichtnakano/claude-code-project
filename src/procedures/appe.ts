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
      tools: [{ port: 'LLQ', tool: 'grasper', on: 'smallBowel', at: [-4.7, 4.7, 6.5], grip: 0.3, open: 12 }, { port: 'SUP', tool: 'grasper', on: 'ascendingColon', with: ['taeniaLibera', 'taeniaOmental', 'taeniaMesocolic'], at: [-7.4, 4.1, 9.6], grip: 0.3, open: 12 }],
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
      pose: { yaw: -159, pitch: 28, depth: 9.5, spin: 0 }, tall: { yaw: -163, pitch: 28, depth: 10, spin: 0 },
      tools: [{ port: 'SUP', tool: 'grasper', keep: true, grip: 0.3, open: 10 }],
      labels: ['appendicularArtery', 'mesoappendix', 'appendix', 'appendixBase'], sources: ['10.1016/j.sopen.2021.08.001'],
    },
    {
      id: 'vessel', title: '虫垂動脈・虫垂間膜の切離', state: 'vessel', focus: ['appendicularArtery'],
      pose: { yaw: -159, pitch: 28, depth: 9.5, spin: 0 }, tall: { yaw: -163, pitch: 28, depth: 10, spin: 0 },
      tools: [{ port: 'SUP', tool: 'grasper', keep: true, grip: 0.3, open: 10 }, { port: 'LLQ', tool: 'energy', at: [-6.5, 2.95, 10.75], open: 14 }],
      labels: ['appendicularArtery', 'mesoappendix', 'appendix', 'appendixBase'], sources: ['10.1016/j.sopen.2021.08.001', '10.1186/s13017-020-00306-3'],
    },
    {
      id: 'ligate', title: '虫垂根部の結紮・切離', state: 'tied', focus: ['ligature'],
      pose: { yaw: -142.2, pitch: 35.8, depth: 13.9, spin: -51 },
      tools: [{ port: 'SUP', tool: 'grasper', keep: true, grip: 0.3, open: 10 }, { port: 'LLQ', tool: 'scissors', at: [-7.3, 2.95, 11], open: 24 }],
      labels: ['ligature', 'appendixStump', 'appendix', 'ascendingColon'], sources: ['10.1186/s13017-020-00306-3', '10.1016/j.amjsurg.2011.04.009', '10.1007/s00268-019-05101-z'],
    },
    {
      id: 'check', title: '断端と周囲の確認', state: 'done', focus: ['ligature'],
      pose: { yaw: -154.8, pitch: 30.1, depth: 10.3, spin: 18.8 }, tall: { yaw: -152, pitch: 30.2, depth: 10.7, spin: 8.5 },
      tools: [{ port: 'SUP', tool: 'grasper', at: [-5.6, 3.5, 12] }, { port: 'LLQ', tool: 'suction', at: [-6.4, 2.9, 10.6] }],
      labels: ['appendixStump', 'ligature', 'terminalIleum', 'ureterRidgeR', 'ascendingColon'], sources: ['10.1016/j.sopen.2021.08.001', '10.1016/j.amjsurg.2011.04.009'],
    },
  ],
  moves: [{ time: 1.4 }, { time: 0.9 }, { time: 1 }, { time: 1.1 }, { time: 2.7 }, { time: 1.5 }],
};
