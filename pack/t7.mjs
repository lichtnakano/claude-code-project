// 7 ビット詰めの文字列（モード別ビルド用）：HTML に置いても変化しない 125 文字（1〜127 から改行の CR と < を除く）で 7 ビットずつ表し、残りの 3 通りは U+00A0〜00FF の 1 文字に続きの 5 ビットを加えて表す。
// base64 の 4/3 倍に対し、UTF-8 で約 1.15 倍ですむ。読む側は src/boot7.js。使い方: node t7.mjs 入力 出力（入力を deflate で縮め、先頭に元の大きさ 4 バイトを付けてから文字列にする）
import fs from 'fs'; import zlib from 'zlib'; import { fileURLToPath } from 'url';
const T = []; for (let i = 1; i < 128; i++) if (i !== 13 && i !== 60) T.push(i);
export function enc7(u) {
  const o = Buffer.alloc(Math.ceil(u.length * 4 / 3) + 16); let bb = 0, bn = 0, p = 0, n = 0; const take = (k) => { while (bn < k) { bb |= (p < u.length ? u[p] : 0) << bn; p++; bn += 8; } const v = bb & ((1 << k) - 1); bb >>>= k; bn -= k; return v; };
  for (let left = u.length * 8; left > 0; left -= 7) { const v = take(7); if (v < 125) o[n++] = T[v]; else { const c = 0xA0 + (v - 125) * 32 + take(5); left -= 5; o[n++] = 0xC0 | c >> 6; o[n++] = 0x80 | (c & 63); } }
  return o.subarray(0, n);
}
export function pack7(buf) { const H = Buffer.alloc(4); H.writeUInt32LE(buf.length); return enc7(Buffer.concat([H, zlib.deflateRawSync(buf, { level: 9, memLevel: 9 })])); }
if (process.argv[1] === fileURLToPath(import.meta.url)) { const b = pack7(fs.readFileSync(process.argv[2])); fs.writeFileSync(process.argv[3], b); console.log(process.argv[3], b.length); }
