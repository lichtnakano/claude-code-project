module.exports = async ({ p, log }) => {
  const r = await p.evaluate(async () => { const raf = () => new Promise((r) => requestAnimationFrame(r)), out = {}; for (const s of ['r', 'l']) { __vats.enterVats(s); for (let k = 0; k < 900 && !(__vats.VS[s]); k++) await raf(); await raf(); const V = __vats.VS[s]; out[s] = { labels: V.labels.map((l) => [l.k, l.ja, ...l.p.toArray().map((x) => +x.toFixed(1))].join(' ')), ports: V.ports.map((q) => [q.name, ...q.p.toArray().map((x) => +x.toFixed(1))].join(' ')) }; } return out; });
  log(r.r.labels.join('\n'), '\n', r.r.ports.join('\n'), '\n', r.l.labels.join('\n'));
};
