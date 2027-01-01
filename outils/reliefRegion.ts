// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Relief d'une région préparée (`outils/donneesRegion.ts`) : images mondiales que lit l'exploration hors de France, et relief laser du Land
 * (dalles UTM 32 de 1 km au pas de 1 m) là où il est demandé. Fichiers gardés sur disque : chaque adresse n'est lue qu'une fois.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { versDegres } from "../src/carte/explo/projection.ts";
import { lireReliefMondial, MARGE, PAS_RELIEF, type Decoder, type Lire } from "../src/carte/explo/sourcesReelles.ts";
import { lireDalle, utm } from "./reliefTiff.ts";

export interface Rect { e0: number; n0: number; e1: number; n1: number }
export interface Grille { x0: number; y1: number; pas: number; nx: number; ny: number; h: Float32Array }
const dormir = (ms: number) => new Promise((f) => setTimeout(f, ms));
/** Une requête à la fois, espacée ; un refus (403, 404, 429) arrête tout, rien n'est redemandé en boucle. */
export async function telecharger(url: string, fichier: string, pause = 700): Promise<Buffer> {
  if (fs.existsSync(fichier)) return fs.readFileSync(fichier);
  const r = await fetch(url, { headers: { "User-Agent": "offline-map-builder/1.0" }, signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(`${r.status} ${url}`);
  const b = Buffer.from(await r.arrayBuffer()); fs.mkdirSync(path.dirname(fichier), { recursive: true }); fs.writeFileSync(`${fichier}.part`, b); fs.renameSync(`${fichier}.part`, fichier); await dormir(pause); return b;
}
/** Image PNG 8 bits sans entrelacement, en RGBA. */
export const decoderPng: Decoder = async (png) => {
  const d = Buffer.from(png), z: Buffer[] = []; let w = 0, h = 0, k = 3;
  for (let o = 8; o < d.length; ) { const n = d.readUInt32BE(o), t = d.toString("latin1", o + 4, o + 8), q = d.subarray(o + 8, o + 8 + n); if (t === "IHDR") { w = q.readUInt32BE(0); h = q.readUInt32BE(4); if (q[8] !== 8 || (q[9] !== 2 && q[9] !== 6) || q[12]) throw new Error("image inattendue"); k = q[9] === 6 ? 4 : 3; } else if (t === "IDAT") z.push(q); o += n + 12; }
  const s = zlib.inflateSync(Buffer.concat(z)), L = w * k, p = new Uint8Array(L * h), data = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) { const f = s[y * (L + 1)]; for (let x = 0; x < L; x++) { const a = x >= k ? p[y * L + x - k] : 0, u = y ? p[(y - 1) * L + x] : 0, c = x >= k && y ? p[(y - 1) * L + x - k] : 0, e = a + u - c, pa = Math.abs(e - a), pb = Math.abs(e - u), pc = Math.abs(e - c); p[y * L + x] = s[y * (L + 1) + 1 + x] + (f === 1 ? a : f === 2 ? u : f === 3 ? (a + u) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? u : c) : 0); } }
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) data[i * 4 + c] = p[i * k + c];
  return { data, width: w, height: h };
};
/** Lecture des images mondiales par le disque ; toute autre adresse est refusée. */
export const lireMondial = (cache: string): Lire => async (url) => {
  const m = /\/terrarium\/(\d+)\/(\d+)\/(\d+)\.png$/.exec(url); if (!m) throw new Error(`adresse inattendue : ${url}`);
  const b = await telecharger(url, path.join(cache, "relief", `${m[1]}_${m[2]}_${m[3]}.png`), 300); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
/** Relief mondial du rectangle et de sa marge, aux mêmes points et au même lissage que l'exploration en direct. */
export async function grilleMondiale(cache: string, r: Rect): Promise<Grille> {
  const pas = PAS_RELIEF, x0 = r.e0 * 1000 - MARGE, y1 = (r.n1 + 1) * 1000 + MARGE, nx = ((r.e1 - r.e0 + 1) * 1000 + 2 * MARGE) / pas, ny = ((r.n1 - r.n0 + 1) * 1000 + 2 * MARGE) / pas, h = new Float32Array(nx * ny), lire = lireMondial(cache), B = 320;
  for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const l = Math.min(B, nx - i), m = Math.min(B, ny - j), g = await lireReliefMondial(lire, decoderPng, x0 + i * pas, y1 - (j + m) * pas, x0 + (i + l) * pas, y1 - j * pas, pas);
    for (let k = 0; k < m; k++) h.set(g.h.subarray(k * l, (k + 1) * l), (j + k) * nx + i);
  }
  return { x0, y1, pas, nx, ny, h };
}

const DALLES = "https://geobasis-rlp.de/data/dgm1/current", N5 = 200;
/** Relief laser réduit à des moyennes de 5 m ; NaN hors du Land. Les dalles brutes viennent de `dgm/`, sinon du service public. */
export class ReliefLaser {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private cache: string; private dalles = new Map<string, Float32Array>(); private annees: Map<string, string> | null = null;
  constructor(cache: string) { this.cache = cache; }
  /** Dalles UTM touchées par un rectangle Lambert-93 et sa marge. */
  static dallesDe(r: Rect, marge = MARGE + 20): [number, number][] {
    const s = new Set<string>(); for (let e = r.e0 * 1000 - marge; ; e = Math.min(e + 200, (r.e1 + 1) * 1000 + marge)) { for (let n = r.n0 * 1000 - marge; ; n = Math.min(n + 200, (r.n1 + 1) * 1000 + marge)) { const [lon, lat] = versDegres(e, n), [E, N] = utm(lat, lon); s.add(`${Math.floor(E / 1000)}_${Math.floor(N / 1000)}`); if (n >= (r.n1 + 1) * 1000 + marge) break; } if (e >= (r.e1 + 1) * 1000 + marge) break; }
    return [...s].sort().map((k) => k.split("_").map(Number) as [number, number]);
  }
  /** Nom de la dalle brute : il porte l'année du relevé, lue dans la liste publiée par le Land. Absente de la liste : hors du Land. */
  private async nom(e: number, n: number) {
    this.annees ??= new Map([...(await telecharger(`${DALLES}/meta4/dgm1_md_07.meta4`, path.join(this.cache, "dgm1.meta4"))).toString().matchAll(/file name="dgm1_32_(\d+_\d+)_1_rp_(\d{4})_/g)].map((m) => [m[1], m[2]]));
    const a = this.annees.get(`${e}_${n}`); if (!a) throw new Error(`pas de relief laser pour la dalle ${e}_${n} : réduire --laser`); return `dgm1_32_${e}_${n}_1_rp_${a}.tif`;
  }
  async charger(e: number, n: number) {
    const k = `${e}_${n}`, f5 = path.join(this.cache, "dgm5", `${k}.f32`);
    if (!fs.existsSync(f5)) {
      const nom = await this.nom(e, n), tif = path.join(this.cache, "dgm", nom); await telecharger(`${DALLES}/tif/${nom}`, tif, 1200);
      const { h } = lireDalle(tif), m = new Float32Array(N5 * N5); for (let j = 0; j < N5; j++) for (let i = 0; i < N5; i++) { let s = 0, c = 0; for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) { const v = h[(j * 5 + b) * 1000 + i * 5 + a]; if (v > -100 && v < 5000) { s += v; c++; } } m[j * N5 + i] = c ? s / c : NaN; }
      fs.mkdirSync(path.dirname(f5), { recursive: true }); fs.writeFileSync(f5, Buffer.from(m.buffer));
    }
    const b = fs.readFileSync(f5); this.dalles.set(k, new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
  }
  private maille(i: number, j: number) { const d = this.dalles.get(`${Math.floor(i / N5)}_${Math.floor(j / N5)}`); return d ? d[(N5 - 1 - (((j % N5) + N5) % N5)) * N5 + (((i % N5) + N5) % N5)] : NaN; }
  /** Sol mesuré, adouci sur une dizaine de mètres comme celui du circuit. */
  en(e: number, n: number): number {
    const [lon, lat] = versDegres(e, n), [E, N] = utm(lat, lon), fx = E / 5 - 0.5, fy = N / 5 - 0.5, i = Math.floor(fx), j = Math.floor(fy), t = fx - i, u = fy - j;
    return (this.maille(i, j) * (1 - t) + this.maille(i + 1, j) * t) * (1 - u) + (this.maille(i, j + 1) * (1 - t) + this.maille(i + 1, j + 1) * t) * u;
  }
}
