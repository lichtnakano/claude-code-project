// 正中から 1.6 cm 以内の面の断面：y（前後）ごとに、いちばん尾側の z と、その標識
L.setPelvis('m', '', 0, true); await raf(); const m = L.PEL.vs.m.surf[0], P = m.geometry.attributes.position, N = m.geometry.attributes.normal, Lb = m.userData.L, out = [], B = {};
for (let i = 0; i < P.count; i++) { if (Math.abs(P.getX(i)) > 1.6 || P.getZ(i) < 9) continue; const k = Math.round(P.getY(i) * 2) / 2; if (!B[k]) B[k] = { z: -9, n: 0, l: {} }; const b = B[k]; b.n++; const q = L.PEL.lab[Lb[i]][0]; b.l[q] = (b.l[q] || 0) + 1; if (P.getZ(i) > b.z) { b.z = P.getZ(i); b.q = q; b.nm = [N.getX(i), N.getY(i), N.getZ(i)].map((v) => v.toFixed(1)).join(','); } }
for (const k of Object.keys(B).map(Number).sort((a, b) => b - a)) out.push(`y ${k}\tz最大 ${B[k].z.toFixed(2)}\t${B[k].q}\t法線 ${B[k].nm}\t${Object.entries(B[k].l).map((x) => x.join(':')).join(' ')}`);
return out.join('\n');
