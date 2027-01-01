// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Lecture d'un relief GeoTIFF en flottants 32 bits, LZW et prédicteur horizontal (dalles de 1 km au pas de 1 m), et projection UTM 32. */
import fs from "node:fs";

function decompresserLzw(e: Uint8Array, n: number): Uint8Array {
  const s = new Uint8Array(n), prec = new Int32Array(4097), car = new Uint8Array(4097), long = new Int32Array(4097); for (let i = 0; i < 256; i++) { car[i] = i; long[i] = 1; prec[i] = -1; }
  let p = 0, tampon = 0, bits = 0, k = 0, taille = 9, suivant = 258, avant = -1; const ecrire = (c: number) => { const l = long[c]; let q = p + l; for (let x = c; x >= 0; x = prec[x]) s[--q] = car[x]; p += l; return s[q]; };
  while (p < n) {
    while (bits < taille && k < e.length) { tampon = ((tampon << 8) | e[k++]) >>> 0; bits += 8; } if (bits < taille) break;
    const c = (tampon >>> (bits - taille)) & ((1 << taille) - 1); bits -= taille; tampon &= (1 << bits) - 1;
    if (c === 257) break; if (c === 256) { taille = 9; suivant = 258; avant = -1; continue; }
    if (avant < 0) ecrire(c); else { const neuf = suivant++; prec[neuf] = avant; long[neuf] = long[avant] + 1; if (c === neuf) { let x = avant; while (prec[x] >= 0) x = prec[x]; car[neuf] = car[x]; } let x = c; while (prec[x] >= 0) x = prec[x]; car[neuf] = car[x]; ecrire(c); }
    avant = c; if (suivant >= 511 && taille === 9) taille = 10; if (suivant >= 1023 && taille === 10) taille = 11; if (suivant >= 2047 && taille === 11) taille = 12;
  }
  return s;
}
export interface Dalle { e: number; n: number; cote: number; h: Float32Array }
export function lireDalle(chemin: string): Dalle {
  const b = fs.readFileSync(chemin), le = b.readUInt32LE(4), nb = b.readUInt16LE(le), t = new Map<number, number[]>();
  for (let i = 0; i < nb; i++) { const o = le + 2 + i * 12, type = b.readUInt16LE(o + 2), n = b.readUInt32LE(o + 4), l = { 3: 2, 4: 4, 12: 8 }[type]; if (!l) continue; const d = n * l > 4 ? b.readUInt32LE(o + 8) : o + 8; t.set(b.readUInt16LE(o), Array.from({ length: n }, (_, j) => (type === 3 ? b.readUInt16LE(d + j * 2) : type === 4 ? b.readUInt32LE(d + j * 4) : b.readDoubleLE(d + j * 8)))); }
  const L = t.get(256)![0], H = t.get(257)![0], bandes = t.get(273)!, tailles = t.get(279)!, lig = t.get(278)?.[0] ?? H, ref = t.get(33922)!; if (t.get(259)![0] !== 5 || t.get(258)![0] !== 32) throw new Error("format de relief inattendu");
  const h = new Float32Array(L * H); bandes.forEach((d, k) => { const n = Math.min(lig, H - k * lig), o = decompresserLzw(b.subarray(d, d + tailles[k]), n * L * 4), v = new Int32Array(o.buffer); if (t.get(317)?.[0] === 2) for (let y = 0; y < n; y++) for (let x = 1; x < L; x++) v[y * L + x] += v[y * L + x - 1]; h.set(new Float32Array(o.buffer), k * lig * L); });
  return { e: ref[3], n: ref[4], cote: L, h };
}
/** Lecture d'un relief float32 little-endian brut (`image/x-bil;bits=32`, IGN WMS-R, nord → sud, ouest → est). */
export function lireBil(chemin: string, e: number, n: number, cote = 1000): Dalle {
  const b = fs.readFileSync(chemin);
  if (b.length !== cote * cote * 4) throw new Error(`taille de dalle BIL inattendue (${b.length}) : ${chemin}`);
  const h = new Float32Array(cote * cote);
  for (let i = 0; i < h.length; i++) h[i] = b.readFloatLE(i * 4);
  return { e, n, cote, h };
}
/** Longitude et latitude (WGS84 / ETRS89) vers UTM nord, en mètres (zone 31 : Aisne ; zone 32 : Eifel). */
export function utm(lat: number, lon: number, zone = 32): [number, number] {
  const f = 1 / 298.257222101, n = f / (2 - f), r = Math.PI / 180, l = (lon - (zone * 6 - 183)) * r, q = (2 * Math.sqrt(n)) / (1 + n), s = Math.sin(lat * r), t = Math.sinh(Math.atanh(s) - q * Math.atanh(q * s)), xi = Math.atan2(t, Math.cos(l)), et = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t)), A = (6378137 / (1 + n)) * (1 + (n * n) / 4 + n ** 4 / 64);
  let E = et, N = xi; [n / 2 - (2 * n * n) / 3 + (5 * n ** 3) / 16, (13 * n * n) / 48 - (3 * n ** 3) / 5, (61 * n ** 3) / 240].forEach((a, j) => { const k = 2 * (j + 1); E += a * Math.cos(k * xi) * Math.sinh(k * et); N += a * Math.sin(k * xi) * Math.cosh(k * et); }); return [500000 + 0.9996 * A * E, 0.9996 * A * N];
}
export const utm32 = (lat: number, lon: number): [number, number] => utm(lat, lon, 32);
