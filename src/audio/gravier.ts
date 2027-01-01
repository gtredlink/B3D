// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Pneus sur un chemin de gravier : des milliers de petits cailloux qui roulent et se tassent, jamais un souffle continu. */
import { borne, lisse } from "../physique/maths.ts";

/** Grains par seconde : au pas on entend les cailloux un à un, en roulant ils se fondent. */
const DENSITE = { lent: 90, vite: 420 } as const;
export type Allure = keyof typeof DENSITE;
/** Boucle de 3 s sans couture : chaque grain est une bouffée brève et sourde, de force très inégale, sur un lit grave discret. */
export function synthetiserGravier(sr: number, allure: Allure, h: () => number = Math.random): Float32Array<ArrayBuffer> {
  const N = sr * 3, o = new Float32Array(N);
  for (let k = DENSITE[allure] * 3; k > 0; k--) {
    const n0 = Math.floor(h() * N), hz = 420 * 4 ** h(), tau = 0.0016 + 0.0045 * h(), force = 0.12 + 0.88 * h() ** 4, w = (6.2832 * hz) / sr, alpha = Math.sin(w) / 1.6, a0 = 1 + alpha, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - alpha) / a0, g = alpha / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0, n = Math.ceil(sr * (tau * 7 + 0.002)); i < n; i++) { const t = i / sr, x = (h() * 2 - 1) * (1 - Math.exp(-t / 0.0006)) * Math.exp(-t / tau), y = g * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[(n0 + i) % N] += y * force; }
  }
  // Deux passages sur la boucle : le filtre retrouve à la fin l'état qu'il avait au début, d'où aucun clic.
  const c = 1 - Math.exp((-6.2832 * 2600) / sr), b = 1 - Math.exp((-6.2832 * 190) / sr), lit = Float32Array.from({ length: N }, () => h() * 2 - 1); let u = 0, v = 0, q = 0, r = 0, e = 0;
  const s = new Float32Array(N); for (let p = 0; p < 2; p++) for (let i = 0; i < N; i++) { u += c * (o[i] - u); v += c * (u - v); q += b * (lit[i] - q); r += b * (q - r); s[i] = v + r * (allure === "vite" ? 0.35 : 0.16); }
  for (const x of s) e += x * x; const k = 0.1 / Math.sqrt(e / N); for (let i = 0; i < N; i++) s[i] = borne(s[i] * k, -0.9, 0.9);
  return s;
}
/** Niveau des deux boucles et hauteur, selon la vitesse (m/s) et la part des roues sur le gravier. */
export function niveauGravier(vitesse: number, part: number): { lent: number; vite: number; hauteur: number } {
  const fond = lisse(3, 13, vitesse), n = part * lisse(0.3, 3, vitesse);
  return { lent: 0.15 * n * (1 - 0.75 * fond), vite: 0.23 * n * fond * (0.75 + 0.25 * lisse(12, 28, vitesse)), hauteur: 0.88 + 0.2 * lisse(2, 25, vitesse) };
}
/** Joue les deux boucles, fondues l'une dans l'autre. */
export class BruitGravier {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private readonly voix: { s: AudioBufferSourceNode; g: GainNode; a: Allure }[];
  constructor(c: BaseAudioContext, vers: AudioNode) {
    this.voix = (["lent", "vite"] as const).map((a) => { const d = synthetiserGravier(c.sampleRate, a), b = c.createBuffer(1, d.length, c.sampleRate), s = c.createBufferSource(), g = c.createGain(); b.copyToChannel(d, 0); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(vers); s.start(); return { s, g, a }; });
  }
  suivre(t: number, vitesse: number, part: number) { const n = niveauGravier(vitesse, part); for (const { s, g, a } of this.voix) { g.gain.setTargetAtTime(n[a], t, 0.08); s.playbackRate.setTargetAtTime(n.hauteur, t, 0.1); } }
}
