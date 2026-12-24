// 標的を画面の中央に置く向きを求め、labv.sh 用の JSON を出す：@T（[x,y,z]）、@C（[[ポート, 深さ, 斜視], …]）、@ST（状態）
L.applyState(@ST); L.snapAbd(); for (let i = 0; i < 3; i++) await raf(); const out = [];
@C.forEach(([po, d, ph], i) => { const a = L.aimAt(L.W.ports[po].p, new T.Vector3(...@T), d, Math.PI / 6, ph); out.push({ n: 'a' + i, st: @ST, v: { port: po, yaw: +a.yaw.toFixed(4), pitch: +a.pitch.toFixed(4), depth: d, phi: ph }, _off: +a.off.toFixed(3) }); });
return JSON.stringify(out);
