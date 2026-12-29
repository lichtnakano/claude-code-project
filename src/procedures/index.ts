// 術式の一覧。最初に示す状態と視野だけをもつ
import type { Procedure } from '../types.ts';

export const PROCEDURES: readonly Procedure[] = [
  { id: 'chole', title: '胆嚢摘出術', state: 'lift', view: { eye: [-2.244, 10.175, -7.516], dir: [-0.174, -0.792, -0.585], up: [-0.227, 0.61, -0.759], fov: 70 } },
  { id: 'appe', title: '虫垂切除術', state: 'fan', view: { eye: [-4.328, 8.221, 8.044], dir: [-0.24, -0.862, 0.447], up: [-0.408, 0.507, 0.759], fov: 70 } },
  { id: 'tapp', title: '鼠径ヘルニア修復術（TAPP）', state: 'open', view: { eye: [-2.061, 6.474, 6.918], dir: [-0.277, -0.238, 0.931], up: [-0.068, 0.971, 0.228], fov: 70 } },
  { id: 'sigm', title: 'S状結腸切除術', state: 'open', view: { eye: [0.436, 10.024, 0.079], dir: [0.573, -0.795, 0.201], up: [0.797, 0.597, 0.09], fov: 70 } },
  { id: 'tlh', title: '腹腔鏡下子宮全摘術', state: 'base', view: { eye: [0, 9.001, 8.534], dir: [0, -0.841, 0.541], up: [0, 0.541, 0.841], fov: 70 } },
];
