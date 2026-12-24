// 名前の更新にかかる時間：視野ごとに 0.2 秒おきの drawLabels と毎フレームの labMove
const out = []; if (!L.labOn()) document.getElementById('tbLab').click();
for (const i of [3, 9, 12, 15, 19]) { const V = L.VIEWS[i]; L.applyState(V.st); L.snapAbd(); const v = V.v, S = L.S; if (S.port !== v.port) L.setPort(v.port, true); S.yaw = S.ty = v.yaw; S.pitch = S.tp = v.pitch; S.depth = S.td = v.depth; S.phi = S.tphi = v.phi || 0; for (let k = 0; k < 4; k++) await raf();
  L.PEL.grp.visible = true; for (const m of L.PEL.all) m.visible = !m.userData.off; L.scene.updateMatrixWorld(true); const A = []; for (let k = 0; k < 24; k++) { const t = performance.now(); L.drawLabels(); A.push(performance.now() - t); } const n = [...document.querySelectorAll('.lab.p')].filter((e) => e.style.display !== 'none').length;
  let mv = 0; for (let k = 0; k < 20; k++) { L.camera.matrixWorld.elements[12] += 1e-4; const t = performance.now(); L.labMove(); mv += performance.now() - t; } out.push(V.n + '  名前 ' + n + '  初回〜 ' + A.slice(0, 6).map((x) => x.toFixed(1)).join(' ') + '  落ち着いた後 ' + (A.slice(12).reduce((a, x) => a + x, 0) / 12).toFixed(1) + ' ms  labMove ' + (mv / 20).toFixed(2) + ' ms'); }
return out.join('\n');
