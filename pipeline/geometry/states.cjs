// 術式ごとの形の状態と、V20 での作り方。rest は体位を変える前の配置
const M = { sex: 'm' }, F = { sex: 'f' }, PEL = { pose: 1, om: 1, si: 1 };
exports.STATES = {
  chole: { rest: { pose: 0, ...M }, base: { pose: 5, ...M }, lift: { gb: 1, ...M }, cvs: { gb: 2, ...M } },
  appe: { rest: { pose: 0, ...M }, base: { pose: 2, om: 1, ...M }, open: { pose: 2, om: 1, si: 1, ...M }, fan: { ap: 1, ...M } },
  tapp: { rest: { pose: 0, ...M }, base: { ...PEL, ...M, tri: 1 }, open: { ...PEL, ...M, win: 't', tri: 1 } },
  sigm: { rest: { pose: 0, ...M }, base: { pose: 3, om: 1, si: 1, ...M }, open: { pose: 3, om: 1, si: 1, ...M, win: 'i' } },
  tlh: { rest: { pose: 0, ...F }, base: { ...PEL, ...F }, lift: { ...PEL, ...F, ut: 1 }, back: { ...PEL, ...F, ut: 2 }, side: { ...PEL, ...F, win: 's' } },
};
