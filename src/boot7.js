/* モード別ビルド（dist/*.html）の読み込み。本体スクリプト（id="js"）と形状データ（id="lx"・"tx"）は、deflate で縮めて 7 ビット詰めの文字列（pack/t7.mjs）にしてある。
   ここで本体を元に戻して module として実行し、形状データは本体が使うときに window.__rp で戻す。@@INFLATE@@ には、src/unpack.js の inflateRaw（DecompressionStream がない環境用）が入る */
function dec7(s) {
  const D = new Uint8Array(128), n = s.length, o = new Uint8Array(Math.ceil(n * 7 / 8) + n + 8); for (let i = 1, k = 0; i < 128; i++) if (i !== 13 && i !== 60) D[i] = k++;
  let b = 0, m = 0, p = 0; for (let i = 0; i < n; i++) { const c = s.charCodeAt(i); if (c < 128) { b |= D[c] << m; m += 7; } else { b |= (125 + (c - 160 >> 5) | (c - 160 & 31) << 7) << m; m += 12; } while (m > 7) { o[p++] = b & 255; b >>>= 8; m -= 8; } }
  return o.subarray(0, p);
}
/*@@INFLATE@@*/
window.__rp = async (s) => { const b = dec7(s), n = new DataView(b.buffer).getUint32(0, true), z = b.subarray(4);
  try { const u = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); if (u.length === n) return u; } catch (e) { /* 下の展開を使う */ }
  return inflateRaw(z, n); };
(async () => { const j = document.getElementById('js'), e = document.createElement('script'); e.type = 'module'; e.textContent = new TextDecoder().decode(await window.__rp(j.textContent)); j.remove(); document.body.append(e); })();
